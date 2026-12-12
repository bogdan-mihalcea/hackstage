import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { impactAsync, ImpactFeedbackStyle } from "expo-haptics";
import { requestPermissionsAsync } from "expo-media-library";
import { saveToLibraryAsync } from "expo-media-library/legacy";
import * as Sharing from "expo-sharing";

import { api } from "@/api";
import { clearAccess } from "@/api/access";
import { ApiRequestError } from "@/api/http";
import type { FanClipResponse } from "@/api/types";
import { getFanKey } from "@/api/fan-key";
import { Button } from "@/components/Button";
import { ClipPlayer } from "@/components/ClipPlayer";
import { Screen } from "@/components/Screen";
import { fetchFanClipFile } from "@/fan/clip-file";
import { recallKit } from "@/fan/kit-session";
import { useRequireAccess } from "@/hooks/use-require-access";
import { theme } from "@/theme";

type ReadyClip = FanClipResponse & { status: "gata" };

type ClipScreenState =
  | { kind: "loading" }
  | { kind: "pending" }
  | { kind: "downloading" }
  | { kind: "error"; message: string; action: "retry" | "refilm" }
  | { kind: "ready"; response: ReadyClip; localUri: string; fanKey: string };

type SaveState = "idle" | "saving" | "saved" | "denied" | "error";

const POLL_INTERVAL_MS = 2_000;
const DOWNLOAD_ERROR = "Nu am putut descărca clipul. Încearcă din nou.";

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function displayError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Serverul a răspuns cu o eroare.";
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

function BackControl({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityLabel="Gata"
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.backControl, pressed && styles.pressed]}
    >
      <Text style={styles.backArrow}>‹</Text>
      <Text style={styles.backLabel}>Gata</Text>
    </Pressable>
  );
}

