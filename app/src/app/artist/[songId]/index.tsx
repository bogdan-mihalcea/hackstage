import { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { Image } from "expo-image";
import * as Crypto from "expo-crypto";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/api";
import { clearAccess } from "@/api/access";
import { ApiRequestError, mediaHeaders } from "@/api/http";
import type { Variant, Version } from "@/api/types";
import { aiLabelForMode } from "@/lib/ai-mode";
import { Button } from "@/components/Button";
import { Icon, type IconName } from "@/components/Icon";
import { Screen } from "@/components/Screen";
import { StateView } from "@/components/StateView";
import { useLot } from "@/hooks/use-lot";
import { useRequireAccess } from "@/hooks/use-require-access";
import {
  formatApprovalCount,
  formatClipCount,
  formatCorrectionCount,
  formatInterval,
  formatIntervalForVoice,
  formatLabel,
  formatSeconds,
  formatTimeForVoice,
  kindLabel,
} from "@/lib/format";
import { haptics } from "@/lib/haptics";
import { theme } from "@/theme";

const FORMAT_ORDER = ["pov", "mesaj", "tranzitie"] as const;
const CARD_GAP = theme.spacing.sm;

function displayError(error: unknown): string {
  return error instanceof Error ? error.message : "Serverul a răspuns cu o eroare.";
}

function currentVersion(variant: Variant): Version | null {
  if (variant.approved_version_id !== null) {
    const approved = variant.versions.find((version) => version.id === variant.approved_version_id);
    if (approved) return approved;
  }
  return variant.versions.reduce<Version | null>(
    (latest, version) => (latest === null || version.number > latest.number ? version : latest),
    null,
  );
}

const fragmentNumberSymbols: Record<number, IconName> = {
  1: "1.circle.fill",
  2: "2.circle.fill",
  3: "3.circle.fill",
  4: "4.circle.fill",
  5: "5.circle.fill",
  6: "6.circle.fill",
  7: "7.circle.fill",
  8: "8.circle.fill",
  9: "9.circle.fill",
  10: "10.circle.fill",
  11: "11.circle.fill",
  12: "12.circle.fill",
  13: "13.circle.fill",
  14: "14.circle.fill",
  15: "15.circle.fill",
  16: "16.circle.fill",
  17: "17.circle.fill",
  18: "18.circle.fill",
  19: "19.circle.fill",
  20: "20.circle.fill",
};

function fragmentNumberSymbol(position: number): IconName | null {
  return fragmentNumberSymbols[position] ?? null;
}

function lotDuration(startedAt: string, readyAt: string): string | null {
  const start = Date.parse(startedAt);
  const end = Date.parse(readyAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return formatSeconds(Math.round((end - start) / 1_000));
}

function correctionSummary(variants: Variant[]): string | null {
  const corrected = variants.find(
    (variant) => variant.status === "aprobat" && variant.correction_seconds !== null,
  );
  if (!corrected || corrected.correction_seconds === null) return null;
  return `Corectat și aprobat în ${formatSeconds(corrected.correction_seconds)} · ${formatCorrectionCount(corrected.corrections_count)}`;
}

function lotDurationForVoice(startedAt: string, readyAt: string): string | null {
  const start = Date.parse(startedAt);
  const end = Date.parse(readyAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return formatTimeForVoice(Math.round((end - start) / 1_000));
}

function correctionSummaryForVoice(variants: Variant[]): string | null {
  const corrected = variants.find(
    (variant) => variant.status === "aprobat" && variant.correction_seconds !== null,
  );
  if (!corrected || corrected.correction_seconds === null) return null;
  return `Ai aprobat clipul după ${formatCorrectionCount(corrected.corrections_count)}, în ${formatTimeForVoice(corrected.correction_seconds)}.`;
}

function countersForVoice(rendered: number, total: number, approved: number): string {
  return `${rendered} din ${formatClipCount(total)} ${rendered === 1 ? "este gata" : "sunt gata"}. ${formatApprovalCount(approved)}.`;
}

function isAccessError(error: unknown): boolean {
  return error instanceof ApiRequestError && error.kind === "access";
}

function Poster({ url, reduceMotion }: { url: string | null; reduceMotion: boolean | null }) {
  const [source, setSource] = useState<{ uri: string; headers: Record<string, string> } | null>(null);

  useEffect(() => {
    let active = true;
    setSource(null);
    if (!url) return () => { active = false; };

    void mediaHeaders(url)
      .then((headers) => {
        if (active) setSource({ uri: url, headers });
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, [url]);

  return source ? (
    <Image
      accessibilityIgnoresInvertColors
      contentFit="cover"
      onError={() => setSource(null)}
      source={source}
      style={styles.posterImage}
      transition={reduceMotion ? 0 : 120}
    />
  ) : (
    <View style={styles.posterPlaceholder} />
  );
}

function RenderSkeleton({ status, reduceMotion, width }: {
  status: "in_coada" | "randare";
  reduceMotion: boolean | null;
  width: number;
}) {
  const shimmer = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    shimmer.stopAnimation();
    shimmer.setValue(0);
    if (status !== "randare" || reduceMotion !== false) return;
    const animation = Animated.loop(
      Animated.timing(shimmer, { toValue: 1, duration: 1_200, useNativeDriver: true }),
    );
    animation.start();
    return () => animation.stop();
  }, [reduceMotion, shimmer, status]);

  const translateX = shimmer.interpolate({ inputRange: [0, 1], outputRange: [-width, width] });

  return (
    <View style={styles.skeletonArea}>
      <View style={styles.skeletonBlock} />
      <View style={styles.skeletonLine} />
      {status === "randare" && reduceMotion === false ? (
        <Animated.View style={[styles.shimmerBand, { transform: [{ translateX }] }]} />
      ) : null}
      <Text style={styles.stateText}>{status === "in_coada" ? "În așteptare" : "Se montează"}</Text>
    </View>
  );
}

function SkeletonLayout({ cardWidth }: { cardWidth: number }) {
  return (
    <View style={styles.loadingLayout} accessibilityLabel="Încarc lotul…" accessibilityRole="progressbar">
      <View style={styles.skeletonHeader}>
        <View style={[styles.skeletonLine, styles.titleLine]} />
        <View style={[styles.skeletonLine, styles.artistLine]} />
        <View style={[styles.skeletonLine, styles.statusLine]} />
      </View>
      <View style={styles.skeletonSection}>
        <View style={[styles.skeletonLine, styles.sectionLine]} />
        <View style={[styles.skeletonLine, styles.reasonLine]} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.horizontalRow}>
          <View style={styles.cardRow}>
            {[0, 1, 2].map((item) => (
              <View key={item} style={[styles.card, styles.loadingCard, { width: cardWidth }]}>
                <View style={styles.loadingPoster} />
                <View style={styles.loadingCardLabel} />
              </View>
            ))}
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

function ExportBadge() {
  return (
    <View accessibilityLabel="Clipul a trecut toate cele 13 verificări tehnice ale Seed." style={styles.exportBadge}>
      <Icon name="checkmark" size={14} color={theme.colors.artist} />
      <Text style={styles.exportText}>Export 13/13</Text>
    </View>
  );
}

function VariantCard({
  variant,
  position,
  start,
  end,
  width,
  reduceMotion,
  onOpen,
}: {
  variant: Variant;
  position: number;
  start: number;
  end: number;
  width: number;
  reduceMotion: boolean | null;
  onOpen: () => void;
}) {
  const version = currentVersion(variant);
  const status = version?.render_status;
  const approved = variant.status === "aprobat";
  const statusText = approved
    ? "aprobat"
    : status === "in_coada"
      ? "în așteptare"
      : status === "randare"
        ? "se montează"
        : status === "gata"
          ? "gata"
        : status === "eroare"
          ? version?.message ?? "Montajul a eșuat."
          : "încă se pregătește";
  const formatName = formatLabel(variant.format);
  const voiceLabel = approved
    ? `Vezi versiunile și kitul pentru „${formatName}”, fragmentul ${position}.`
    : status === "eroare"
      ? `Deschide clipul „${formatName}” ca să ceri o corectură. ${statusText}`
      : `Deschide clipul „${formatName}”, fragmentul ${position}, versiunea ${version?.number ?? 1}, ${formatIntervalForVoice(start, end)}. ${statusText}.`;

  return (
    <Pressable
      accessibilityHint="Deschide playerul, versiunea și corectura clipului."
      accessibilityLabel={voiceLabel}
      accessibilityRole="button"
      accessibilityState={{ selected: approved }}
      key={variant.id}
      onPressIn={() => haptics.selection()}
      onPress={onOpen}
      style={({ pressed }) => [
        styles.card,
        { width },
        approved && styles.approvedCard,
        pressed && (reduceMotion === false ? styles.cardPressed : styles.cardPressedReduced),
      ]}
    >
      <View style={styles.posterFrame}>
        {status === "in_coada" || status === "randare" ? (
          <RenderSkeleton reduceMotion={reduceMotion} status={status} width={width} />
        ) : status === "eroare" && version ? (
          <View style={styles.errorPoster}>
            <Icon name="exclamationmark.triangle" size={24} color={theme.colors.danger} />
            <Text style={styles.cardError} numberOfLines={5}>{version.message}</Text>
          </View>
        ) : (
          <>
            <Poster reduceMotion={reduceMotion} url={version?.poster_url ?? null} />
            {version?.render_status === "gata" ? (
              <View style={styles.playButton}><Icon name="play.fill" size={19} color={theme.colors.text} /></View>
            ) : null}
          </>
        )}

        <View style={styles.versionBadge}>
          <Text style={styles.versionText}>v{version?.number ?? 1}</Text>
        </View>
        {approved ? (
          <View style={styles.approvedBadge}>
            <Icon name="checkmark" size={14} color={theme.colors.onAccent} />
            <Text style={styles.approvedText}>Aprobat</Text>
          </View>
        ) : null}
        <View style={styles.cardCaption}>
          <Text numberOfLines={2} style={styles.cardFormat}>{formatName}</Text>
          <Text style={[styles.cardState, status === "eroare" && styles.cardStateError]}>
            {approved ? "Vezi versiunile" : status === "in_coada" ? "În așteptare" : status === "randare" ? "Se montează" : status === "gata" ? "Gata" : "Eroare"}
          </Text>
        </View>
        {version?.checks?.passed === 13 && version.checks.total === 13 ? (
          <View style={styles.exportOverlay}><ExportBadge /></View>
        ) : null}
      </View>
    </Pressable>
  );
}

export default function ArtistSongLotScreen() {
  const { songId: songIdParam } = useLocalSearchParams<{ songId: string }>();
  const songId = Number(songIdParam);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = Math.round(windowWidth * 0.62);
  const hasAccess = useRequireAccess();
  const { lot, error, isLoading, refetch } = useLot(songId);
  const [isGenerating, setIsGenerating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reduceMotion, setReduceMotion] = useState<boolean | null>(null);
  const accessRedirected = useRef(false);
  const previousCounters = useRef<string | null>(null);

  const redirectForAccess = useCallback(() => {
    if (accessRedirected.current) return;
    accessRedirected.current = true;
    void clearAccess()
      .catch(() => undefined)
      .then(() => router.replace({ pathname: "/acces", params: { motiv: "respins" } }));
  }, [router]);

  useEffect(() => {
    if (error && isAccessError(error)) redirectForAccess();
  }, [error, redirectForAccess]);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => setReduceMotion(false));
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => subscription.remove();
  }, []);

  const variants = lot?.variants ?? [];
  const renderedCount = variants.filter((variant) => currentVersion(variant)?.render_status === "gata").length;
  const approvedCount = variants.filter((variant) => variant.status === "aprobat").length;
  const counters = lot ? `${renderedCount}/${variants.length} gata · ${formatApprovalCount(approvedCount)}` : null;
  const duration = lot?.batch.ready_at ? lotDuration(lot.batch.started_at, lot.batch.ready_at) : null;
  const durationVoice = lot?.batch.ready_at ? lotDurationForVoice(lot.batch.started_at, lot.batch.ready_at) : null;
  const hasRenderErrors = variants.some((variant) => currentVersion(variant)?.render_status === "eroare");

  useEffect(() => {
    if (counters === null) return;
    if (previousCounters.current !== null && previousCounters.current !== counters) {
      AccessibilityInfo.announceForAccessibility(counters);
    }
    previousCounters.current = counters;
  }, [counters]);

  const handleActionError = (actionErrorValue: unknown) => {
    if (isAccessError(actionErrorValue)) {
      redirectForAccess();
      return;
    }
    setActionError(displayError(actionErrorValue));
  };

  const generateAgain = async () => {
    if (isGenerating) return;
    setActionError(null);
    setIsGenerating(true);
    try {
      await api.generate(songId, Crypto.randomUUID());
      await refetch();
    } catch (generateError: unknown) {
      handleActionError(generateError);
    } finally {
      setIsGenerating(false);
    }
  };

  const openClip = (variant: Variant, position: number, start: number, end: number) => {
    router.push({
      pathname: "/artist/[songId]/clip/[variantId]",
      params: {
        songId: String(songId),
        variantId: String(variant.id),
        position: String(position),
        start: String(start),
        end: String(end),
        format: variant.format,
      },
    });
  };

  const headlineStatus = lot?.batch.ready_at === null
    ? "Se montează clipurile…"
    : lot
      ? hasRenderErrors
        ? `Lot de ${formatClipCount(variants.length)}${duration ? ` · ${duration}` : ""}`
        : duration
          ? `${formatClipCount(variants.length)} în ${duration}`
          : `Lot de ${formatClipCount(variants.length)}`
      : "";
  const correctedSummary = lot ? correctionSummary(variants) : null;
  const correctedSummaryVoice = lot ? correctionSummaryForVoice(variants) : null;
  const headlineVoice = lot?.batch.ready_at === null
    ? "Se montează clipurile…"
    : lot && !hasRenderErrors && durationVoice
      ? `Am montat ${formatClipCount(variants.length)} în ${durationVoice}.`
      : headlineStatus;

  return (
    <Screen contentStyle={styles.screen} edges={["right", "left"]}>
      {!hasAccess ? (
        <StateView kind="loading" label="Verific codul de acces…" />
      ) : isLoading && !lot ? (
        <ScrollView
          contentContainerStyle={{ paddingBottom: insets.bottom + theme.spacing.xl }}
          contentInsetAdjustmentBehavior="automatic"
          showsVerticalScrollIndicator={false}
        >
          <SkeletonLayout cardWidth={cardWidth} />
        </ScrollView>
      ) : error && !lot ? (
        <View style={styles.initialError}>
          <StateView kind="error" message={displayError(error)} />
          <Pressable
            accessibilityLabel="Încearcă din nou încărcarea clipurilor."
            accessibilityRole="button"
            onPress={() => void refetch()}
            style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
          >
            <Text style={styles.retryText}>Încearcă din nou</Text>
          </Pressable>
        </View>
      ) : lot ? (
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + theme.spacing.xl }]}
          contentInsetAdjustmentBehavior="automatic"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Text style={styles.songTitle}>{lot.song.title}</Text>
            <Text style={styles.artist}>{lot.song.artist}</Text>
            <Text accessibilityLabel={headlineVoice} style={styles.lotStatus}>{headlineStatus}</Text>
            {correctedSummary ? <Text accessibilityLabel={correctedSummaryVoice ?? correctedSummary} style={styles.correctionSummary}>{correctedSummary}</Text> : null}
          </View>

          {lot.fragments.length === 0 || variants.length === 0 ? (
            <StateView
              kind="empty"
              message={lot.song.status === "versuri"
                ? "Verifică versurile în studioul web ca să poți vedea clipurile aici."
                : "Clipurile nu sunt încă disponibile. Revino la piesă mai târziu."}
            />
          ) : (
            <>
              <View style={styles.batchBlock}>
                <View style={styles.batchTopRow}>
                  <Text style={styles.sectionTitle}>Fragmente alese</Text>
                  <View accessibilityLabel={lot.batch.ai_mode === "simulat"
                    ? "Fragmente alese după reguli, cu AI simulat."
                    : `Fragmente alese de ${aiLabelForMode(lot.batch.ai_mode)}.`} style={styles.aiBadge}>
                    <Text style={styles.aiBadgeText}>{aiLabelForMode(lot.batch.ai_mode)}</Text>
                  </View>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestionChips}>
                  {[...lot.fragments].sort((a, b) => a.position - b.position).map((fragment) => (
                    <View
                      accessible
                      accessibilityLabel={`Fragmentul ${fragment.position}, ${kindLabel(fragment.kind)}, ${formatIntervalForVoice(fragment.start, fragment.end)}.`}
                      accessibilityRole="text"
                      key={fragment.id}
                      style={styles.suggestionChip}
                    >
                      {fragmentNumberSymbol(fragment.position) ? (
                        <Icon name={fragmentNumberSymbol(fragment.position)!} size={19} color={theme.colors.ai} />
                      ) : <Text style={styles.suggestionNumber}>{fragment.position}</Text>}
                      <Text style={styles.suggestionText}>{kindLabel(fragment.kind)} {formatInterval(fragment.start, fragment.end)}</Text>
                    </View>
                  ))}
                </ScrollView>
                <View style={styles.batchActions}>
                  <Text
                    accessibilityLabel={countersForVoice(renderedCount, variants.length, approvedCount)}
                    accessibilityLiveRegion="polite"
                    style={styles.counter}
                  >{counters}</Text>
                  <Pressable
                    accessibilityLabel="Generează un alt lot de clipuri pentru această piesă."
                    accessibilityRole="button"
                    accessibilityState={{ busy: isGenerating, disabled: isGenerating }}
                    disabled={isGenerating}
                    onPress={() => void generateAgain()}
                    style={({ pressed }) => [styles.regenerateButton, pressed && styles.pressed, isGenerating && styles.disabled]}
                  >
                    <Icon name="arrow.clockwise" size={17} color={theme.colors.muted} />
                    <Text style={styles.regenerateText}>{isGenerating ? "Pregătesc alt lot…" : "Generează alt lot"}</Text>
                  </Pressable>
                </View>
                {actionError ? <Text accessibilityRole="alert" style={styles.errorText}>{actionError}</Text> : null}
                {error && lot ? <Text style={styles.connectionNote}>Nu pot actualiza lotul. Verifică internetul.</Text> : null}
              </View>

              {[...lot.fragments].sort((a, b) => a.position - b.position).map((fragment) => {
                const fragmentVariants = variants
                  .filter((variant) => variant.fragment_id === fragment.id)
                  .sort((a, b) => FORMAT_ORDER.indexOf(a.format) - FORMAT_ORDER.indexOf(b.format));

                return (
                  <View key={fragment.id} style={styles.fragmentSection}>
                    <View style={styles.fragmentHeading}>
                      <View style={styles.fragmentNumber}>
                        <Text style={styles.fragmentNumberText}>{fragment.position}</Text>
                      </View>
                      <View style={styles.fragmentCopy}>
                        <Text style={styles.fragmentTitle}>Fragmentul {fragment.position}</Text>
                        <Text accessibilityLabel={`Fragmentul ${fragment.position}, ${kindLabel(fragment.kind)}, ${formatIntervalForVoice(fragment.start, fragment.end)}.`} style={styles.fragmentMeta}>
                          {kindLabel(fragment.kind)} · {formatInterval(fragment.start, fragment.end)}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.reason}>{fragment.reason}</Text>

                    <ScrollView
                      decelerationRate="fast"
                      horizontal
                      snapToAlignment="start"
                      snapToInterval={cardWidth + CARD_GAP}
                      showsHorizontalScrollIndicator={false}
                      style={styles.horizontalRow}
                    >
                      <View style={styles.cardRow}>
                        {fragmentVariants.map((variant) => (
                          <VariantCard
                            end={fragment.end}
                            key={variant.id}
                            onOpen={() => openClip(variant, fragment.position, fragment.start, fragment.end)}
                            position={fragment.position}
                            reduceMotion={reduceMotion}
                            start={fragment.start}
                            variant={variant}
                            width={cardWidth}
                          />
                        ))}
                      </View>
                    </ScrollView>
                  </View>
                );
              })}
            </>
          )}
        </ScrollView>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  scrollContent: {
    gap: theme.spacing.lg,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.xl,
  },
  header: {
    gap: theme.spacing.xs,
  },
  songTitle: {
    ...theme.type.title,
    color: theme.colors.text,
  },
  artist: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 16,
  },
  lotStatus: {
    color: theme.colors.artist,
    fontFamily: theme.fonts.emphasis,
    fontSize: 15,
    marginTop: theme.spacing.xs,
  },
  correctionSummary: {
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  batchBlock: {
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.studioBorder,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
  },
  batchTopRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
  },
  sectionTitle: {
    ...theme.type.heading,
    color: theme.colors.text,
  },
  aiBadge: {
    minHeight: 32,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.raised,
    borderWidth: 1,
    borderColor: theme.colors.ai,
  },
  aiBadgeText: {
    ...theme.type.overline,
    color: theme.colors.ai,
  },
  suggestionChips: {
    gap: theme.spacing.sm,
  },
  suggestionChip: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  suggestionNumber: {
    color: theme.colors.ai,
    fontFamily: theme.fonts.emphasis,
    fontSize: 16,
  },
  suggestionText: {
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: 13,
  },
  batchActions: {
    minHeight: 44,
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
  },
  counter: {
    color: theme.colors.text,
    fontFamily: theme.fonts.emphasis,
    fontSize: 15,
  },
  regenerateButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.sm,
  },
  regenerateText: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 14,
  },
  fragmentSection: {
    gap: theme.spacing.sm,
    paddingTop: theme.spacing.xs,
  },
  fragmentHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  fragmentNumber: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.aiSolid,
  },
  fragmentNumberText: {
    color: theme.colors.onAccent,
    fontFamily: theme.fonts.title,
    fontSize: 19,
  },
  fragmentCopy: {
    flex: 1,
    gap: 2,
  },
  fragmentTitle: {
    ...theme.type.heading,
    color: theme.colors.text,
  },
  fragmentMeta: {
    color: theme.colors.ai,
    fontFamily: theme.fonts.emphasis,
    fontSize: 14,
  },
  reason: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    lineHeight: 20,
  },
  horizontalRow: {
    marginHorizontal: -theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
  },
  cardRow: {
    flexDirection: "row",
    gap: CARD_GAP,
    paddingVertical: theme.spacing.xs,
    paddingRight: theme.spacing.md,
  },
  card: {
    aspectRatio: 9 / 16,
    overflow: "hidden",
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.raised,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  approvedCard: {
    borderColor: theme.colors.artist,
    borderWidth: 2,
  },
  cardPressed: {
    opacity: 0.88,
    transform: [{ scale: 0.985 }],
  },
  cardPressedReduced: {
    opacity: 0.82,
  },
  posterFrame: {
    flex: 1,
    backgroundColor: theme.colors.raised,
  },
  posterImage: {
    width: "100%",
    height: "100%",
  },
  posterPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.surface,
  },
  playButton: {
    position: "absolute",
    top: "45%",
    left: "42%",
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.background,
    opacity: 0.9,
  },
  versionBadge: {
    position: "absolute",
    top: theme.spacing.sm,
    left: theme.spacing.sm,
    minWidth: 40,
    minHeight: 32,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.background,
  },
  versionText: {
    ...theme.type.label,
    color: theme.colors.text,
  },
  approvedBadge: {
    position: "absolute",
    top: theme.spacing.sm,
    right: theme.spacing.sm,
    minHeight: 32,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.artist,
  },
  approvedText: {
    ...theme.type.overline,
    color: theme.colors.onAccent,
  },
  cardCaption: {
    position: "absolute",
    right: 0,
    bottom: 0,
    left: 0,
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.md,
    backgroundColor: theme.colors.background,
    opacity: 0.94,
  },
  cardFormat: {
    color: theme.colors.text,
    fontFamily: theme.fonts.titleSemi,
    fontSize: 18,
    lineHeight: 22,
  },
  cardState: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.emphasis,
    fontSize: 13,
  },
  cardStateError: {
    color: theme.colors.danger,
  },
  errorPoster: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
  },
  cardError: {
    color: theme.colors.danger,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  skeletonArea: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.md,
    overflow: "hidden",
    backgroundColor: theme.colors.surface,
  },
  skeletonBlock: {
    width: "62%",
    height: "42%",
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.raised,
  },
  skeletonLine: {
    height: 12,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.raised,
  },
  stateText: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.emphasis,
    fontSize: 14,
  },
  shimmerBand: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    width: "70%",
    backgroundColor: theme.colors.ai,
    opacity: 0.12,
  },
  exportOverlay: {
    position: "absolute",
    top: 52,
    left: theme.spacing.sm,
  },
  exportBadge: {
    minHeight: 30,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.artist,
  },
  exportText: {
    ...theme.type.label,
    color: theme.colors.artist,
  },
  loadingLayout: {
    gap: theme.spacing.xl,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.xl,
  },
  skeletonHeader: {
    gap: theme.spacing.sm,
  },
  titleLine: {
    width: "74%",
    height: 34,
  },
  artistLine: {
    width: "42%",
  },
  statusLine: {
    width: "58%",
    height: 16,
  },
  skeletonSection: {
    gap: theme.spacing.md,
  },
  sectionLine: {
    width: "44%",
    height: 22,
  },
  reasonLine: {
    width: "81%",
  },
  loadingCard: {
    borderColor: theme.colors.border,
  },
  loadingPoster: {
    flex: 1,
    backgroundColor: theme.colors.surface,
  },
  loadingCardLabel: {
    position: "absolute",
    right: theme.spacing.md,
    bottom: theme.spacing.md,
    left: theme.spacing.md,
    height: 36,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.surface,
  },
  errorText: {
    color: theme.colors.danger,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    lineHeight: 20,
  },
  initialError: {
    flex: 1,
  },
  retryButton: {
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
    marginHorizontal: theme.spacing.md,
    marginBottom: theme.spacing.lg,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.raised,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  retryText: {
    color: theme.colors.text,
    fontFamily: theme.fonts.emphasis,
    fontSize: 15,
  },
  connectionNote: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 13,
  },
  pressed: {
    opacity: 0.76,
  },
  disabled: {
    opacity: 0.5,
  },
});
