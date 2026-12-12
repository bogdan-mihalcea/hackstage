import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import {
  AccessibilityInfo,
  Alert,
  AppState,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import * as Clipboard from "expo-clipboard";
import * as Sharing from "expo-sharing";
import * as WebBrowser from "expo-web-browser";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/api";
import { clearAccess } from "@/api/access";
import { ApiRequestError } from "@/api/http";
import { getSource, type DataSource } from "@/api/source";
import type { CampaignEntry, CampaignEntryRequest, FanClipTikTokAccount, TikTokVideo } from "@/api/types";
import { getFanKey } from "@/api/fan-key";
import { Button, type ButtonVariant } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/Screen";
import { StateView } from "@/components/StateView";
import { fetchFanClipFile } from "@/fan/clip-file";
import { recallKit } from "@/fan/kit-session";
import { useRequireAccess } from "@/hooks/use-require-access";
import { formatCampaignEndDate, formatReadTime, formatTikTokVideoMeta } from "@/lib/format";
import { haptics } from "@/lib/haptics";
import { theme } from "@/theme";

type ReadyContest = {
  kind: "ready";
  tiktok: FanClipTikTokAccount | null;
  entry: CampaignEntry | null;
  videoUrl: string | null;
};

type ContestState = { kind: "loading" } | { kind: "error"; message: string } | ReadyContest;

type VideoList =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; videos: TikTokVideo[] };

type EntryMethod = "video_id" | "post_url";

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function isAccessError(error: unknown): boolean {
  return error instanceof ApiRequestError && error.kind === "access";
}

function displayError(error: unknown): string {
  if (error instanceof ApiRequestError) return error.message;
  return "Ceva nu a mers. Încearcă din nou.";
}

