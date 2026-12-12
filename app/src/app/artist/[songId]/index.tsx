import { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import * as Crypto from "expo-crypto";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@/api";
import { clearAccess } from "@/api/access";
import { ApiRequestError, mediaHeaders } from "@/api/http";
import type { Variant, Version } from "@/api/types";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { useLot } from "@/hooks/use-lot";
import { useRequireAccess } from "@/hooks/use-require-access";
import { formatInterval, formatLabel, formatSeconds, kindLabel } from "@/lib/format";
import { theme } from "@/theme";

const FORMAT_ORDER = ["pov", "mesaj", "tranzitie"] as const;

function displayError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Serverul a răspuns cu o eroare.";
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

function circledNumber(position: number): string {
  return position >= 1 && position <= 20 ? String.fromCodePoint(0x2460 + position - 1) : `${position}.`;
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
  const corrections =
    corrected.corrections_count === 1 ? "o corectură" : `${corrected.corrections_count} corecturi`;
  return `Corectat și aprobat în ${formatSeconds(corrected.correction_seconds)}, după ${corrections}`;
}

function isAccessError(error: unknown): boolean {
  return error instanceof ApiRequestError && error.kind === "access";
}

function BackControl({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Înapoi la piese"
      onPress={onPress}
      style={({ pressed }) => [styles.backControl, pressed && styles.pressed]}
    >
      <Text style={styles.backArrow}>‹</Text>
      <Text style={styles.backLabel}>Înapoi</Text>
    </Pressable>
  );
}

function Poster({ url, reduceMotion }: { url: string | null; reduceMotion: boolean | null }) {
  const [source, setSource] = useState<{ uri: string; headers: Record<string, string> } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    setSource(null);
    setFailed(false);
    if (!url) return () => { active = false; };

    void mediaHeaders(url)
      .then((headers) => {
        if (active) setSource({ uri: url, headers });
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [url]);

  if (source && !failed) {
    return (
      <Image
        accessibilityIgnoresInvertColors
        contentFit="cover"
        onError={() => setFailed(true)}
        source={source}
        style={styles.posterImage}
        transition={reduceMotion ? 0 : 120}
      />
    );
  }

  return (
    <View style={styles.posterPlaceholder}>
      <Text style={styles.posterGlyph}>▶</Text>
      <Text style={styles.posterPlaceholderText}>Previzualizare clip</Text>
    </View>
  );
}

function Skeleton({ status, reduceMotion }: { status: "in_coada" | "randare"; reduceMotion: boolean | null }) {
  const opacity = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    if (reduceMotion !== false) {
      opacity.setValue(0.55);
      return;
    }
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.9, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.45, duration: 700, useNativeDriver: true }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [opacity, reduceMotion]);

  return (
    <View style={styles.skeletonArea}>
      <Animated.View style={[styles.skeletonPoster, { opacity }]} />
      <Text style={styles.skeletonLabel}>{status === "in_coada" ? "În coadă" : "Se randează"}</Text>
    </View>
  );
}

function ActionButton({
  label,
  accessibilityLabel,
  onPress,
  disabled = false,
  accent = theme.colors.lime,
}: {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  disabled?: boolean;
  accent?: string;
}) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.cardAction,
        { backgroundColor: `${accent}1A`, borderColor: accent },
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.cardActionText, { color: accent }]}>{label}</Text>
    </Pressable>
  );
}

function PrimaryAction({
  label,
  onPress,
  busy,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  busy: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: busy || disabled }}
      disabled={busy || disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primaryAction,
        pressed && !busy && !disabled && styles.pressed,
        (busy || disabled) && styles.disabled,
      ]}
    >
      <Text style={styles.primaryActionText}>{label}</Text>
    </Pressable>
  );
}