export default function FanClipResultScreen() {
  const { id: idParam, token: tokenParam } = useLocalSearchParams<{ id?: string; token?: string }>();
  const clipId = Number(firstParam(idParam));
  const token = firstParam(tokenParam);
  const router = useRouter();
  const hasAccess = useRequireAccess();
  const [clipState, setClipState] = useState<ClipScreenState>({ kind: "loading" });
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
  const currentRequest = useRef("");
  const statusRef = useRef<FanClipResponse["status"] | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const redirectForAccess = useCallback(() => {
    if (accessRedirected.current) return;
    accessRedirected.current = true;
    void clearAccess()
      .catch(() => undefined)
      .then(() => router.replace({ pathname: "/acces", params: { motiv: "respins" } }));
  }, [router]);

  const loadClip = useCallback(async (requestKey: string) => {
    if (requestInFlight.current || !mounted.current || currentRequest.current !== requestKey) return;
    requestInFlight.current = true;

    try {
      if (!Number.isSafeInteger(clipId) || clipId < 1) throw new Error("Clipul nu este disponibil.");
      const fanKey = await getFanKey();
      let response = await api.fanClip(clipId, fanKey);
      if (!mounted.current || currentRequest.current !== requestKey) return;

      if (response.status === "in_coada" || response.status === "randare") {
        statusRef.current = response.status;
        setClipState({ kind: "pending" });
        return;
      }

      if (response.status === "eroare") {
        statusRef.current = "eroare";
        setClipState({ kind: "error", message: response.message, action: "refilm" });
        return;
      }

      if (!isReady(response)) throw new Error("Clipul nu este disponibil.");
      let readyResponse = response;
      statusRef.current = "gata";
      setClipState({ kind: "downloading" });
      if (!readyResponse.video_url) throw new Error(DOWNLOAD_ERROR);

      let localUri: string;
      try {
        localUri = await fetchFanClipFile({ id: clipId, videoUrl: readyResponse.video_url, fanKey });
      } catch (error: unknown) {
        if (!(error instanceof ApiRequestError) || error.status !== 403) throw error;

        const refreshed = await api.fanClip(clipId, fanKey);
        if (!mounted.current || currentRequest.current !== requestKey) return;
        if (refreshed.status === "in_coada" || refreshed.status === "randare") {
          statusRef.current = refreshed.status;
          setClipState({ kind: "pending" });
          return;
        }
        if (refreshed.status === "eroare") {
          statusRef.current = "eroare";
          setClipState({ kind: "error", message: refreshed.message, action: "refilm" });
          return;
        }
        if (!isReady(refreshed)) throw new Error(DOWNLOAD_ERROR);
        readyResponse = refreshed;
        if (!readyResponse.video_url) throw new Error(DOWNLOAD_ERROR);
        localUri = await fetchFanClipFile({ id: clipId, videoUrl: readyResponse.video_url, fanKey });
      }

      if (!mounted.current || currentRequest.current !== requestKey) return;
      statusRef.current = "gata";
      setConsent(readyResponse.display_consent);
      setConsentError(false);
      setClipState({ kind: "ready", response: readyResponse, localUri, fanKey });
    } catch (error: unknown) {
      if (!mounted.current || currentRequest.current !== requestKey) return;
      statusRef.current = null;
      if (isAccessError(error)) {
        redirectForAccess();
        return;
      }
      setClipState({ kind: "error", message: displayError(error), action: "retry" });
    } finally {
      requestInFlight.current = false;
    }
  }, [clipId, redirectForAccess]);

  useEffect(() => {
    if (!hasAccess) return;
    const requestKey = `${clipId}:${attempt}`;
    currentRequest.current = requestKey;
    statusRef.current = null;
    setClipState({ kind: "loading" });
    void loadClip(requestKey);
    return () => {
      if (currentRequest.current === requestKey) currentRequest.current = "";
    };
  }, [attempt, clipId, hasAccess, loadClip]);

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
  const refilm = useCallback(() => {
    if (!token) {
      router.replace("/fan");
      return;
    }
    router.replace({ pathname: "/fan/kit/[token]/filmare", params: { token } } as never);
  }, [router, token]);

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

  const saveClip = useCallback(async (localUri: string) => {
    if (saveInFlight.current || saveState === "saved") return;
    saveInFlight.current = true;
    setSaveState("saving");
    try {
      const permission = await requestPermissionsAsync(true);
      if (!permission.granted) {
        setSaveState("denied");
        return;
      }
      await saveToLibraryAsync(localUri);
      setSaveState("saved");
      void impactAsync(ImpactFeedbackStyle.Light).catch(() => undefined);
    } catch {
      setSaveState("error");
    } finally {
      saveInFlight.current = false;
    }
  }, [saveState]);

  const shareClip = useCallback(async (localUri: string) => {
    setShareUnavailable(false);
    try {
      if (!(await Sharing.isAvailableAsync())) {
        setShareUnavailable(true);
        return;
      }
      await Sharing.shareAsync(localUri, { mimeType: "video/mp4" });
    } catch {
      setShareUnavailable(true);
    }
  }, []);

  if (!hasAccess) {
    return (
      <Screen contentStyle={styles.screen}>
        <Text style={styles.stateText}>Verific codul de acces…</Text>
      </Screen>
    );
  }

  const aiLabel = (token ? recallKit(token)?.kit.ai_label : undefined) || "Montaj asistat de AI";

  return (
    <Screen contentStyle={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        style={styles.scrollView}
      >
        <BackControl onPress={() => router.replace("/")} />
        {clipState.kind === "loading" ? (
          <StateBlock label="Se încarcă clipul…" />
        ) : clipState.kind === "pending" ? (
          <StateBlock label="Montez clipul…" />
        ) : clipState.kind === "downloading" ? (
          <View style={styles.content}>
            <Heading />
            <ClipPlayer videoUrl={null} posterUrl={null} loadingLabel="Se încarcă clipul…" />
          </View>
        ) : clipState.kind === "error" ? (
          <View style={styles.content}>
            <Text accessibilityRole="alert" style={styles.errorText}>{clipState.message}</Text>
            <Button
              color="neutral"
              label={clipState.action === "refilm" ? "Refilmează" : "Reîncearcă"}
              onPress={clipState.action === "refilm" ? refilm : retry}
            />
          </View>
        ) : (
          <View style={styles.content}>
            <Heading />
            <ClipPlayer videoUrl={null} posterUrl={null} localUri={clipState.localUri} />
            <View style={styles.aiTag}>
              <Text style={styles.aiTagText}>{aiLabel}</Text>
            </View>
            {clipState.response.warning ? (
              <Text style={styles.warning}>{clipState.response.warning}</Text>
            ) : null}

            <Button
              color="pink"
              disabled={saveState === "saving" || saveState === "saved"}
              label={saveState === "saving" ? "Se salvează…" : saveState === "saved" ? "Salvat în galerie ✓" : "Salvează în galerie"}
              onPress={() => void saveClip(clipState.localUri)}
              variant="filled"
            />
            {saveState === "denied" ? (
              <View style={styles.messageBlock}>
                <Text style={styles.quietError}>Seed nu are voie să adauge în galerie. Poți porni accesul din Setări.</Text>
                <Button color="neutral" label="Deschide Setările" onPress={() => void Linking.openSettings().catch(() => undefined)} />
              </View>
            ) : saveState === "error" ? (
              <Text accessibilityRole="alert" style={styles.quietError}>Nu am putut salva clipul. Încearcă din nou.</Text>
            ) : null}

            <Button color="pink" label="Distribuie" onPress={() => void shareClip(clipState.localUri)} />
            {shareUnavailable ? (
              <Text accessibilityRole="alert" style={styles.quietError}>Distribuirea nu e disponibilă pe acest dispozitiv.</Text>
            ) : null}
            <Button color="neutral" label="Refilmează" onPress={refilm} />

            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: consent }}
              onPress={() => void toggleConsent()}
              style={({ pressed }) => [styles.consentRow, pressed && styles.pressed]}
            >
              <View style={[styles.checkbox, consent && styles.checkboxChecked]}>
                {consent ? <Text style={styles.checkboxMark}>✓</Text> : null}
              </View>
              <Text style={styles.consentText}>Sunt de acord ca acest clip să apară pe ecranul demo.</Text>
            </Pressable>
            {consentError ? (
              <Text accessibilityRole="alert" style={styles.quietError}>Nu am putut salva acordul. Încearcă din nou.</Text>
            ) : null}
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

function Heading() {
  return (
    <View style={styles.headingBlock}>
      <Text style={styles.title}>Clipul tău e gata</Text>
      <Text style={styles.readyLabel}>MP4 gata.</Text>
    </View>
  );
}

function StateBlock({ label }: { label: string }) {
  return (
    <View style={styles.stateBlock}>
      <ActivityIndicator color={theme.colors.pink} />
      <Text accessibilityRole="progressbar" style={styles.stateText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  content: {
    gap: theme.spacing.md,
  },
  backControl: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    minWidth: 84,
    paddingHorizontal: 8,
  },
  backArrow: {
    color: theme.colors.text,
    fontSize: 30,
  },
  backLabel: {
    color: theme.colors.muted,
    fontSize: 14,
    fontWeight: "600",
  },
  headingBlock: {
    gap: theme.spacing.xs,
  },
  title: {
    color: theme.colors.text,
    fontFamily: theme.fonts.title,
    fontSize: 28,
    fontWeight: "800",
  },
  readyLabel: {
    color: theme.colors.lime,
    fontSize: 16,
    fontWeight: "800",
  },
  aiTag: {
    alignSelf: "center",
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.violet,
  },
  aiTagText: {
    color: theme.colors.violet,
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },
  warning: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.surface,
    color: theme.colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  stateBlock: {
    flex: 1,
    minHeight: 180,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.md,
  },
  stateText: {
    color: theme.colors.text,
    fontSize: 16,
    textAlign: "center",
  },
  errorText: {
    color: theme.colors.danger,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
  },
  quietError: {
    color: theme.colors.danger,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  messageBlock: {
    gap: theme.spacing.sm,
  },
  consentRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
  },
  checkbox: {
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: theme.colors.pink,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.surface,
  },
  checkboxChecked: {
    backgroundColor: theme.colors.pink,
  },
  checkboxMark: {
    color: theme.colors.background,
    fontSize: 16,
    fontWeight: "900",
  },
  consentText: {
    flex: 1,
    color: theme.colors.text,
    fontSize: 14,
    lineHeight: 20,
  },
  pressed: {
    opacity: 0.78,
  },
});