function isHttpsUrl(value: string): boolean {
  const cleanUrl = value.trim();
  if (!/^https:\/\//i.test(cleanUrl)) return false;
  try {
    return Boolean(new URL(cleanUrl).hostname);
  } catch {
    return false;
  }
}

function videoListError(error: unknown): string {
  if (
    error instanceof ApiRequestError &&
    error.kind === "server" &&
    (error.status ?? 0) >= 400 &&
    error.message !== "Serverul nu a putut răspunde. Încearcă din nou."
  ) {
    return error.message;
  }
  return "Nu pot citi postările acum. Încearcă din nou.";
}

function statusLabel(status: CampaignEntry["status"]): string {
  switch (status) {
    case "trimisa": return "Înscriere trimisă";
    case "verificata": return "Postare verificată";
    case "respinsa": return "Înscriere respinsă";
    case "castigatoare": return "Ai câștigat";
  }
}

function StepCard({ number, title, done, children }: {
  number: number;
  title: string;
  done: boolean;
  children?: ReactNode;
}) {
  return (
    <View style={styles.stepCard}>
      <View style={styles.stepHeading}>
        <View style={[styles.stepMarker, !done && styles.stepNumber]}>
          {done ? <Icon name="checkmark" size={18} color={theme.colors.lime} /> : (
            <Text style={styles.stepNumberText}>{number}</Text>
          )}
        </View>
        <Text accessibilityRole="header" style={styles.stepTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

export default function FanContestScreen() {
  const { id: idParam, token: tokenParam } = useLocalSearchParams<{ id?: string; token?: string }>();
  const clipId = Number(firstParam(idParam));
  const token = firstParam(tokenParam) ?? "";
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const hasAccess = useRequireAccess();
  const [contestState, setContestState] = useState<ContestState>({ kind: "loading" });
  const [videoList, setVideoList] = useState<VideoList>({ kind: "loading" });
  const [listVersion, setListVersion] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showFallback, setShowFallback] = useState(false);
  const [postUrl, setPostUrl] = useState("");
  const [submissionError, setSubmissionError] = useState<{ method: EntryMethod; message: string } | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [disconnectError, setDisconnectError] = useState<string | null>(null);
  const [shareUnavailable, setShareUnavailable] = useState(false);
  const [submitting, setSubmitting] = useState<EntryMethod | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [source, setSource] = useState<DataSource | null>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const focused = useRef(false);
  const mounted = useRef(false);
  const clipRequest = useRef(0);
  const submitInFlight = useRef(false);
  const connectInFlight = useRef(false);
  const disconnectInFlight = useRef(false);
  const shareInFlight = useRef(false);
  const sharedMetricSent = useRef(false);
  const accessRedirected = useRef(false);
  const previousContest = useRef<ReadyContest | null>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openedKit = token ? recallKit(token) : null;
  const campaign = openedKit?.kit.campaign ?? null;
  const entry = contestState.kind === "ready" ? contestState.entry : null;
  const accountName = contestState.kind === "ready" && !contestState.entry
    ? contestState.tiktok?.display_name
    : undefined;

  useEffect(() => {
    mounted.current = true;
    void getSource().then((value) => { if (mounted.current) setSource(value); });
    return () => {
      mounted.current = false;
      if (copiedTimer.current !== null) clearTimeout(copiedTimer.current);
    };
  }, []);

  useEffect(() => {
    if (contestState.kind !== "ready") return;
    const previous = previousContest.current;
    previousContest.current = contestState;
    if (!previous) return;

    const { entry, tiktok } = contestState;
    if (tiktok && previous.tiktok?.display_name !== tiktok.display_name) {
      AccessibilityInfo.announceForAccessibility("Cont TikTok conectat.");
    }
    if (entry && !previous.entry) {
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }
    if (entry && previous.entry?.status !== entry.status) {
      AccessibilityInfo.announceForAccessibility(statusLabel(entry.status));
    } else if (entry?.metrics && previous.entry?.metrics?.measured_at !== entry.metrics.measured_at) {
      AccessibilityInfo.announceForAccessibility("Cifrele înscrierii au fost actualizate.");
    }
  }, [contestState]);

  const redirectForAccess = useCallback(() => {
    if (accessRedirected.current) return;
    accessRedirected.current = true;
    void clearAccess()
      .catch(() => undefined)
      .then(() => router.replace({ pathname: "/acces", params: { motiv: "respins" } }));
  }, [router]);

  const refreshClip = useCallback(async ({ showLoading = false, disconnected = false } = {}) => {
    if (!mounted.current || disconnectInFlight.current) return;
    if (!Number.isSafeInteger(clipId) || clipId < 1) {
      setContestState({ kind: "error", message: "Nu pot deschide înscrierea. Încearcă din nou." });
      return;
    }

    const requestId = ++clipRequest.current;
    if (showLoading) setContestState((state) => state.kind === "ready" ? state : { kind: "loading" });
    try {
      const fanKey = await getFanKey();
      const response = await api.fanClip(clipId, fanKey);
      if (!mounted.current || requestId !== clipRequest.current) return;
      if (response.status === "gata") {
        const tiktok = disconnected ? null : response.tiktok ?? null;
        setContestState({ kind: "ready", tiktok, entry: response.entry ?? null, videoUrl: response.video_url });
        if (tiktok) setConnectionError(null);
      } else if (!disconnected) {
        setContestState({
          kind: "error",
          message: response.status === "eroare" ? response.message : "Clipul nu e încă gata. Încearcă din nou.",
        });
      }
    } catch (error: unknown) {
      if (!mounted.current || requestId !== clipRequest.current) return;
      if (isAccessError(error)) redirectForAccess();
      else if (!disconnected) setContestState({ kind: "error", message: displayError(error) });
    }
  }, [clipId, redirectForAccess]);

  useFocusEffect(
    useCallback(() => {
      if (!hasAccess) return;
      focused.current = true;
      if (!connectInFlight.current) void refreshClip({ showLoading: true });
      return () => { focused.current = false; };
    }, [hasAccess, refreshClip]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (focused.current && nextState === "active" && !connectInFlight.current) void refreshClip();
    });
    return () => subscription.remove();
  }, [refreshClip]);

  const handleMissingAccount = useCallback((error: ApiRequestError) => {
    setConnectionError(error.message);
    setSubmissionError(null);
    setContestState((state) => state.kind === "ready" ? { ...state, tiktok: null } : state);
    void refreshClip({ disconnected: true });
  }, [refreshClip]);

  useEffect(() => {
    if (accountName === undefined) {
      setVideoList({ kind: "loading" });
      setSelectedId(null);
      setShowFallback(false);
      setPostUrl("");
      return;
    }

    let active = true;
    setVideoList({ kind: "loading" });
    void (async () => {
      try {
        const fanKey = await getFanKey();
        const { videos } = await api.tiktokVideos(clipId, fanKey);
        if (!active) return;
        setSelectedId((id) => {
          if (videos.some((video) => video.id === id)) return id;
          return videos.find((video) => video.suggested)?.id ?? null;
        });
        setVideoList({ kind: "ready", videos });
      } catch (error: unknown) {
        if (!active) return;
        if (error instanceof ApiRequestError && error.status === 409) handleMissingAccount(error);
        else if (isAccessError(error)) redirectForAccess();
        else setVideoList({ kind: "error", message: videoListError(error) });
      }
    })();
    return () => { active = false; };
  }, [accountName, clipId, handleMissingAccount, listVersion, redirectForAccess]);

  const reloadVideos = () => {
    setSubmissionError(null);
    setListVersion((version) => version + 1);
  };

  const copyHashtag = async () => {
    if (!campaign?.hashtag) return;
    await Clipboard.setStringAsync(campaign.hashtag);
    if (!mounted.current) return;
    setCopied(true);
    AccessibilityInfo.announceForAccessibility(`${campaign.hashtag} a fost copiat.`);
    haptics.tap();
    if (copiedTimer.current !== null) clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(false), 2_000);
  };

  const shareClip = async (videoUrl: string | null) => {
    if (shareInFlight.current) return;
    shareInFlight.current = true;
    setIsSharing(true);
    setShareUnavailable(false);
    try {
      await copyHashtag();
      if (!videoUrl || !(await Sharing.isAvailableAsync())) {
        if (mounted.current) setShareUnavailable(true);
        return;
      }

      const fanKey = await getFanKey();
      let localUri: string;
      try {
        localUri = await fetchFanClipFile({ id: clipId, kitToken: token, videoUrl, fanKey });
      } catch (error: unknown) {
        if (!(error instanceof ApiRequestError) || error.status !== 403) throw error;
        const refreshed = await api.fanClip(clipId, fanKey);
        if (refreshed.status !== "gata" || !refreshed.video_url) throw error;
        localUri = await fetchFanClipFile({ id: clipId, kitToken: token, videoUrl: refreshed.video_url, fanKey });
      }

      if (!mounted.current) return;
      await Sharing.shareAsync(localUri, { mimeType: "video/mp4" });
      if (token && !sharedMetricSent.current) {
        sharedMetricSent.current = true;
        void api.markShared(token).catch(() => undefined);
      }
    } catch (error: unknown) {
      if (!mounted.current) return;
      if (isAccessError(error)) redirectForAccess();
      else setShareUnavailable(true);
    } finally {
      shareInFlight.current = false;
      if (mounted.current) setIsSharing(false);
    }
  };

  const submitEntry = async (body: CampaignEntryRequest) => {
    if (submitInFlight.current || disconnectInFlight.current || contestState.kind !== "ready" || !contestState.tiktok) return;
    const method = "video_id" in body ? "video_id" : "post_url";
    setSubmissionError(null);
    submitInFlight.current = true;
    setSubmitting(method);
    try {
      const fanKey = await getFanKey();
      const entry = await api.submitEntry(clipId, fanKey, body);
      if (!mounted.current) return;
      clipRequest.current += 1;
      setContestState((state) => ({ ...(state.kind === "ready" ? state : contestState), entry }));
      haptics.success();
    } catch (error: unknown) {
      if (!mounted.current) return;
      if (error instanceof ApiRequestError && error.status === 409) handleMissingAccount(error);
      else if (isAccessError(error)) redirectForAccess();
      else setSubmissionError({ method, message: displayError(error) });
    } finally {
      submitInFlight.current = false;
      if (mounted.current) setSubmitting(null);
    }
  };

  const submitFallback = () => {
    if (submitInFlight.current || disconnectInFlight.current) return;
    if (isHttpsUrl(postUrl)) {
      void submitEntry({ post_url: postUrl.trim() });
    } else {
      setSubmissionError({ method: "post_url", message: "Lipește linkul complet al postării." });
    }
  };

  const connectTikTok = async () => {
    if (connectInFlight.current) return;
    connectInFlight.current = true;
    setIsConnecting(true);
    setConnectionError(null);
    try {
      const fanKey = await getFanKey();
      const { url } = await api.tiktokConnect(clipId, fanKey);
      if (url) await WebBrowser.openAuthSessionAsync(url, "seed://tiktok-conectat");
    } catch (error: unknown) {
      if (mounted.current) {
        if (isAccessError(error)) redirectForAccess();
        else setConnectionError(displayError(error));
      }
    } finally {
      if (!accessRedirected.current) await refreshClip();
      connectInFlight.current = false;
      if (mounted.current) setIsConnecting(false);
    }
  };

  const disconnectTikTok = async () => {
    if (!mounted.current || disconnectInFlight.current || submitInFlight.current) return;
    disconnectInFlight.current = true;
    clipRequest.current += 1;
    setIsDisconnecting(true);
    setDisconnectError(null);
    try {
      const fanKey = await getFanKey();
      await api.tiktokDisconnect(clipId, fanKey);
      if (!mounted.current) return;
      setConnectionError(null);
      setSubmissionError(null);
      setContestState((state) => state.kind === "ready" ? { ...state, tiktok: null } : state);
    } catch (error: unknown) {
      if (!mounted.current) return;
      if (isAccessError(error)) redirectForAccess();
      else setDisconnectError(displayError(error));
    } finally {
      disconnectInFlight.current = false;
      if (mounted.current) setIsDisconnecting(false);
    }
  };

  const confirmDisconnect = (displayName: string) => {
    Alert.alert(
      "Deconectezi contul TikTok?",
      `Seed nu mai citește postările contului ${displayName}. Poți conecta alt cont.`,
      [
        { text: "Deconectează", style: "destructive", onPress: () => void disconnectTikTok() },
        { text: "Renunță", style: "cancel" },
      ],
    );
  };

  if (!hasAccess) {
    return (
      <Screen contentStyle={styles.screen} headerInset>
        <StateView kind="loading" label="Verific accesul…" loadingColor={theme.colors.pink} />
      </Screen>
    );
  }

  return (
    <Screen contentStyle={styles.screen} edges={["right", "left"]} headerInset>
      <KeyboardAvoidingView style={styles.keyboardAvoidingView} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          ref={scrollRef}
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + theme.spacing.lg }]}
          contentInsetAdjustmentBehavior="never"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {entry ? (
            <View style={styles.resultCard}>
              <Text accessibilityRole="header" style={styles.resultTitle}>Ești în concurs</Text>
              <EntryDetails entry={entry} />
              <MetricsBlock entry={entry} source={source} onRefresh={() => void refreshClip()} />
            </View>
          ) : null}

          {campaign ? (
            <View style={styles.campaignHeader}>
              <Text style={styles.campaignEyebrow}>{campaign.partner_name} · {campaign.title}</Text>
              <Text style={styles.campaignReward}>Premiu: {campaign.reward}</Text>
              <Text style={styles.bodyText}>{campaign.rules}</Text>
              {campaign.ends_at ? (
                <Text style={styles.bodyText}>Până pe {formatCampaignEndDate(campaign.ends_at)}</Text>
              ) : null}
            </View>
          ) : null}

          {contestState.kind === "loading" ? (
            <StateView kind="loading" label="Încarc înscrierea…" loadingColor={theme.colors.pink} />
          ) : contestState.kind === "error" ? (
            <StateView
              kind="error"
              message={contestState.message}
              onRetry={() => void refreshClip({ showLoading: true })}
              retryAccessibilityLabel="Încearcă din nou încărcarea înscrierii și a cifrelor TikTok."
            />
          ) : (
            <>
              <StepCard number={1} title="Postează clipul pe TikTok" done={entry !== null}>
                {!entry ? (
                  <>
                    <Button
                      accessibilityLabel={isSharing ? undefined : "Deschide foaia de partajare ca să postezi clipul pe TikTok."}
                      color="pink"
                      disabled={isSharing}
                      label={isSharing ? "Pregătesc clipul…" : "Postează pe TikTok"}
                      onPress={() => void shareClip(contestState.videoUrl)}
                      variant="toned"
                    />
                    <Text style={styles.bodyText}>
                      {campaign?.hashtag
                        ? "Alege TikTok în foaia de partajare și lipește hashtagul în descriere."
                        : "Alege TikTok în foaia de partajare."}
                    </Text>
                    {shareUnavailable ? (
                      <Text accessibilityRole="alert" style={styles.errorText}>
                        Nu pot deschide partajarea. Salvează clipul în Poze și postează-l din TikTok.
                      </Text>
                    ) : null}
                    {campaign?.hashtag ? (
                      <Button
                        accessibilityLabel={copied ? `Hashtagul ${campaign.hashtag} a fost copiat.` : `Copiază hashtagul ${campaign.hashtag} în clipboard.`}
                        color="pink"
                        label={copied ? "Copiat" : `Copiază ${campaign.hashtag}`}
                        onPress={() => void copyHashtag()}
                        variant="toned"
                      />
                    ) : null}
                  </>
                ) : null}
              </StepCard>

              <StepCard number={2} title="Conectează TikTok" done={entry !== null || contestState.tiktok !== null}>
                {!entry || !contestState.tiktok ? (
                  <>
                    <Text style={styles.bodyText}>Seed citește doar numele contului și cifrele postării înscrise (vizualizări, like-uri, comentarii, distribuiri).</Text>
                    <Text style={styles.bodyText}>La finalul evenimentului ștergem contul conectat și înscrierea.</Text>
                  </>
                ) : null}
                {contestState.tiktok ? (
                  <>
                    <Text style={styles.connectedText}>Cont conectat: {contestState.tiktok.display_name}</Text>
                    <Button
                      accessibilityLabel={isDisconnecting ? undefined : `Deconectează contul TikTok ${contestState.tiktok.display_name}.`}
                      color="neutral"
                      disabled={isDisconnecting || submitting !== null}
                      label={isDisconnecting ? "Deconectez…" : "Deconectează contul"}
                      onPress={() => {
                        if (contestState.tiktok) confirmDisconnect(contestState.tiktok.display_name);
                      }}
                      variant="toned"
                    />
                    {disconnectError ? <Text accessibilityRole="alert" style={styles.errorText}>{disconnectError}</Text> : null}
                  </>
                ) : (
                  <>
                    {connectionError ? <Text accessibilityRole="alert" style={styles.errorText}>{connectionError}</Text> : null}
                    <Button
                      accessibilityLabel={isConnecting ? "Deschid TikTok ca să conectezi contul tău." : "Conectează contul tău TikTok pentru a înscrie o postare la concurs."}
                      color="pink"
                      disabled={isConnecting}
                      label={isConnecting ? "Deschid TikTok…" : "Conectează TikTok"}
                      onPress={() => void connectTikTok()}
                      variant={entry ? "toned" : "filled"}
                    />
                  </>
                )}
              </StepCard>

              <StepCard number={3} title={entry ? "Postare înscrisă" : "Alege postarea"} done={entry !== null}>
                {entry ? null : !contestState.tiktok ? (
                  <Text style={styles.bodyText}>Conectează întâi contul TikTok.</Text>
                ) : (
                  <>
                    {videoList.kind === "loading" ? (
                      <StateView kind="loading" label="Caut postările tale…" loadingColor={theme.colors.pink} />
                    ) : videoList.kind === "error" ? (
                      <StateView
                        kind="error"
                        message={videoList.message}
                        onRetry={reloadVideos}
                        retryAccessibilityLabel="Încearcă din nou să încarci postările tale de pe TikTok."
                      />
                    ) : (
                      <>
                        {videoList.videos.length > 0 ? (
                          <>
                            {videoList.videos.map((video) => (
                              <VideoRow
                                key={video.id}
                                video={video}
                                selected={selectedId === video.id}
                                showFixtureTag={source === "fixtures" && typeof video.views === "number" && Number.isFinite(video.views)}
                                disabled={submitting !== null}
                                onPress={() => {
                                  setSelectedId(video.id);
                                  setSubmissionError(null);
                                }}
                              />
                            ))}
                            <EntryButton
                              disabled={selectedId === null || submitting !== null || isDisconnecting}
                              sending={submitting === "video_id"}
                              error={submissionError?.method === "video_id" ? submissionError.message : null}
                              variant={showFallback ? "toned" : "filled"}
                              onPress={() => {
                                if (selectedId !== null) void submitEntry({ video_id: selectedId });
                              }}
                            />
                            <Text style={styles.bodyText}>Postarea ta, cu numele contului, ajunge la organizatorul concursului.</Text>
                          </>
                        ) : (
                          <Text style={styles.bodyText}>Nu găsesc postări pe contul tău. Postează clipul pe TikTok, apoi actualizează lista.</Text>
                        )}
                        <Button
                          accessibilityLabel="Actualizează lista postărilor tale de pe TikTok."
                          disabled={submitting !== null}
                          label="Actualizează lista"
                          onPress={reloadVideos}
                        />
                        {!showFallback ? (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Lipește linkul postării de pe TikTok dacă nu apare în listă."
                            accessibilityState={{ disabled: submitting !== null }}
                            disabled={submitting !== null}
                            onPress={() => setShowFallback(true)}
                            style={styles.fallbackToggle}
                          >
                            <Text style={styles.fallbackToggleText}>Postarea nu apare? Lipește linkul</Text>
                          </Pressable>
                        ) : null}
                      </>
                    )}
                    {showFallback ? (
                      <View style={styles.fallbackForm}>
                        <TextInput
                          accessibilityLabel="Linkul postării tale de pe TikTok."
                          autoCapitalize="none"
                          autoCorrect={false}
                          autoComplete="off"
                          editable={submitting === null}
                          keyboardType="url"
                          onChangeText={(value) => {
                            setPostUrl(value);
                            if (submissionError?.method === "post_url") setSubmissionError(null);
                          }}
                          onSubmitEditing={submitFallback}
                          placeholder="Lipește linkul postării"
                          placeholderTextColor={theme.colors.muted}
                          returnKeyType="done"
                          style={styles.input}
                          value={postUrl}
                        />
                        <Text style={styles.bodyText}>Postarea trebuie să fie de pe contul conectat.</Text>
                        <EntryButton
                          disabled={!isHttpsUrl(postUrl) || submitting !== null || isDisconnecting}
                          sending={submitting === "post_url"}
                          error={submissionError?.method === "post_url" ? submissionError.message : null}
                          onPress={submitFallback}
                          variant="filled"
                        />
                      </View>
                    ) : null}
                  </>
                )}
              </StepCard>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function VideoRow({ video, selected, showFixtureTag, disabled, onPress }: {
  video: TikTokVideo;
  selected: boolean;
  showFixtureTag: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const title = video.title?.trim() || "Fără descriere";
  const meta = formatTikTokVideoMeta(video);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.videoRow, selected && styles.selectedVideo, pressed && styles.pressed]}
    >
      {video.cover_image_url ? (
        <Image accessible={false} contentFit="cover" source={{ uri: video.cover_image_url }} style={styles.videoCover} />
      ) : (
        <View style={styles.videoCover}>
          <Icon name="play.rectangle" color={theme.colors.violet} />
        </View>
      )}
      <View style={styles.videoText}>
        <Text numberOfLines={2} style={styles.videoTitle}>{title}</Text>
        {meta ? <Text style={styles.videoMeta}>{meta}</Text> : null}
        {video.suggested || showFixtureTag ? (
          <View style={styles.videoTags}>
            {video.suggested ? <Text style={styles.tag}>Probabil clipul tău</Text> : null}
            {showFixtureTag ? <Text style={styles.tag}>Date de probă</Text> : null}
          </View>
        ) : null}
      </View>
      <Icon name={selected ? "largecircle.fill.circle" : "circle"} color={selected ? theme.colors.pink : theme.colors.muted} />
    </Pressable>
  );
}