export default function ArtistSongLotScreen() {
  const { songId: songIdParam } = useLocalSearchParams<{ songId: string }>();
  const songId = Number(songIdParam);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const hasAccess = useRequireAccess();
  const { lot, error, isLoading, refetch } = useLot(songId);
  const [isGenerating, setIsGenerating] = useState(false);
  const [busyVariantId, setBusyVariantId] = useState<number | null>(null);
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
    if (isAccessError(error)) redirectForAccess();
  }, [error, redirectForAccess]);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => setReduceMotion(false));
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion);
    return () => subscription.remove();
  }, []);

  const renderedCount = lot?.variants.filter((variant) => currentVersion(variant)?.render_status === "gata").length ?? 0;
  const approvedCount = lot?.variants.filter((variant) => variant.status === "aprobat").length ?? 0;
  const approvedWord = approvedCount === 1 ? "aprobat" : "aprobate";
  const counters = lot ? `${renderedCount}/${lot.variants.length} randate · ${approvedCount} ${approvedWord}` : null;
  const duration = lot?.batch.ready_at ? lotDuration(lot.batch.started_at, lot.batch.ready_at) : null;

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

  const approve = async (variant: Variant, version: Version) => {
    if (busyVariantId !== null) return;
    setActionError(null);
    setBusyVariantId(variant.id);
    try {
      await api.approve(variant.id, version.id);
      await refetch();
    } catch (approveError: unknown) {
      handleActionError(approveError);
    } finally {
      setBusyVariantId(null);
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

  return (
    <Screen contentStyle={styles.screen}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(theme.spacing.xl, insets.bottom + theme.spacing.md) }]}
        showsVerticalScrollIndicator={false}
        style={styles.scrollView}
      >
        <BackControl onPress={() => router.back()} />

        {isLoading && !lot ? (
          <View style={styles.stateBlock}>
            <Text style={styles.stateText}>Se încarcă lotul…</Text>
          </View>
        ) : error && !lot ? (
          <View style={styles.stateBlock}>
            <Text accessibilityRole="alert" style={styles.errorText}>{displayError(error)}</Text>
            <Button label="Reîncearcă" color="neutral" onPress={() => void refetch()} />
          </View>
        ) : lot ? (
          <>
            <View style={styles.header}>
              <Text style={styles.songTitle}>{lot.song.title}</Text>
              <Text style={styles.artist}>{lot.song.artist}</Text>
              {lot.batch.ready_at === null ? (
                <Text style={styles.lotDuration}>
                  Lot: se randează · {renderedCount}/{lot.variants.length} randate
                </Text>
              ) : (
                <Text style={styles.lotDuration}>
                  Lot: {lot.variants.length} clipuri{duration ? ` în ${duration}` : ""}
                </Text>
              )}
              {correctionSummary(lot.variants) ? (
                <Text style={styles.correctionSummary}>{correctionSummary(lot.variants)}</Text>
              ) : null}
            </View>

            {lot.fragments.length === 0 || lot.variants.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.stateText}>Versurile așteaptă verificarea în studioul web.</Text>
              </View>
            ) : (
              <>
                <View style={styles.suggestionsBlock}>
                  <Text style={styles.sectionEyebrow}>Sugestii AI</Text>
                  <View style={styles.suggestionChips}>
                    {[...lot.fragments].sort((a, b) => a.position - b.position).map((fragment) => (
                      <View key={fragment.id} style={styles.suggestionChip}>
                        <Text style={styles.suggestionText}>
                          {circledNumber(fragment.position)} {kindLabel(fragment.kind)} {formatInterval(fragment.start, fragment.end)}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>

                <View style={styles.batchTools}>
                  <View style={styles.batchMeta}>
                    <View style={styles.aiBadge}>
                      <Text style={styles.aiBadgeText}>{lot.batch.ai_mode === "simulat" ? "Ales de AI simulat" : "Ales de AI"}</Text>
                    </View>
                    <Text accessibilityLiveRegion="polite" style={styles.counter}>{counters}</Text>
                  </View>
                  <PrimaryAction
                    busy={isGenerating}
                    disabled={busyVariantId !== null}
                    label={isGenerating ? "Se generează lotul…" : "Generează alt lot"}
                    onPress={() => void generateAgain()}
                  />
                  {actionError ? <Text accessibilityRole="alert" style={styles.errorText}>{actionError}</Text> : null}
                  {error && lot ? <Text style={styles.connectionNote}>Nu ajung la server</Text> : null}
                </View>

                {[...lot.fragments].sort((a, b) => a.position - b.position).map((fragment) => {
                  const variants = lot.variants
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
                          <Text style={styles.fragmentMeta}>
                            {fragment.kind.toUpperCase()} · {formatInterval(fragment.start, fragment.end)}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.reason}>De ce: {fragment.reason}</Text>

                      <View style={styles.cardRow}>
                        {variants.map((variant) => {
                          const version = currentVersion(variant);
                          const isApproved = variant.status === "aprobat";
                          const status = version?.render_status;
                          const rendered = status === "gata";
                          const errorVersion = status === "eroare" ? version : null;
                          const actionLabel = `${formatLabel(variant.format)}, fragmentul ${fragment.position}, v${version?.number ?? 1}`;

                          return (
                            <View
                              accessibilityLabel={`${actionLabel}, ${rendered ? "randat" : status === "eroare" ? "eroare" : "se randează"}`}
                              accessibilityRole="summary"
                              key={variant.id}
                              style={[styles.variantCard, isApproved && styles.approvedCard]}
                            >
                              <View style={styles.cardTitleRow}>
                                <View style={styles.versionPill}><Text style={styles.versionText}>v{version?.number ?? 1}</Text></View>
                                {isApproved ? <Text style={styles.approvedLabel}>Aprobat</Text> : null}
                              </View>
                              <Text numberOfLines={3} style={styles.formatTitle}>{formatLabel(variant.format)}</Text>

                              {status === "in_coada" || status === "randare" ? (
                                <Skeleton reduceMotion={reduceMotion} status={status} />
                              ) : rendered && version ? (
                                <Pressable
                                  accessibilityLabel={`${formatLabel(variant.format)}, fragmentul ${fragment.position}, v${version.number}, randat`}
                                  accessibilityRole="button"
                                  onPress={() => openClip(variant, fragment.position, fragment.start, fragment.end)}
                                  style={({ pressed }) => [styles.posterFrame, pressed && styles.pressed]}
                                >
                                  <Poster reduceMotion={reduceMotion} url={version.poster_url} />
                                  <Text style={styles.posterOpenLabel}>Deschide clipul</Text>
                                </Pressable>
                              ) : errorVersion ? (
                                <View style={styles.versionErrorBox}>
                                  <Text style={styles.versionErrorText}>{errorVersion.message}</Text>
                                </View>
                              ) : (
                                <View style={styles.posterFrame}><Poster reduceMotion={reduceMotion} url={version?.poster_url ?? null} /></View>
                              )}

                              {version?.checks?.passed === 13 && version.checks.total === 13 ? (
                                <View style={styles.exportChip}>
                                  <Text style={styles.exportChipText}>✓ Export 13/13</Text>
                                </View>
                              ) : null}

                              <View style={styles.cardActions}>
                                {isApproved ? (
                                  <ActionButton
                                    accessibilityLabel={`Kit de fan și versiuni, ${formatLabel(variant.format)}, fragmentul ${fragment.position}`}
                                    label="Kit de fan și versiuni"
                                    onPress={() => openClip(variant, fragment.position, fragment.start, fragment.end)}
                                  />
                                ) : rendered && version ? (
                                  <>
                                    <ActionButton
                                      accessibilityLabel={`Aprobă ${formatLabel(variant.format)}, fragmentul ${fragment.position}, v${version.number}`}
                                      disabled={busyVariantId !== null}
                                      label={busyVariantId === variant.id ? "Se aprobă…" : "Aprobă"}
                                      onPress={() => void approve(variant, version)}
                                    />
                                    <ActionButton
                                      accessibilityLabel={`Corectează ${formatLabel(variant.format)}, fragmentul ${fragment.position}`}
                                      label="Corectează"
                                      onPress={() => openClip(variant, fragment.position, fragment.start, fragment.end)}
                                      accent={theme.colors.violet}
                                    />
                                  </>
                                ) : errorVersion ? (
                                  <ActionButton
                                    accessibilityLabel={`Deschide corectura pentru ${formatLabel(variant.format)}, fragmentul ${fragment.position}`}
                                    label="Corectează"
                                    onPress={() => openClip(variant, fragment.position, fragment.start, fragment.end)}
                                    accent={theme.colors.violet}
                                  />
                                ) : null}
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    </View>
                  );
                })}
              </>
            )}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    paddingBottom: 0,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.xl,
  },
  backControl: {
    minHeight: 44,
    minWidth: 84,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 8,
  },
  backArrow: {
    color: theme.colors.text,
    fontSize: 30,
    lineHeight: 34,
  },
  backLabel: {
    color: theme.colors.muted,
    fontSize: 14,
    fontWeight: "600",
  },
  header: {
    gap: 3,
    paddingHorizontal: 4,
  },
  songTitle: {
    color: theme.colors.text,
    fontFamily: theme.fonts.title,
    fontSize: 27,
    fontWeight: "800",
    flexShrink: 1,
  },
  artist: {
    color: theme.colors.muted,
    fontSize: 15,
  },
  lotDuration: {
    color: theme.colors.lime,
    fontSize: 14,
    fontWeight: "700",
    marginTop: 6,
  },
  correctionSummary: {
    color: theme.colors.text,
    fontSize: 13,
    lineHeight: 19,
  },
  suggestionsBlock: {
    gap: theme.spacing.sm,
  },
  sectionEyebrow: {
    color: theme.colors.muted,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  suggestionChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  suggestionChip: {
    minHeight: 34,
    justifyContent: "center",
    borderRadius: theme.radii.pill,
    paddingHorizontal: 10,
    backgroundColor: "#B39DFF1A",
    borderWidth: 1,
    borderColor: "#B39DFF66",
  },
  suggestionText: {
    color: theme.colors.violet,
    fontSize: 12,
    fontWeight: "600",
  },
  batchTools: {
    gap: 9,
    padding: 12,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  batchMeta: {
    gap: 6,
  },
  aiBadge: {
    alignSelf: "flex-start",
    minHeight: 28,
    justifyContent: "center",
    paddingHorizontal: 10,
    borderRadius: theme.radii.pill,
    backgroundColor: "#B39DFF24",
    borderWidth: 1,
    borderColor: "#B39DFF70",
  },
  aiBadgeText: {
    color: theme.colors.violet,
    fontSize: 12,
    fontWeight: "700",
  },
  counter: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: "600",
  },
  primaryAction: {
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: theme.radii.pill,
    borderWidth: 1,
    borderColor: theme.colors.lime,
    backgroundColor: theme.colors.lime,
  },
  primaryActionText: {
    color: theme.colors.onLime,
    fontSize: 15,
    fontWeight: "800",
    textAlign: "center",
  },
  fragmentSection: {
    gap: 10,
    paddingTop: 8,
  },
  fragmentHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  fragmentNumber: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: theme.colors.violetSolid,
  },
  fragmentNumberText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
  },
  fragmentCopy: {
    flex: 1,
    gap: 2,
  },
  fragmentTitle: {
    color: theme.colors.text,
    fontFamily: theme.fonts.title,
    fontSize: 19,
    fontWeight: "800",
  },
  fragmentMeta: {
    color: theme.colors.violet,
    fontSize: 13,
    fontWeight: "700",
  },
  reason: {
    color: theme.colors.muted,
    fontSize: 13,
    lineHeight: 18,
    paddingLeft: 2,
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 6,
  },
  variantCard: {
    flex: 1,
    minWidth: 0,
    gap: 7,
    padding: 7,
    borderRadius: 13,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  approvedCard: {
    borderColor: theme.colors.lime,
    borderWidth: 2,
  },
  cardTitleRow: {
    minHeight: 25,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 2,
  },
  versionPill: {
    minHeight: 24,
    minWidth: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.pill,
    paddingHorizontal: 6,
    backgroundColor: theme.colors.raised,
  },
  versionText: {
    color: theme.colors.text,
    fontSize: 11,
    fontWeight: "700",
  },
  approvedLabel: {
    flexShrink: 1,
    color: theme.colors.lime,
    fontSize: 10,
    fontWeight: "800",
    textAlign: "right",
  },
  formatTitle: {
    minHeight: 31,
    color: theme.colors.text,
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "700",
  },
  posterFrame: {
    width: "100%",
    aspectRatio: 9 / 16,
    overflow: "hidden",
    borderRadius: 8,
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
    gap: 7,
    padding: 4,
    backgroundColor: theme.colors.raised,
  },
  posterGlyph: {
    color: theme.colors.violet,
    fontSize: 22,
  },
  posterPlaceholderText: {
    color: theme.colors.muted,
    fontSize: 10,
    textAlign: "center",
  },
  posterOpenLabel: {
    position: "absolute",
    right: 3,
    bottom: 3,
    left: 3,
    overflow: "hidden",
    color: theme.colors.text,
    backgroundColor: "#130B26CC",
    fontSize: 9,
    fontWeight: "700",
    textAlign: "center",
    paddingVertical: 3,
    borderRadius: 5,
  },
  skeletonArea: {
    gap: 7,
  },
  skeletonPoster: {
    width: "100%",
    aspectRatio: 9 / 16,
    borderRadius: 8,
    backgroundColor: theme.colors.raised,
  },
  skeletonLabel: {
    minHeight: 19,
    color: theme.colors.muted,
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
  },
  versionErrorBox: {
    minHeight: 120,
    justifyContent: "center",
    padding: 7,
    borderRadius: 8,
    backgroundColor: "#FF6B6B14",
  },
  versionErrorText: {
    color: theme.colors.danger,
    fontSize: 11,
    lineHeight: 15,
    textAlign: "center",
  },
  exportChip: {
    minHeight: 24,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.pill,
    paddingHorizontal: 4,
    backgroundColor: "#C8F73A1A",
  },
  exportChipText: {
    color: theme.colors.lime,
    fontSize: 9,
    fontWeight: "800",
    textAlign: "center",
  },
  cardActions: {
    gap: 6,
  },
  cardAction: {
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 3,
    paddingVertical: 5,
    borderWidth: 1,
    borderRadius: 9,
  },
  cardActionText: {
    fontSize: 10,
    lineHeight: 13,
    fontWeight: "700",
    textAlign: "center",
  },
  stateBlock: {
    flex: 1,
    minHeight: 240,
    justifyContent: "center",
    alignItems: "center",
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
  },
  stateText: {
    color: theme.colors.muted,
    fontSize: 16,
    lineHeight: 23,
    textAlign: "center",
  },
  emptyState: {
    minHeight: 140,
    justifyContent: "center",
    padding: theme.spacing.md,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
  },
  errorText: {
    color: theme.colors.danger,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  connectionNote: {
    color: theme.colors.muted,
    fontSize: 12,
  },
  pressed: {
    opacity: 0.78,
  },
  disabled: {
    opacity: 0.55,
  },
});
