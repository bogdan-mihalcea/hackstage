import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  AccessibilityInfo,
  AppState,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Image } from "expo-image";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import * as Clipboard from "expo-clipboard";
import * as WebBrowser from "expo-web-browser";

import { api } from "@/api";
import { clearAccess } from "@/api/access";
import { ApiRequestError } from "@/api/http";
import type { CampaignEntry, FanClipResponse } from "@/api/types";
import { getFanKey } from "@/api/fan-key";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/Screen";
import { StateView } from "@/components/StateView";
import { recallKit } from "@/fan/kit-session";
import { useRequireAccess } from "@/hooks/use-require-access";
import { formatCampaignEndDate, formatTikTokMetrics } from "@/lib/format";
import { haptics } from "@/lib/haptics";
import { getSource } from "@/api/source";
import { theme } from "@/theme";

type ContestState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; entry: CampaignEntry | null };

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
  try {
    return new URL(value.trim()).protocol === "https:";
  } catch {
    return false;
  }
}

function formatReadTime(value: string): string {
  return new Intl.DateTimeFormat("ro-RO", { hour: "2-digit", minute: "2-digit" }).format(new Date(value));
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
  children: ReactNode;
}) {
  return (
    <View style={styles.stepCard}>
      <View style={styles.stepHeading}>
        <View style={styles.stepNumber}>
          <Text style={styles.stepNumberText}>{number}</Text>
        </View>
        <Text style={styles.stepTitle}>{title}</Text>
        {done ? <Icon name="checkmark" size={20} color={theme.colors.lime} /> : null}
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
  const hasAccess = useRequireAccess();
  const [contestState, setContestState] = useState<ContestState>({ kind: "loading" });
  const [postUrl, setPostUrl] = useState("");
  const [postError, setPostError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [source, setSource] = useState<string | null>(null);
  const focused = useRef(false);
  const mounted = useRef(false);
  const loadInFlight = useRef(false);
  const submitInFlight = useRef(false);
  const connectInFlight = useRef(false);
  const accessRedirected = useRef(false);
  const currentEntry = useRef<CampaignEntry | null>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openedKit = token ? recallKit(token) : null;
  const campaign = openedKit?.kit.campaign ?? null;

  useEffect(() => {
    mounted.current = true;
    void getSource().then((value) => { if (mounted.current) setSource(value); });
    return () => {
      mounted.current = false;
      if (copiedTimer.current !== null) clearTimeout(copiedTimer.current);
    };
  }, []);

  const redirectForAccess = useCallback(() => {
    if (accessRedirected.current) return;
    accessRedirected.current = true;
    void clearAccess()
      .catch(() => undefined)
      .then(() => router.replace({ pathname: "/acces", params: { motiv: "respins" } }));
  }, [router]);

  const refreshEntry = useCallback(async (showLoading = false): Promise<CampaignEntry | null> => {
    if (loadInFlight.current || !mounted.current) return currentEntry.current;
    if (!Number.isSafeInteger(clipId) || clipId < 1) {
      setContestState({ kind: "error", message: "Nu pot deschide înscrierea. Încearcă din nou." });
      return null;
    }
    loadInFlight.current = true;
    if (showLoading && currentEntry.current === null) setContestState({ kind: "loading" });
    try {
      const fanKey = await getFanKey();
      const response: FanClipResponse = await api.fanClip(clipId, fanKey);
      if (!mounted.current) return null;
      if (response.status === "eroare") {
        setContestState({ kind: "error", message: response.message });
        return null;
      }
      if (response.status !== "gata") {
        setContestState({ kind: "error", message: "Clipul nu e încă gata. Încearcă din nou." });
        return null;
      }
      const entry = response.entry ?? null;
      const previous = currentEntry.current;
      currentEntry.current = entry;
      setContestState({ kind: "ready", entry });
      if (previous && entry) {
        if (previous.status !== entry.status) {
          AccessibilityInfo.announceForAccessibility(statusLabel(entry.status));
        } else if (previous.tiktok_connected !== entry.tiktok_connected) {
          AccessibilityInfo.announceForAccessibility("Cont TikTok conectat.");
        } else if (previous.metrics?.measured_at !== entry.metrics?.measured_at) {
          AccessibilityInfo.announceForAccessibility("Cifrele înscrierii au fost actualizate.");
        }
      }
      return entry;
    } catch (error: unknown) {
      if (!mounted.current) return null;
      if (isAccessError(error)) {
        redirectForAccess();
        return null;
      }
      setContestState({ kind: "error", message: displayError(error) });
      return null;
    } finally {
      loadInFlight.current = false;
    }
  }, [clipId, redirectForAccess]);

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      void refreshEntry(true);
      return () => { focused.current = false; };
    }, [refreshEntry]),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (focused.current && nextState === "active") void refreshEntry();
    });
    return () => subscription.remove();
  }, [refreshEntry]);

  const copyHashtag = useCallback(async () => {
    if (!campaign) return;
    await Clipboard.setStringAsync(campaign.hashtag);
    setCopied(true);
    AccessibilityInfo.announceForAccessibility(`${campaign.hashtag} a fost copiat.`);
    haptics.tap();
    if (copiedTimer.current !== null) clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(false), 2_000);
  }, [campaign]);

  const submitEntry = useCallback(async () => {
    if (submitInFlight.current || isSubmitting) return;
    const cleanUrl = postUrl.trim();
    if (!isHttpsUrl(cleanUrl)) {
      setPostError("Lipește linkul complet al postării.");
      return;
    }
    setPostError(null);
    submitInFlight.current = true;
    setIsSubmitting(true);
    try {
      const fanKey = await getFanKey();
      const entry = await api.submitEntry(clipId, fanKey, cleanUrl);
      if (!mounted.current) return;
      currentEntry.current = entry;
      setContestState({ kind: "ready", entry });
      setPostError(null);
      AccessibilityInfo.announceForAccessibility(statusLabel(entry.status));
      haptics.success();
    } catch (error: unknown) {
      if (!mounted.current) return;
      if (isAccessError(error)) redirectForAccess();
      else setPostError(displayError(error));
    } finally {
      submitInFlight.current = false;
      if (mounted.current) setIsSubmitting(false);
    }
  }, [clipId, isSubmitting, postUrl, redirectForAccess]);

  const connectTikTok = useCallback(async () => {
    if (connectInFlight.current || isConnecting || !currentEntry.current) return;
    connectInFlight.current = true;
    setIsConnecting(true);
    setPostError(null);
    try {
      const fanKey = await getFanKey();
      const response = await api.tiktokConnect(clipId, fanKey);
      if (response.url) {
        try {
          await WebBrowser.openAuthSessionAsync(response.url, "seed://tiktok-conectat");
        } catch (error: unknown) {
          setPostError(displayError(error));
        }
      }
      await refreshEntry();
    } catch (error: unknown) {
      if (isAccessError(error)) redirectForAccess();
      else setPostError(displayError(error));
      await refreshEntry();
    } finally {
      connectInFlight.current = false;
      if (mounted.current) setIsConnecting(false);
    }
  }, [clipId, isConnecting, redirectForAccess, refreshEntry]);

  if (!hasAccess) {
    return (
      <Screen contentStyle={styles.screen} headerInset>
        <StateView kind="loading" label="Verific accesul…" loadingColor={theme.colors.pink} />
      </Screen>
    );
  }

  return (
    <Screen contentStyle={styles.screen}>
      <KeyboardAvoidingView style={styles.keyboardAvoidingView} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={styles.scrollContent}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {campaign ? (
            <View style={styles.campaignHeader}>
              <Text style={styles.campaignEyebrow}>{campaign.partner_name} · {campaign.title}</Text>
              <Text style={styles.campaignReward}>Premiu: {campaign.reward}</Text>
              <Text style={styles.bodyText}>{campaign.rules}</Text>
              <Text style={styles.bodyText}>Până pe {formatCampaignEndDate(campaign.ends_at)}</Text>
            </View>
          ) : null}

          {contestState.kind === "loading" ? (
            <StateView kind="loading" label="Încarc înscrierea…" loadingColor={theme.colors.pink} />
          ) : contestState.kind === "error" ? (
            <StateView
              kind="error"
              message={contestState.message}
              onRetry={() => void refreshEntry(true)}
              retryAccessibilityLabel="Încearcă din nou încărcarea înscrierii și a cifrelor TikTok."
            />
          ) : (
            <>
              <StepCard number={1} title="Postează clipul pe TikTok" done={contestState.entry !== null}>
                <Text style={styles.bodyText}>
                  Salvează clipul în Poze, apoi postează-l pe TikTok cu {campaign?.hashtag ?? "hashtagul concursului"}.
                </Text>
                {campaign ? (
                  <Button
                    accessibilityLabel={copied ? `Hashtagul ${campaign.hashtag} a fost copiat.` : `Copiază hashtagul ${campaign.hashtag} în clipboard.`}
                    color="pink"
                    label={copied ? "Copiat" : `Copiază ${campaign.hashtag}`}
                    onPress={() => void copyHashtag()}
                    variant="toned"
                  />
                ) : null}
              </StepCard>

              <StepCard number={2} title="Înscrie postarea" done={contestState.entry !== null}>
                {contestState.entry ? (
                  <EntryDetails entry={contestState.entry} />
                ) : (
                  <>
                    <TextInput
                      accessibilityLabel="Linkul postării tale de pe TikTok."
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="off"
                      keyboardType="url"
                      onBlur={() => {
                        if (postUrl.trim() && !isHttpsUrl(postUrl)) setPostError("Lipește linkul complet al postării.");
                      }}
                      onChangeText={(value) => {
                        setPostUrl(value);
                        if (postError) setPostError(null);
                      }}
                      onSubmitEditing={() => void submitEntry()}
                      placeholder="Lipește linkul postării"
                      placeholderTextColor={theme.colors.muted}
                      returnKeyType="done"
                      style={styles.input}
                      value={postUrl}
                    />
                    <Text style={styles.bodyText}>Linkul postării tale, cu numele contului, ajunge la organizatorul concursului.</Text>
                    {postError ? <Text accessibilityRole="alert" style={styles.errorText}>{postError}</Text> : null}
                    <Button
                      accessibilityLabel={isSubmitting ? "Înscriu postarea ta de pe TikTok." : "Înscrie postarea ta de pe TikTok la concurs."}
                      color="pink"
                      disabled={!isHttpsUrl(postUrl) || isSubmitting}
                      label={isSubmitting ? "Înscriu postarea…" : "Înscrie postarea"}
                      onPress={() => void submitEntry()}
                      variant="filled"
                    />
                  </>
                )}
              </StepCard>

              <StepCard number={3} title="Conectează TikTok" done={contestState.entry?.tiktok_connected ?? false}>
                <Text style={styles.bodyText}>Seed citește doar numele contului și cifrele postării înscrise (vizualizări, like-uri, comentarii, distribuiri).</Text>
                <Text style={styles.bodyText}>La finalul evenimentului ștergem contul conectat și înscrierea.</Text>
                {contestState.entry?.tiktok_connected ? (
                  <Text style={styles.connectedText}>Cont TikTok conectat</Text>
                ) : (
                  <Button
                    accessibilityLabel={isConnecting ? "Conectez contul tău TikTok." : "Conectează contul tău TikTok pentru a citi cifrele postării înscrise."}
                    color="pink"
                    disabled={!contestState.entry || isConnecting}
                    label={isConnecting ? "Conectez TikTok…" : "Conectează TikTok"}
                    onPress={() => void connectTikTok()}
                    variant="filled"
                  />
                )}
                {postError && contestState.entry ? <Text accessibilityRole="alert" style={styles.errorText}>{postError}</Text> : null}
                {contestState.entry ? <MetricsBlock entry={contestState.entry} source={source} onRefresh={() => void refreshEntry()} /> : null}
              </StepCard>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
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
  source: string | null;
  onRefresh: () => void;
}) {
  return (
    <View style={styles.metricsBlock}>
      {entry.metrics ? (
        <>
          <View style={styles.metricsHeading}>
            <Text style={styles.metricsTitle}>Cifre din TikTok</Text>
            {source === "fixtures" ? <Text style={styles.fixtureTag}>Date de probă</Text> : null}
          </View>
          {formatTikTokMetrics(entry.metrics).map((metric) => <Text key={metric} style={styles.metricValue}>{metric}</Text>)}
          <Text style={styles.readTime}>Citite din TikTok la {formatReadTime(entry.metrics.measured_at)}</Text>
        </>
      ) : (
        <Text style={styles.bodyText}>Vizualizări: nemăsurate</Text>
      )}
      <Button
        accessibilityLabel="Actualizează cifrele postării înscrise de pe TikTok."
        color="neutral"
        label="Actualizează cifrele"
        onPress={onRefresh}
        variant="toned"
      />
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
    paddingBottom: theme.spacing.xxl,
    gap: theme.spacing.md,
  },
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
  stepNumber: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.colors.pink,
  },
  stepNumberText: { color: theme.colors.pink, fontFamily: theme.fonts.titleSemi, fontSize: 16 },
  stepTitle: { flex: 1, color: theme.colors.text, fontFamily: theme.fonts.titleSemi, fontSize: 18, lineHeight: 24 },
  bodyText: { color: theme.colors.muted, fontFamily: theme.fonts.body, fontSize: 14, lineHeight: 20 },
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
  entryStatus: { color: theme.colors.pink, fontFamily: theme.fonts.body, fontSize: 14, fontWeight: "700" },
  postPreview: { flexDirection: "row", alignItems: "center", gap: theme.spacing.md, marginTop: theme.spacing.sm },
  thumbnail: { width: 72, height: 72, borderRadius: theme.radii.sm, backgroundColor: theme.colors.raised },
  postText: { flex: 1, gap: theme.spacing.xs },
  postAuthor: { color: theme.colors.text, fontFamily: theme.fonts.body, fontSize: 13, fontWeight: "700" },
  postTitle: { color: theme.colors.muted, fontFamily: theme.fonts.body, fontSize: 13, lineHeight: 18 },
  connectedText: { minHeight: 44, color: theme.colors.lime, fontFamily: theme.fonts.body, fontSize: 15, fontWeight: "700", textAlignVertical: "center" },
  metricsBlock: { gap: theme.spacing.sm, marginTop: theme.spacing.sm, paddingTop: theme.spacing.md, borderTopWidth: 1, borderTopColor: theme.colors.border },
  metricsHeading: { minHeight: 32, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: theme.spacing.sm },
  metricsTitle: { color: theme.colors.text, fontFamily: theme.fonts.titleSemi, fontSize: 16 },
  fixtureTag: { color: theme.colors.muted, fontFamily: theme.fonts.body, fontSize: 11, borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radii.pill, paddingHorizontal: theme.spacing.sm, paddingVertical: theme.spacing.xs },
  metricValue: { color: theme.colors.text, fontFamily: theme.fonts.body, fontSize: 15, lineHeight: 21 },
  readTime: { color: theme.colors.muted, fontFamily: theme.fonts.body, fontSize: 12, lineHeight: 18 },
});