function EntryButton({ disabled, sending, error, onPress, variant }: {
  disabled: boolean;
  sending: boolean;
  error: string | null;
  onPress: () => void;
  variant: ButtonVariant;
}) {
  return (
    <>
      {error ? <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text> : null}
      <Button
        accessibilityLabel={sending ? "Înscriu postarea ta de pe TikTok." : "Înscrie postarea ta de pe TikTok la concurs."}
        color="pink"
        disabled={disabled}
        label={sending ? "Înscriu postarea…" : "Înscrie postarea"}
        onPress={onPress}
        variant={variant}
      />
    </>
  );
}

function EntryDetails({ entry }: { entry: CampaignEntry }) {
  return (
    <View style={styles.entryDetails}>
      <Text style={styles.codeLabel}>Codul tău de concurs</Text>
      <Text accessibilityLabel={`Codul tău de concurs: ${entry.code}`} style={styles.entryCode}>{entry.code}</Text>
      <Text style={styles.bodyText}>Arată codul ca să ridici premiul.</Text>
      <Text style={styles.entryStatus}>{statusLabel(entry.status)}</Text>
      <View style={styles.postPreview}>
        {entry.post.thumbnail_url ? (
          <Image contentFit="cover" source={{ uri: entry.post.thumbnail_url }} style={styles.thumbnail} />
        ) : null}
        <View style={styles.postText}>
          {entry.post.author ? <Text style={styles.postAuthor}>{entry.post.author}</Text> : null}
          {entry.post.title ? <Text numberOfLines={2} style={styles.postTitle}>{entry.post.title}</Text> : null}
        </View>
      </View>
    </View>
  );
}

