import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AccessibilityInfo, Alert, AppState, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Link, Stack, useFocusEffect, useIsFocused, useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { CommonActions, useHeaderHeight } from "expo-router/react-navigation";
import * as Crypto from "expo-crypto";
import { File } from "expo-file-system";
import { useKeepAwake } from "expo-keep-awake";
import { requestPermissionsAsync } from "expo-media-library";
import { saveToLibraryAsync } from "expo-media-library/legacy";
import * as Sharing from "expo-sharing";

import { api } from "@/api";
import { clearAccess } from "@/api/access";
import { ApiRequestError } from "@/api/http";
import type { CampaignEntry, FanClipResponse, KitOpenResponse } from "@/api/types";
import { getFanKey } from "@/api/fan-key";
import { Button } from "@/components/Button";
import { ClipPlayer } from "@/components/ClipPlayer";
import { FloatingActionBar } from "@/components/FloatingActionBar";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/Screen";
import { StateView } from "@/components/StateView";
import { fetchFanClipFile } from "@/fan/clip-file";
import { getClipHistoryScope, readClipHistory, rememberClipInHistory, subscribeClipHistoryScope } from "@/fan/clip-history";
import { CAPTURE_MODE, recallKit, rememberKit, resolveFilmingPath } from "@/fan/kit-session";
import { openPendingClipWait } from "@/fan/pending-clip";
import { WaitingClipPreview } from "@/fan/WaitingClipPreview";
import { useRequireAccess } from "@/hooks/use-require-access";
import { haptics } from "@/lib/haptics";
import { theme } from "@/theme";

type ReadyClip = FanClipResponse & { status: "gata" };

type ClipScreenState =
  | { kind: "loading" }
  | { kind: "pending" }
  | { kind: "downloading" }
  | { kind: "error"; message: string; source: "load" | "render" }
  | { kind: "ready"; response: ReadyClip; localUri: string; fanKey: string; reveal: boolean };

type SaveState = "idle" | "saving" | "saved" | "denied" | "error";