function MetricsBlock({ entry, source, onRefresh }: {
  entry: CampaignEntry;
  source: DataSource | null;
  onRefresh: () => void;
}) {
  const { metrics } = entry;
  return (
    <View style={styles.metricsBlock}>
      {metrics ? (
        <>
          <View style={styles.metricsHeading}>
            <Text style={styles.metricsTitle}>Cifre din TikTok</Text>
            {source === "fixtures" ? <Text style={styles.tag}>Date de probă</Text> : null}
          </View>
          <View style={styles.metricsRow}>
            <MetricTile value={metrics.views} label="Vizualizări" featured />
            <MetricTile value={metrics.likes} label="Like-uri" />
          </View>
          <View style={styles.metricsRow}>
            <MetricTile value={metrics.comments} label="Comentarii" />
            <MetricTile value={metrics.shares} label="Distribuiri" />
          </View>
          <Text style={styles.readTime}>Citite din TikTok la {formatReadTime(new Date(metrics.measured_at))}</Text>
        </>
      ) : (
        <Text style={styles.bodyText}>Vizualizări: nemăsurate</Text>
      )}
      <Button
        accessibilityLabel="Actualizează cifrele postării înscrise de pe TikTok."
        label="Actualizează cifrele"
        onPress={onRefresh}
      />
    </View>
  );
}