const POLL_INTERVAL_MS = 2_000;
const DOWNLOAD_ERROR = "Nu am putut descărca clipul. Încearcă din nou.";
const RESULT_LABEL_FONT_SCALE = 2;
const FOOTER_BUTTON_FONT_SCALE = 1.7;
const entryStatusLabels: Record<CampaignEntry["status"], string> = {
  trimisa: "Trimisă",
  verificata: "Verificată",
  respinsa: "Respinsă",
  castigatoare: "Câștigătoare",
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function displayError(error: unknown): string {
  if (error instanceof ApiRequestError) return error.message;
  if (error instanceof Error && error.message === DOWNLOAD_ERROR) return DOWNLOAD_ERROR;
  return "Nu pot deschide clipul. Încearcă din nou.";
}

function isAccessError(error: unknown): boolean {
  return error instanceof ApiRequestError && error.kind === "access";
}

function isPending(status: FanClipResponse["status"] | null): boolean {
  return status === "in_coada" || status === "randare";
}

function isReady(response: FanClipResponse): response is ReadyClip {
  return response.status === "gata";
}

function DoneToolbar({ onPress, waiting = false }: { onPress: () => void; waiting?: boolean }) {
  return (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Button
        accessibilityLabel={waiting ? "Renunță la clip și revino la invitație." : "Încheie și revino."}
        onPress={onPress}
      >
        {waiting ? "Renunță" : "Gata"}
      </Stack.Toolbar.Button>
    </Stack.Toolbar>
  );
}

function WaitingKeepAwake() {
  useKeepAwake("fan-clip-result-wait");
  return null;
}

export default function FanClipResultScreen() {
  const { id: idParam, token: tokenParam, upload, istoric } = useLocalSearchParams<{
    id?: string;
    token?: string;
    upload?: string;
    istoric?: string;
  }>();
  const clipId = Number(firstParam(idParam));
  const token = firstParam(tokenParam);
  const fromHistory = firstParam(istoric) === "1";
  const freshUpload = !fromHistory && firstParam(upload) === "nou";
  const router = useRouter();
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const headerHeight = useHeaderHeight();
  const hasAccess = useRequireAccess();
  const [historyScope] = useState(getClipHistoryScope);
  const currentScope = useSyncExternalStore(subscribeClipHistoryScope, getClipHistoryScope, getClipHistoryScope);
  const [viewportHeight, setViewportHeight] = useState(0);
  const [actionBarHeight, setActionBarHeight] = useState(0);
  const [aiTagHeight, setAiTagHeight] = useState(0);
  const [clipState, setClipState] = useState<ClipScreenState>({ kind: "loading" });
  const [historyKit, setHistoryKit] = useState<KitOpenResponse | null>(null);
  const [historySaveFailed, setHistorySaveFailed] = useState(false);
  const [waitingUri, setWaitingUri] = useState<string | null>(null);
  const [preparingRetry, setPreparingRetry] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [isActive, setIsActive] = useState(AppState.currentState === "active");
  const [consent, setConsent] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [shareUnavailable, setShareUnavailable] = useState(false);
  const mounted = useRef(false);
  const accessRedirected = useRef(false);
  const requestInFlight = useRef(false);
  const consentInFlight = useRef(false);
  const saveInFlight = useRef(false);
  const savedMetricSent = useRef(false);
  const sharedMetricSent = useRef(false);
  const readyFanKey = useRef<string | null>(null);
  const entryRefreshInFlight = useRef(false);
  const currentRequest = useRef("");
  const statusRef = useRef<FanClipResponse["status"] | null>(null);
  const pendingUpload = useRef<ReturnType<typeof openPendingClipWait> | null>(null);
  const preparingRetryRef = useRef(false);
  const pendingClipId = useRef<number | null>(null);
  const revealHapticSent = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    setWaitingUri(null);
    if (historyScope !== getClipHistoryScope() || fromHistory || !hasAccess || !token || !Number.isSafeInteger(clipId) || clipId < 1) return;
    const wait = openPendingClipWait(token, clipId);
    pendingUpload.current = wait;
    void wait.recording.then((record) => {
      if (pendingUpload.current === wait && record && new File(record.fileUri).exists) {
        setWaitingUri(record.fileUri);
      }
    }).catch(() => undefined);
    return () => {
      if (pendingUpload.current !== wait) return;
      pendingUpload.current = null;
      if (accessRedirected.current || historyScope !== getClipHistoryScope()) return; // Keep the original through reauthentication.
      void wait.discard().catch(() => undefined);
    };
  }, [clipId, fromHistory, hasAccess, historyScope, token]);

  const discardWaitingFootage = useCallback(async () => {
    const wait = pendingUpload.current;
    if (!wait) return;
    try {
      await wait.discard();
    } finally {
      if (pendingUpload.current === wait) setWaitingUri(null);
    }
  }, []);

  const redirectForAccess = useCallback(() => {
    if (!mounted.current || accessRedirected.current || historyScope !== getClipHistoryScope()) return;
    accessRedirected.current = true;
    void clearAccess()
      .catch(() => undefined)
      .then(() => router.replace({ pathname: "/acces", params: { motiv: "respins" } }));
  }, [historyScope, router]);

  const loadClip = useCallback(async (requestKey: string) => {
    const isCurrent = () => mounted.current && currentRequest.current === requestKey
      && historyScope === getClipHistoryScope();
    if (requestInFlight.current || !isCurrent()) return;
    requestInFlight.current = true;

    try {
      if (!Number.isSafeInteger(clipId) || clipId < 1) throw new Error("Nu pot deschide clipul. Încearcă din nou.");
      const fanKey = await getFanKey();
      if (!isCurrent()) return;
      if (fromHistory) {
        const history = await readClipHistory(historyScope, fanKey);
        if (!isCurrent()) return;
        if (!history.some((clip) => clip.id === clipId && clip.token === token)) {
          throw new ApiRequestError("Clipul nu mai este disponibil în istoricul tău.", "server");
        }
      }
      const response = await api.fanClip(clipId, fanKey);
      if (!isCurrent()) return;
      if (response.id !== clipId) throw new Error("Unexpected clip ID.");

      if (response.status === "in_coada" || response.status === "randare") {
        pendingClipId.current = clipId;
        statusRef.current = response.status;
        setClipState({ kind: "pending" });
        return;
      }

      if (response.status === "eroare") {
        statusRef.current = "eroare";
        setClipState({ kind: "error", message: response.message, source: fromHistory ? "load" : "render" });
        return;
      }

      if (!isReady(response)) throw new Error("Nu pot deschide clipul. Încearcă din nou.");
      let readyResponse = response;
      statusRef.current = "gata";
      setClipState({ kind: "downloading" });
      if (!readyResponse.video_url) throw new Error(DOWNLOAD_ERROR);

      if (fromHistory && token) {
        // Check the original kit before loading media. Clip IDs can be reused after a database reset.
        const kit = await api.openKit(token, "link", fanKey);
        if (!isCurrent()) return;
        rememberKit({ token, entry: "link", kit });
        setHistoryKit(kit);
      }

      const newUpload = !fromHistory && Boolean(await pendingUpload.current?.recording);
      if (!isCurrent()) return;
      let localUri: string;
      try {
        localUri = await fetchFanClipFile({ id: clipId, kitToken: token, videoUrl: readyResponse.video_url, fanKey, refresh: newUpload });
      } catch (error: unknown) {
        if (!(error instanceof ApiRequestError) || error.status !== 403) throw error;

        const refreshed = await api.fanClip(clipId, fanKey);
        if (!isCurrent()) return;
        if (refreshed.id !== clipId) throw new Error("Unexpected clip ID.");
        if (refreshed.status === "in_coada" || refreshed.status === "randare") {
          pendingClipId.current = clipId;
          statusRef.current = refreshed.status;
          setClipState({ kind: "pending" });
          return;
        }
        if (refreshed.status === "eroare") {
          statusRef.current = "eroare";
          setClipState({ kind: "error", message: refreshed.message, source: fromHistory ? "load" : "render" });
          return;
        }
        if (!isReady(refreshed)) throw new Error(DOWNLOAD_ERROR);
        readyResponse = refreshed;
        if (!readyResponse.video_url) throw new Error(DOWNLOAD_ERROR);
        localUri = await fetchFanClipFile({ id: clipId, kitToken: token, videoUrl: readyResponse.video_url, fanKey });
      }

      if (!isCurrent()) return;
      const reveal = !fromHistory && (pendingClipId.current === clipId || (freshUpload && newUpload));
      await discardWaitingFootage();
      if (!isCurrent()) return;
      statusRef.current = "gata";
      setConsent(readyResponse.display_consent);
      setConsentError(false);
      readyFanKey.current = fanKey;
      setClipState({ kind: "ready", response: readyResponse, localUri, fanKey, reveal });
      if (newUpload && token) {
        const kit = recallKit(token)?.kit;
        if (kit) {
          void rememberClipInHistory(historyScope, fanKey, { id: clipId, token, title: kit.title, artist: kit.artist })
            .catch(() => { if (isCurrent()) setHistorySaveFailed(true); });
        }
      }
    } catch (error: unknown) {
      if (!isCurrent()) return;
      // A failed status read says nothing about the render. Keep the original for retry.
      if (error instanceof ApiRequestError && error.kind === "network" && isPending(statusRef.current)) return;
      statusRef.current = null;
      if (isAccessError(error)) {
        redirectForAccess();
        return;
      }
      setClipState({ kind: "error", message: displayError(error), source: "load" });
    } finally {
      requestInFlight.current = false;
    }
  }, [clipId, discardWaitingFootage, freshUpload, fromHistory, historyScope, redirectForAccess, token]);

  useEffect(() => {
    if (!hasAccess) return;
    const requestKey = `${clipId}:${attempt}`;
    currentRequest.current = requestKey;
    statusRef.current = null;
    readyFanKey.current = null;
    setClipState({ kind: "loading" });
    void loadClip(requestKey);
    return () => {
      if (currentRequest.current === requestKey) currentRequest.current = "";
    };
  }, [attempt, clipId, hasAccess, loadClip]);

  useFocusEffect(
    useCallback(() => {
      const fanKey = readyFanKey.current;
      if (!fanKey || entryRefreshInFlight.current || (historyScope !== getClipHistoryScope())) return;
      entryRefreshInFlight.current = true;
      void api.fanClip(clipId, fanKey)
        .then((response) => {
          if (historyScope !== getClipHistoryScope()) return;
          if (response.status !== "gata") return;
          setClipState((current) => current.kind === "ready"
            ? { ...current, response: { ...current.response, entry: response.entry ?? null } }
            : current);
        })
        .catch((error: unknown) => {
          if (isAccessError(error) && historyScope === getClipHistoryScope()) redirectForAccess();
        })
        .finally(() => { entryRefreshInFlight.current = false; });
    }, [clipId, historyScope, redirectForAccess]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      const nextIsActive = nextState === "active";
      setIsActive(nextIsActive);
      if (nextIsActive && isPending(statusRef.current)) {
        void loadClip(currentRequest.current);
      }
    });
    return () => subscription.remove();
  }, [loadClip]);

  useEffect(() => {
    if (!isActive || clipState.kind !== "pending") return;
    const requestKey = currentRequest.current;
    const interval = setInterval(() => void loadClip(requestKey), POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [clipState.kind, isActive, loadClip]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const retryRender = useCallback(async () => {
    const wait = pendingUpload.current;
    if (!token || !wait || preparingRetryRef.current) return;
    preparingRetryRef.current = true;
    setPreparingRetry(true);
    try {
      const updated = await wait.replaceRequestId(Crypto.randomUUID());
      if (!mounted.current || pendingUpload.current !== wait || !currentRequest.current) return;
      if (!updated) {
        await discardWaitingFootage();
        return;
      }

      const requestKey = currentRequest.current;
      currentRequest.current = "";
      pendingUpload.current = null;
      try {
        router.replace({ pathname: "/fan/kit/[token]/filmare", params: { token } });
      } catch (error: unknown) {
        currentRequest.current = requestKey;
        pendingUpload.current = wait;
        throw error;
      }
    } catch {
      if (mounted.current && currentRequest.current) {
        Alert.alert("Nu pot relua montajul", "Încearcă din nou.");
      }
    } finally {
      preparingRetryRef.current = false;
      if (mounted.current) setPreparingRetry(false);
    }
  }, [discardWaitingFootage, router, token]);

  const refilm = useCallback(async () => {
    if (preparingRetryRef.current || !currentRequest.current) return;
    const requestKey = currentRequest.current;
    currentRequest.current = "";
    await discardWaitingFootage().catch(() => undefined);
    if (!mounted.current) return;
    if (!token) {
      router.replace("/fan");
      return;
    }
    try {
      const pathname = await resolveFilmingPath(token);
      if (mounted.current && navigation.isFocused() && historyScope === getClipHistoryScope()) {
        router.replace({ pathname, params: { token } });
      }
    } catch {
      currentRequest.current = requestKey;
      if (mounted.current && navigation.isFocused()) Alert.alert("Nu pot deschide filmarea", "Încearcă din nou.");
    }
  }, [discardWaitingFootage, historyScope, navigation, router, token]);

  const toggleConsent = useCallback(async () => {
    if (consentInFlight.current || clipState.kind !== "ready") return;
    consentInFlight.current = true;
    const previous = consent;
    const next = !previous;
    setConsent(next);
    setConsentError(false);
    try {
      const result = await api.setConsent(clipId, next, clipState.fanKey);
      if (mounted.current) setConsent(result.display_consent);
    } catch (error: unknown) {
      if (mounted.current) {
        setConsent(previous);
        setConsentError(true);
      }
      if (isAccessError(error)) redirectForAccess();
    } finally {
      consentInFlight.current = false;
    }
  }, [clipId, clipState, consent, redirectForAccess]);

  const saveClip = useCallback(async (localUri: string, fanKey: string) => {
    if (saveInFlight.current || saveState === "saved") return;
    saveInFlight.current = true;
    setSaveState("saving");
    try {
      const permission = await requestPermissionsAsync(true);
      if (!permission.granted) {
        setSaveState("denied");
        return;
      }
      if (!mounted.current || historyScope !== getClipHistoryScope()) return;
      await saveToLibraryAsync(localUri);
      if (historyScope !== getClipHistoryScope()) return;
      setSaveState("saved");
      if (!savedMetricSent.current) {
        savedMetricSent.current = true;
        void api.markSaved(clipId, fanKey).catch(() => undefined);
      }
      AccessibilityInfo.announceForAccessibility("Clipul a fost salvat în Poze.");
      haptics.success();
    } catch {
      setSaveState("error");
    } finally {
      saveInFlight.current = false;
    }
  }, [clipId, historyScope, saveState]);

  const finish = useCallback(() => {
    const stack = navigation.getState();
    const previousRoutes = stack?.routes.slice(0, stack.index) ?? [];
    if (!stack || previousRoutes.some((route) => route.name === "index")) {
      router.dismissTo("/");
    } else {
      // A kit opened directly can start the stack without the home screen.
      navigation.dispatch(CommonActions.reset({ ...stack, index: 0, routes: [{ name: "index" }] }));
    }
  }, [navigation, router]);

  const handleDone = useCallback(() => {
    if (clipState.kind !== "ready" || saveState === "saved") {
      finish();
      return;
    }

    Alert.alert("Clipul nu e salvat în Poze", "Îl poți salva acum pentru a avea o copie pe telefon.", [
      { text: "Salvează în Poze", onPress: () => void saveClip(clipState.localUri, clipState.fanKey) },
      { text: "Ieși fără să salvezi", style: "destructive", onPress: finish },
      { text: "Rămâi", style: "cancel" },
    ]);
  }, [clipState, finish, saveClip, saveState]);

  const cancelWait = useCallback(async () => {
    if (!currentRequest.current) return;
    currentRequest.current = "";
    setWaitingUri(null);
    await discardWaitingFootage().catch(() => undefined);
    if (!mounted.current) return;
    if (token) {
      router.dismissTo({ pathname: "/fan/kit/[token]", params: { token } });
    } else {
      finish();
    }
  }, [discardWaitingFootage, finish, router, token]);

  const shareClip = useCallback(async (localUri: string, kitToken?: string) => {
    setShareUnavailable(false);
    try {
      if (!(await Sharing.isAvailableAsync())) {
        setShareUnavailable(true);
        return;
      }
      if (!mounted.current || historyScope !== getClipHistoryScope()) return;
      await Sharing.shareAsync(localUri, { mimeType: "video/mp4" });
      if (historyScope === getClipHistoryScope() && kitToken && !sharedMetricSent.current) {
        sharedMetricSent.current = true;
        void api.markShared(kitToken).catch(() => undefined);
      }
    } catch {
      setShareUnavailable(true);
    }
  }, [historyScope]);

  useEffect(() => {
    if (clipState.kind !== "ready" || !clipState.reveal || revealHapticSent.current) return;
    revealHapticSent.current = true;
    if (isFocused && AppState.currentState === "active") haptics.success();
  }, [clipState, isFocused]);

  const historyNavigation = fromHistory
    ? <Stack.Screen options={{ headerBackVisible: true, gestureEnabled: true }} />
    : null;

  if (historyScope !== currentScope) {
    return (
      <Screen contentStyle={styles.loadingScreen} headerInset>
        {historyNavigation ?? <DoneToolbar onPress={finish} />}
        <StateView kind="error" message={fromHistory ? "Clipul nu mai este disponibil în istoricul tău." : "Sesiunea s-a schimbat. Redeschide invitația."} />
      </Screen>
    );
  }

  if (!hasAccess && !fromHistory) {
    return (
      <Screen contentStyle={styles.loadingScreen} headerInset>
        <DoneToolbar onPress={handleDone} />
        <StateView kind="loading" label="Verific accesul…" loadingColor={theme.colors.fanText} />
      </Screen>
    );
  }

  // The fan clip holds only the fan's own footage, so it never takes the artist clip's label (plan/05).
  const aiLabel = "Montaj asistat de AI";
  const kit = fromHistory ? historyKit : token ? recallKit(token)?.kit : undefined;
  const campaign = kit?.campaign ?? null;
  const isWaiting = clipState.kind === "pending" || clipState.kind === "downloading";
  const waitLabel = clipState.kind === "pending" ? "Montez clipul…" : "Descarc clipul…";
  const showWaitingPreview = isWaiting && isFocused && isActive && waitingUri && kit;
  const renderFailed = clipState.kind === "error" && clipState.source === "render";
  const canRetryRender = renderFailed && waitingUri !== null;
  const canCancelWait = (clipState.kind === "error" && waitingUri !== null) || clipState.kind === "pending"
    || (clipState.kind === "downloading" && (freshUpload || waitingUri !== null))
    || (clipState.kind === "loading" && freshUpload);
  const refilmLabel = !token ? "Scanează codul QR" : CAPTURE_MODE === "camera" ? "Filmează din nou" : "Alege altă filmare";
  const refilmAccessibilityLabel = !token ? "Scanează codul QR."
    : CAPTURE_MODE === "camera" ? "Filmează din nou pe aceeași piesă." : "Alege o altă filmare pentru aceeași piesă.";
  const entry = clipState.kind === "ready" ? clipState.response.entry : null;
  const contest = entry ? {
    label: "Vezi înscrierea",
    detail: `${entry.code} · ${entryStatusLabels[entry.status]}`,
    accessibilityLabel: `Vezi înscrierea. Cod de concurs ${entry.code}. Stare: ${entryStatusLabels[entry.status]}.`,
  } : campaign?.entry_open ? {
    label: "Intră în concurs",
    detail: `Premiu: ${campaign.reward}`,
    accessibilityLabel: `Intră în concurs. Premiu: ${campaign.reward}.`,
  } : null;
  const openContest = () => {
    haptics.tap();
    router.push({
      pathname: "/fan/clip/[id]/concurs",
      params: { id: String(clipId), token: token ?? "" },
    } as never);
  };
  // The scroll viewport ends above the measured footer. Leave room inside it for the AI label.
  const maxFrameHeight = viewportHeight > 0 && actionBarHeight > 0 && aiTagHeight > 0
    ? Math.max(120, viewportHeight - headerHeight - aiTagHeight - 3 * theme.spacing.sm)
    : undefined;
  const showHistoryPlaceholder = fromHistory && (!hasAccess || clipState.kind === "loading" || isWaiting);
  const readyMedia = clipState.kind === "ready" && !showHistoryPlaceholder;
  const historyLoadingLabel = !hasAccess ? "Verific accesul…" : isWaiting ? waitLabel : "Verific clipul…";
  const player = readyMedia || showHistoryPlaceholder ? (
    <ClipPlayer
      aiLabel={aiLabel}
      videoUrl={null}
      posterUrl={null}
      localUri={readyMedia ? clipState.localUri : undefined}
      loadingLabel={showHistoryPlaceholder ? historyLoadingLabel : undefined}
      maxFrameHeight={maxFrameHeight}
      autoPlay={readyMedia && clipState.reveal}
    />
  ) : null;

  return (
    <Screen contentStyle={styles.screen}>
      {clipState.kind === "ready" ? (
        <Stack.Screen options={{
          title: "Clipul tău e gata",
          headerBackVisible: fromHistory,
          gestureEnabled: fromHistory,
        }} />
      ) : historyNavigation}
      {isWaiting && isFocused && isActive ? <WaitingKeepAwake /> : null}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        contentInsetAdjustmentBehavior="automatic"
        onLayout={({ nativeEvent }) => setViewportHeight(nativeEvent.layout.height)}
        showsVerticalScrollIndicator={clipState.kind === "ready"}
        style={[styles.scrollView, clipState.kind === "ready" && { marginBottom: actionBarHeight }]}
      >
        {player ? (
          <View style={styles.readyMedia}>
            {fromHistory ? (
              <Link.AppleZoomTarget>
                <View collapsable={false} style={styles.zoomTarget}>{player}</View>
              </Link.AppleZoomTarget>
            ) : player}
            {readyMedia ? (
              <View style={styles.aiTag} onLayout={({ nativeEvent }) => setAiTagHeight(nativeEvent.layout.height)}>
                <Text maxFontSizeMultiplier={RESULT_LABEL_FONT_SCALE} style={styles.aiTagText}>{aiLabel}</Text>
              </View>
            ) : null}
          </View>
        ) : null}
        {showHistoryPlaceholder ? null : clipState.kind === "loading" ? (
          <StateView kind="loading" label="Verific clipul…" loadingColor={theme.colors.fanText} />
        ) : isWaiting ? (
          showWaitingPreview ? (
            <View style={styles.content}>
              <Text style={styles.title}>{waitLabel}</Text>
              <WaitingClipPreview uri={waitingUri} kit={kit} label={waitLabel} />
            </View>
          ) : clipState.kind === "pending" ? (
            <StateView kind="loading" label={waitLabel} loadingColor={theme.colors.fanText} />
          ) : (
            <View style={styles.content}>
              <Text style={styles.title}>{waitLabel}</Text>
              <ClipPlayer videoUrl={null} posterUrl={null} loadingLabel={waitLabel} />
            </View>
          )
        ) : clipState.kind === "error" ? (
          <StateView
            kind="error"
            message={clipState.message}
            onRetry={canRetryRender ? undefined : renderFailed ? () => void refilm() : retry}
            retryLabel={renderFailed ? refilmLabel : undefined}
            retryAccessibilityLabel={renderFailed
              ? refilmAccessibilityLabel
              : "Încearcă din nou descărcarea clipului."}
          >
            {canRetryRender ? (
              <>
                <Text style={styles.retryNote}>Filmarea e pe telefon. Poți încerca din nou.</Text>
                <View style={styles.messageBlock}>
                  <Button
                    accessibilityLabel="Încearcă din nou montajul cu aceeași filmare."
                    color="fan"
                    disabled={preparingRetry}
                    label="Încearcă din nou"
                    onPress={() => void retryRender()}
                    variant="filled"
                  />
                  <Button
                    accessibilityLabel={refilmAccessibilityLabel}
                    color="fan"
                    disabled={preparingRetry}
                    label={refilmLabel}
                    onPress={() => void refilm()}
                    variant="outline"
                  />
                </View>
              </>
            ) : null}
          </StateView>
        ) : (
          <View style={styles.content}>
            {clipState.response.warning ? (
              <Text style={styles.warning}>{clipState.response.warning}</Text>
            ) : null}
            {historySaveFailed ? (
              <Text accessibilityRole="alert" style={styles.quietError}>Nu pot adăuga clipul în istoric. Îl poți salva în Poze.</Text>
            ) : null}
            <View style={styles.consentBlock}>
              <Text style={styles.consentLabel}>Opțional</Text>
              <Pressable
                accessibilityLabel="Acord opțional pentru afișarea acestui clip doar pe ecranul demo."
                accessibilityRole="checkbox"
                accessibilityState={{ checked: consent }}
                onPress={() => void toggleConsent()}
                style={({ pressed }) => [styles.consentRow, pressed && styles.pressed]}
              >
                <View style={[styles.checkbox, consent && styles.checkboxChecked]}>
                  {consent ? <Icon name="checkmark" size={16} color={theme.colors.background} /> : null}
                </View>
                <Text style={styles.consentText}>Sunt de acord ca acest clip să fie afișat doar pe ecranul demo.</Text>
              </Pressable>
              {consentError ? (
                <Text accessibilityRole="alert" style={styles.quietError}>Nu am putut salva alegerea ta. Încearcă din nou.</Text>
              ) : null}
            </View>
            <Pressable
              accessibilityLabel={CAPTURE_MODE === "camera"
                ? "Filmează din nou pe aceeași piesă."
                : "Alege o altă filmare pentru aceeași piesă."}
              accessibilityRole="button"
              onPress={() => void refilm()}
              style={({ pressed }) => [styles.refilmButton, pressed && styles.pressed]}
            >
              <Text style={styles.refilmText}>{CAPTURE_MODE === "camera" ? "Filmează din nou" : "Alege altă filmare"}</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>
      {readyMedia ? (
        <FloatingActionBar
          onHeightChange={setActionBarHeight}
          status={
            <>
              {saveState === "denied" ? (
                <View style={styles.messageBlock}>
                  <Text maxFontSizeMultiplier={RESULT_LABEL_FONT_SCALE} style={styles.quietError}>
                    Seed nu poate salva clipul în Poze. Permite adăugarea în Configurări.
                  </Text>
                  <Button
                    accessibilityLabel="Deschide Configurări pentru a permite adăugarea clipului în Poze."
                    color="neutral"
                    label="Deschide Configurări"
                    maxFontSizeMultiplier={FOOTER_BUTTON_FONT_SCALE}
                    onPress={() => void Linking.openSettings().catch(() => undefined)}
                  />
                </View>
              ) : saveState === "error" ? (
                <Text accessibilityRole="alert" maxFontSizeMultiplier={RESULT_LABEL_FONT_SCALE} style={styles.quietError}>
                  Nu am putut salva clipul. Încearcă din nou.
                </Text>
              ) : null}
              {shareUnavailable ? (
                <Text accessibilityRole="alert" maxFontSizeMultiplier={RESULT_LABEL_FONT_SCALE} style={styles.quietError}>
                  Nu pot deschide opțiunile de partajare. Încearcă din nou.
                </Text>
              ) : null}
              {contest ? (
                <ContestRow {...contest} onPress={openContest} highlighted={saveState === "saved"} />
              ) : campaign ? (
                <View style={[styles.contestRow, styles.contestClosed]}>
                  <Icon name="trophy" size={20} color={theme.colors.muted} />
                  <Text maxFontSizeMultiplier={RESULT_LABEL_FONT_SCALE} style={[styles.contestTitle, styles.contestCopy]}>
                    Înscrierile s-au închis.
                  </Text>
                </View>
              ) : null}
            </>
          }
        >
          <Button
            accessibilityLabel={saveState === "saved"
              ? "Clipul a fost salvat în Poze."
              : saveState === "saving"
                ? undefined
                : "Salvează clipul în aplicația Poze."}
            color="fan"
            disabled={saveState === "saving" || saveState === "saved"}
            icon={saveState === "saved" ? "checkmark" : undefined}
            label={saveState === "saving" ? "Salvez clipul…" : saveState === "saved" ? "Salvat în Poze" : "Salvează în Poze"}
            maxFontSizeMultiplier={FOOTER_BUTTON_FONT_SCALE}
            onPress={() => void saveClip(clipState.localUri, clipState.fanKey)}
            variant="filled"
          />
          <Button
            accessibilityLabel="Deschide opțiunile de partajare a clipului."
            color="fan"
            label="Distribuie"
            maxFontSizeMultiplier={FOOTER_BUTTON_FONT_SCALE}
            onPress={() => void shareClip(clipState.localUri, token)}
            variant="toned"
          />
        </FloatingActionBar>
      ) : null}
      {!fromHistory && (
        <DoneToolbar onPress={canCancelWait ? () => void cancelWait() : handleDone} waiting={canCancelWait} />
      )}
    </Screen>
  );
}

function ContestRow({
  label, detail, accessibilityLabel, onPress, highlighted,
}: {
  label: string;
  detail: string;
  accessibilityLabel: string;
  onPress: () => void;
  highlighted: boolean;
}) {
  const iconColor = highlighted ? theme.colors.onAccent : theme.colors.fanText;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.contestRow, highlighted && styles.contestHighlighted, pressed && styles.pressed]}
    >
      <Icon name="trophy.fill" size={20} color={iconColor} />
      <View style={styles.contestCopy}>
        <Text maxFontSizeMultiplier={RESULT_LABEL_FONT_SCALE} style={[styles.contestTitle, highlighted && styles.contestOnAccent]}>
          {label}
        </Text>
        <Text
          maxFontSizeMultiplier={RESULT_LABEL_FONT_SCALE}
          numberOfLines={2}
          style={[styles.contestDetail, highlighted && styles.contestOnAccent]}
        >
          {detail}
        </Text>
      </View>
      <Icon name="chevron.right" size={14} color={iconColor} weight="semibold" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    paddingBottom: 0,
  },
  screen: {
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  content: {
    gap: theme.spacing.md,
  },
  readyMedia: {
    gap: theme.spacing.sm,
  },
  zoomTarget: {
    alignSelf: "center",
  },
  title: {
    ...theme.type.title,
    color: theme.colors.text,
  },
  aiTag: {
    alignSelf: "center",
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.ai,
  },
  aiTagText: {
    ...theme.type.overline,
    color: theme.colors.ai,
    textAlign: "center",
  },
  warning: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.surface,
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  quietError: {
    color: theme.colors.danger,
    fontFamily: theme.fonts.body,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  messageBlock: {
    gap: theme.spacing.sm,
  },
  retryNote: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    textAlign: "center",
  },
  contestRow: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderWidth: 1,
    borderColor: `${theme.colors.fanText}73`,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
  },
  contestHighlighted: {
    backgroundColor: theme.colors.fan,
    borderColor: theme.colors.fan,
  },
  contestClosed: {
    borderColor: theme.colors.border,
  },
  contestCopy: {
    flex: 1,
  },
  contestTitle: {
    color: theme.colors.text,
    fontFamily: theme.fonts.emphasis,
    fontSize: 15,
    lineHeight: 19,
  },
  contestDetail: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    lineHeight: 18,
  },
  contestOnAccent: {
    color: theme.colors.onAccent,
  },
  consentRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
  },
  consentBlock: {
    gap: theme.spacing.sm,
  },
  consentLabel: {
    ...theme.type.overline,
    color: theme.colors.muted,
  },
  checkbox: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: theme.colors.fanText,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.surface,
  },
  checkboxChecked: {
    backgroundColor: theme.colors.fanText,
  },
  consentText: {
    flex: 1,
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    lineHeight: 20,
  },
  refilmButton: {
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  refilmText: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.emphasis,
    fontSize: 14,
    textAlign: "center",
  },
  pressed: {
    opacity: 0.78,
  },
});