function MetricTile({ value, label, featured = false }: { value: number; label: string; featured?: boolean }) {
  return (
    <View style={[styles.metricTile, featured && styles.featuredTile]}>
      <Text style={[styles.metricValue, featured && styles.featuredValue]}>{value.toLocaleString("ro-RO")}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { paddingHorizontal: 0, paddingVertical: 0 },
  keyboardAvoidingView: { flex: 1 },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.xl,
    gap: theme.spacing.md,
  },
  resultCard: {
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.pink,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
  },
  resultTitle: { color: theme.colors.text, fontFamily: theme.fonts.title, fontSize: 28, lineHeight: 34 },
  campaignHeader: {
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.pink,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
  },
  campaignEyebrow: { color: theme.colors.pink, fontFamily: theme.fonts.titleSemi, fontSize: 17, lineHeight: 22 },
  campaignReward: { color: theme.colors.text, fontFamily: theme.fonts.body, fontSize: 15, fontWeight: "700" },
  stepCard: {
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
  },
  stepHeading: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: theme.spacing.sm },
  stepMarker: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumber: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.pink,
  },
  stepNumberText: { color: theme.colors.pink, fontFamily: theme.fonts.titleSemi, fontSize: 16 },
  stepTitle: { flex: 1, color: theme.colors.text, fontFamily: theme.fonts.titleSemi, fontSize: 18, lineHeight: 24 },
  bodyText: { color: theme.colors.muted, fontFamily: theme.fonts.body, fontSize: 14, lineHeight: 20 },
  videoRow: {
    minHeight: 88,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    padding: theme.spacing.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
  },
  selectedVideo: { borderColor: theme.colors.pink, backgroundColor: theme.colors.raised },
  pressed: { opacity: 0.78 },
  videoCover: {
    width: 45,
    aspectRatio: 9 / 16,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.background,
  },
  videoText: { flex: 1, gap: theme.spacing.xs },
  videoTitle: { color: theme.colors.text, fontFamily: theme.fonts.body, fontSize: 15, fontWeight: "700" },
  videoMeta: { color: theme.colors.muted, fontFamily: theme.fonts.body, fontSize: 12, lineHeight: 17 },
  videoTags: { flexDirection: "row", flexWrap: "wrap", gap: theme.spacing.xs },
  fallbackToggle: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  fallbackToggleText: { color: theme.colors.pink, fontFamily: theme.fonts.body, fontSize: 14, textAlign: "center" },
  fallbackForm: { gap: theme.spacing.sm },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.raised,
    paddingHorizontal: theme.spacing.md,
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: 16,
  },
  errorText: { color: theme.colors.danger, fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 19 },
  entryDetails: { gap: theme.spacing.sm },
  codeLabel: { color: theme.colors.muted, fontFamily: theme.fonts.body, fontSize: 14 },
  entryCode: { color: theme.colors.pink, fontFamily: theme.fonts.title, fontSize: 34, lineHeight: 42 },
  entryStatus: { color: theme.colors.text, fontFamily: theme.fonts.body, fontSize: 14, fontWeight: "700" },
  postPreview: { flexDirection: "row", alignItems: "center", gap: theme.spacing.md, marginTop: theme.spacing.sm },
  thumbnail: { width: 72, height: 72, borderRadius: theme.radii.sm, backgroundColor: theme.colors.raised },
  postText: { flex: 1, gap: theme.spacing.xs },
  postAuthor: { color: theme.colors.text, fontFamily: theme.fonts.body, fontSize: 13, fontWeight: "700" },
  postTitle: { color: theme.colors.muted, fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 18 },
  connectedText: { color: theme.colors.lime, fontFamily: theme.fonts.body, fontSize: 15, fontWeight: "700" },
  metricsBlock: { gap: theme.spacing.sm, marginTop: theme.spacing.sm, paddingTop: theme.spacing.md, borderTopWidth: 1, borderTopColor: theme.colors.border },
  metricsHeading: { minHeight: 32, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: theme.spacing.sm },
  metricsTitle: { color: theme.colors.text, fontFamily: theme.fonts.titleSemi, fontSize: 16 },
  tag: {
    color: theme.colors.violet,
    fontFamily: theme.fonts.body,
    fontSize: 11,
    borderWidth: 1,
    borderColor: theme.colors.violet,
    borderRadius: theme.radii.pill,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
  },
  metricsRow: { flexDirection: "row", gap: theme.spacing.sm },
  metricTile: {
    flex: 1,
    justifyContent: "center",
    gap: theme.spacing.xs,
    padding: theme.spacing.sm,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.raised,
  },
  featuredTile: { borderWidth: 1, borderColor: theme.colors.violet },
  metricValue: { color: theme.colors.text, fontFamily: theme.fonts.title, fontSize: 22 },
  featuredValue: { fontSize: 30 },
  metricLabel: { color: theme.colors.muted, fontFamily: theme.fonts.body, fontSize: 13 },
  readTime: { color: theme.colors.muted, fontFamily: theme.fonts.body, fontSize: 12, lineHeight: 18 },
});
