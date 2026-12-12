import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import { useLocalSearchParams, useRouter } from "expo-router";

import { api } from "@/api";
import { clearAccess } from "@/api/access";
import { ApiRequestError } from "@/api/http";
import type { CorrectRequest, PlanText, Variant, Version } from "@/api/types";
import { Button } from "@/components/Button";
import { ClipPlayer } from "@/components/ClipPlayer";
import { Screen } from "@/components/Screen";
import { useLot } from "@/hooks/use-lot";
import { useRequireAccess } from "@/hooks/use-require-access";
import { formatInterval, formatLabel } from "@/lib/format";
import { theme } from "@/theme";

const CORRECTION_POLL_INTERVAL_MS = 2_000;
const CORRECTION_PLACEHOLDER = "Spune ce vrei să schimbi, ca unui editor. Ex: pune dansul pe plajă la început și mută textul sus";

interface PendingCorrection {
  variantId: number;
  body: CorrectRequest;
}

interface Rejection {
  mode: "claude" | "simulat";
  summary: string;
  reasons: string[];
}

function delay(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function displayError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Serverul a răspuns cu o eroare.";
}

function isAccessError(error: unknown): boolean {
  return error instanceof ApiRequestError && error.kind === "access";
}

function parsePendingCorrection(value: string | null, variantId: number): PendingCorrection | null {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    if (
      typeof parsed === "object" && parsed !== null &&
      "variantId" in parsed && parsed.variantId === variantId &&
      "body" in parsed && typeof parsed.body === "object" && parsed.body !== null &&
      "instruction" in parsed.body && typeof parsed.body.instruction === "string" &&
      "base_version_id" in parsed.body && typeof parsed.body.base_version_id === "number" &&
      "request_id" in parsed.body && typeof parsed.body.request_id === "string"
    ) {
      return parsed as PendingCorrection;
    }
  } catch {
    return null;
  }
  return null;
}

function pendingKey(variantId: number): string {
  return `seed.pending-correction.${variantId}`;
}

function latestVersion(variant: Variant): Version | null {
  return variant.versions.reduce<Version | null>(
    (latest, version) => (latest === null || version.number > latest.number ? version : latest),
    null,
  );
}

function aiLabel(mode: "claude" | "simulat"): string {
  return mode === "simulat" ? "AI simulat" : "AI";
}

function durationLabel(seconds: number): string {
  const formatted = Number.isInteger(seconds) ? String(seconds) : String(seconds).replace(".", ",");
  return `${formatted} s`;
}

function BackControl({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Înapoi la lot"
      onPress={onPress}
      style={({ pressed }) => [styles.backControl, pressed && styles.pressed]}
    >
      <Text style={styles.backArrow}>‹</Text>
      <Text style={styles.backLabel}>Înapoi la lot</Text>
    </Pressable>
  );
}

function VersionPill({
  version,
  aiMode,
  selected,
  onPress,
}: {
  version: Version;
  aiMode: "claude" | "simulat";
  selected: boolean;
  onPress: () => void;
}) {
  const isArtistVersion = version.author === "artist";
  const authorText = isArtistVersion ? "corectura ta" : `propunerea ${aiLabel(aiMode)}`;
  const accent = isArtistVersion ? theme.colors.lime : theme.colors.violet;
  const label = `v${version.number} · ${authorText}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Alege versiunea ${label}`}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.versionPill, selected && styles.versionPillSelected, pressed && styles.pressed]}
    >
      <View style={[styles.authorDot, { backgroundColor: accent }]} />
      <Text style={styles.versionPillText}>{label}</Text>
    </Pressable>
  );
}

function AuthorTag({ artist }: { artist: boolean }) {
  return (
    <View style={[styles.authorTag, artist ? styles.artistTag : styles.aiTag]}>
      <Text style={[styles.authorTagText, { color: artist ? theme.colors.lime : theme.colors.violet }]}>
        {artist ? "ales de tine" : "ales de AI"}
      </Text>
    </View>
  );
}

function CompositionRow({ label, chosenBy, accessibilityLabel }: {
  label: string;
  chosenBy: "ai" | "artist";
  accessibilityLabel: string;
}) {
  return (
    <View accessibilityLabel={`${accessibilityLabel}, ${chosenBy === "artist" ? "ales de tine" : "ales de AI"}`} accessibilityRole="summary" style={styles.compositionRow}>
      <Text style={styles.compositionLabel}>{label}</Text>
      <AuthorTag artist={chosenBy === "artist"} />
    </View>
  );
}

export default function ArtistClipScreen() {
  const { songId: songIdParam, variantId: variantIdParam } = useLocalSearchParams<{ songId: string; variantId: string }>();
  const songId = Number(songIdParam);
  const variantId = Number(variantIdParam);
  const router = useRouter();
  const hasAccess = useRequireAccess();
  const { lot, error, isLoading, refetch } = useLot(songId);
  const [selectedVersionId, setSelectedVersionId] = useState<number | null>(null);
  const [instruction, setInstruction] = useState("");
  const [pendingCorrection, setPendingCorrection] = useState<PendingCorrection | null>(null);
  const [isCorrecting, setIsCorrecting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [approvalError, setApprovalError] = useState<string | null>(null);
  const [rejection, setRejection] = useState<Rejection | null>(null);
  const [keptExpanded, setKeptExpanded] = useState(false);
  const [approvingVersionId, setApprovingVersionId] = useState<number | null>(null);
  const [locallyApprovedVersionId, setLocallyApprovedVersionId] = useState<number | null>(null);
  const accessRedirected = useRef(false);
  const mounted = useRef(false);
  const activeRequestId = useRef<string | null>(null);
  const approveInFlight = useRef(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const redirectForAccess = useCallback(() => {
    if (accessRedirected.current) return;
    accessRedirected.current = true;
    void clearAccess()
      .catch(() => undefined)
      .then(() => router.replace({ pathname: "/acces", params: { motiv: "respins" } }));
  }, [router]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (isAccessError(error)) redirectForAccess();
  }, [error, redirectForAccess]);

  const fragment = lot?.fragments.find((candidate) => lot.variants.some((item) => item.id === variantId && item.fragment_id === candidate.id)) ?? null;
  const variant = lot?.variants.find((candidate) => candidate.id === variantId) ?? null;
  const versions = useMemo(
    () => variant ? [...variant.versions].sort((a, b) => a.number - b.number) : [],
    [variant],
  );
  const newestVersion = variant ? latestVersion(variant) : null;
  const selectedVersion = versions.find((candidate) => candidate.id === selectedVersionId) ?? newestVersion;
  const resolvedVariantId = variant?.id ?? null;

  const executeCorrection = useCallback(async (pending: PendingCorrection) => {
    if (activeRequestId.current !== null) return;
    activeRequestId.current = pending.body.request_id;
    setPendingCorrection(pending);
    setIsCorrecting(true);
    setActionError(null);
    setRejection(null);

    try {
      while (mounted.current) {
        let response;
        try {
          response = await api.correct(pending.variantId, pending.body);
        } catch (requestError: unknown) {
          if (isAccessError(requestError)) redirectForAccess();
          else if (mounted.current) setActionError(displayError(requestError));
          return;
        }

        if (response.status === "in_lucru") {
          await delay(CORRECTION_POLL_INTERVAL_MS);
          continue;
        }

        if (response.version_id !== null) {
          await SecureStore.deleteItemAsync(pendingKey(pending.variantId)).catch(() => undefined);
          if (!mounted.current) return;
          setPendingCorrection(null);
          setInstruction("");
          setSelectedVersionId(response.version_id);
          setRejection(null);
          // The new version and "Ce am înțeles" sit at the top; the form is at the bottom.
          scrollRef.current?.scrollTo({ y: 0, animated: true });
          await refetch();
          return;
        }

        if (response.rejected) {
          await SecureStore.deleteItemAsync(pendingKey(pending.variantId)).catch(() => undefined);
          if (!mounted.current) return;
          setPendingCorrection(null);
          setRejection(response.rejected);
          return;
        }

        if (mounted.current) setActionError("Serverul nu a întors rezultatul corecturii.");
        return;
      }
    } finally {
      if (activeRequestId.current === pending.body.request_id) activeRequestId.current = null;
      if (mounted.current) setIsCorrecting(false);
    }
  }, [redirectForAccess, refetch]);

  useEffect(() => {
    if (resolvedVariantId === null) return;
    let active = true;
    void SecureStore.getItemAsync(pendingKey(resolvedVariantId)).then(async (value) => {
      if (!active) return;
      const pending = parsePendingCorrection(value, resolvedVariantId);
      if (!pending) {
        if (value) await SecureStore.deleteItemAsync(pendingKey(resolvedVariantId)).catch(() => undefined);
        return;
      }
      setInstruction(pending.body.instruction);
      setPendingCorrection(pending);
      void executeCorrection(pending);
    }).catch((storeError: unknown) => {
      if (active) setActionError(displayError(storeError));
    });
    return () => { active = false; };
  }, [executeCorrection, resolvedVariantId]);

  const applyCorrection = async () => {
    if (!variant || !selectedVersion || !instruction.trim() || isCorrecting || activeRequestId.current !== null) return;
    const pending: PendingCorrection = {
      variantId: variant.id,
      body: {
        instruction: instruction.trim(),
        base_version_id: selectedVersion.id,
        request_id: Crypto.randomUUID(),
      },
    };
    setActionError(null);
    setRejection(null);
    try {
      await SecureStore.setItemAsync(pendingKey(variant.id), JSON.stringify(pending));
      setPendingCorrection(pending);
      await executeCorrection(pending);
    } catch (storeError: unknown) {
      setActionError(displayError(storeError));
    }
  };

  const retryCorrection = () => {
    if (pendingCorrection) void executeCorrection(pendingCorrection);
  };

  const approve = async () => {
    if (!variant || !selectedVersion || selectedVersion.render_status !== "gata" || approveInFlight.current) return;
    approveInFlight.current = true;
    setApprovingVersionId(selectedVersion.id);
    setApprovalError(null);
    try {
      await api.approve(variant.id, selectedVersion.id);
      if (mounted.current) setLocallyApprovedVersionId(selectedVersion.id);
      await refetch();
    } catch (approveError: unknown) {
      if (isAccessError(approveError)) redirectForAccess();
      else if (mounted.current) setApprovalError(displayError(approveError));
    } finally {
      approveInFlight.current = false;
      if (mounted.current) setApprovingVersionId(null);
    }
  };

  const openKit = () => {
    if (!variant) return;
    router.push({ pathname: "/artist/[songId]/kit/[variantId]", params: { songId: String(songId), variantId: String(variant.id) } } as never);
  };

  const showLoading = isLoading && !lot;
  const notFound = Boolean(lot && (!variant || !fragment));
  const isApproved = Boolean(selectedVersion && (
    variant?.approved_version_id === selectedVersion.id || locallyApprovedVersionId === selectedVersion.id
  ));
  const correctionNote = lot?.batch.ai_mode === "simulat"
    ? "AI simulat: înțelege comenzi simple."
    : "Claude traduce cererea în modificări de montaj.";
  const changes = selectedVersion?.changes ?? null;
  const renderLabel = selectedVersion?.render_status === "in_coada"
    ? "În coadă"
    : selectedVersion?.render_status === "randare"
      ? "Se randează"
      : selectedVersion?.render_status === "eroare"
        ? selectedVersion.message
        : selectedVersion?.render_ms !== null && selectedVersion?.render_ms !== undefined
          ? `randat în ${(selectedVersion.render_ms / 1_000).toFixed(1)} s`
          : "randat";

  return (
    <Screen contentStyle={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.flex}>
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <View style={styles.flex}>
            <ScrollView
              ref={scrollRef}
              automaticallyAdjustKeyboardInsets
              contentContainerStyle={styles.scrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <BackControl onPress={() => router.back()} />

              {!hasAccess ? (
                <View style={styles.stateBlock}><Text style={styles.bodyText}>Verific codul de acces…</Text></View>
              ) : showLoading ? (
                <View style={styles.stateBlock}><ActivityIndicator color={theme.colors.violet} /><Text style={styles.bodyText}>Se încarcă lotul…</Text></View>
              ) : error && !lot ? (
                <View style={styles.stateBlock}>
                  <Text accessibilityRole="alert" style={styles.errorText}>{displayError(error)}</Text>
                  <Button label="Reîncearcă" color="neutral" onPress={() => void refetch()} />
                </View>
              ) : notFound ? (
                <View style={styles.stateBlock}>
                  <Text style={styles.bodyText}>Clipul nu mai există în acest lot.</Text>
                  <Button label="Înapoi la lot" color="neutral" onPress={() => router.back()} />
                </View>
              ) : variant && fragment && lot ? (
                <>
                  <View style={styles.header}>
                    <Text style={styles.title}>Fragmentul {fragment.position} · {formatInterval(fragment.start, fragment.end)}</Text>
                    <View style={styles.formatBadge}><Text style={styles.formatLabel}>{formatLabel(variant.format)}</Text></View>
                  </View>

                  {versions.length > 0 ? (
                    <View style={styles.versionSection}>
                      <Text style={styles.sectionTitle}>Versiuni</Text>
                      <View style={styles.versionPills}>
                        {versions.map((version) => (
                          <VersionPill
                            aiMode={lot.batch.ai_mode}
                            key={version.id}
                            onPress={() => setSelectedVersionId(version.id)}
                            selected={selectedVersion?.id === version.id}
                            version={version}
                          />
                        ))}
                      </View>
                    </View>
                  ) : null}

                  {selectedVersion ? (
                    <>
                      <ClipPlayer posterUrl={selectedVersion.poster_url} videoUrl={selectedVersion.video_url} />
                      <Text accessibilityLiveRegion="polite" style={styles.renderStatus}>
                        Versiunea · v{selectedVersion.number} · {renderLabel}
                      </Text>

                      <View style={styles.infoCard}>
                        <View style={styles.cardHeadingRow}>
                          <Text style={styles.cardTitle}>De ce acest fragment</Text>
                          <View style={styles.authorTag}>
                            <Text style={styles.authorTagText}>{lot.batch.ai_mode === "simulat" ? "ales de AI simulat" : "ales de AI"}</Text>
                          </View>
                        </View>
                        <Text style={styles.bodyText}>{fragment.reason}</Text>
                      </View>

                      {changes ? (
                        <View style={styles.sectionCard}>
                          <Text style={styles.cardTitle}>Ce am înțeles</Text>
                          <Text style={styles.bodyText}>{changes.summary}</Text>
                          <View style={styles.changeList}>
                            {changes.changed.map((item, index) => (
                              <View accessibilityLabel={`Schimbare: ${item}`} key={`changed-${index}`} style={styles.changeRow}>
                                <Text style={styles.checkmark}>✓</Text>
                                <Text style={styles.bodyText}>{item}</Text>
                              </View>
                            ))}
                          </View>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`${keptExpanded ? "Ascunde" : "Arată"} ${changes.kept.length} ${changes.kept.length === 1 ? "element păstrat neschimbat" : "elemente păstrate neschimbate"}`}
                            accessibilityState={{ expanded: keptExpanded }}
                            onPress={() => setKeptExpanded((value) => !value)}
                            style={({ pressed }) => [styles.expandButton, pressed && styles.pressed]}
                          >
                            <Text style={styles.expandText}>Am păstrat neschimbate {changes.kept.length} {changes.kept.length === 1 ? "element" : "elemente"}</Text>
                            <Text style={styles.expandIcon}>{keptExpanded ? "−" : "+"}</Text>
                          </Pressable>
                          {keptExpanded ? changes.kept.map((item, index) => (
                            <Text key={`kept-${index}`} style={styles.keptItem}>· {item}</Text>
                          )) : null}
                          {changes.rejected.length > 0 ? (
                            <View style={styles.rejectedChanges}>
                              <Text style={styles.rejectedTitle}>Nu s-a putut aplica</Text>
                              {changes.rejected.map((item, index) => <Text key={`rejected-${index}`} style={styles.rejectedText}>· {item}</Text>)}
                            </View>
                          ) : null}
                          <Text style={styles.interpretedNote}>Interpretat de {changes.mode === "simulat" ? "AI simulat" : "Claude"}.</Text>
                        </View>
                      ) : null}

                      <View style={styles.sectionCard}>
                        <Text style={styles.cardTitle}>Compoziția</Text>
                        <Text style={styles.tableSubheading}>Cadre</Text>
                        {selectedVersion.plan.shots.map((shot, index) => (
                          <CompositionRow
                            accessibilityLabel={`Cadrul ${index + 1}, ${shot.label}, ${durationLabel(shot.duration)}`}
                            chosenBy={shot.chosen_by}
                            key={shot.id}
                            label={`Cadrul ${index + 1} · ${shot.label} · ${durationLabel(shot.duration)}`}
                          />
                        ))}
                        {selectedVersion.plan.texts.length > 0 ? <Text style={styles.tableSubheading}>Texte</Text> : null}
                        {selectedVersion.plan.texts.map((item: PlanText) => (
                          <CompositionRow
                            accessibilityLabel={`Text: ${item.text}, ${item.position}`}
                            chosenBy={item.chosen_by}
                            key={item.id}
                            label={`Text · «${item.text}» · ${item.position}`}
                          />
                        ))}
                      </View>

                      <View style={styles.sectionCard}>
                        <Text style={styles.cardTitle}>Corectează v{selectedVersion.number + 1}</Text>
                        <TextInput
                          accessibilityLabel={`Instrucțiunea pentru corectura v${selectedVersion.number + 1}`}
                          autoCapitalize="sentences"
                          autoCorrect={false}
                          editable={!isCorrecting}
                          multiline
                          onChangeText={(value) => { setInstruction(value); setRejection(null); }}
                          placeholder={CORRECTION_PLACEHOLDER}
                          placeholderTextColor={theme.colors.muted}
                          returnKeyType="default"
                          spellCheck={false}
                          textAlignVertical="top"
                          value={instruction}
                          style={styles.textInput}
                        />
                        {selectedVersion.suggestions.length > 0 ? (
                          <View style={styles.suggestionBlock}>
                            <Text style={styles.tableSubheading}>Sugestii</Text>
                            <View style={styles.suggestionChips}>
                              {selectedVersion.suggestions.map((suggestion, index) => (
                                <Pressable
                                  accessibilityRole="button"
                                  accessibilityLabel={`Completează instrucțiunea: ${suggestion}`}
                                  key={`${suggestion}-${index}`}
                                  onPress={() => { setInstruction(suggestion); setRejection(null); }}
                                  style={({ pressed }) => [styles.suggestionChip, pressed && styles.pressed]}
                                >
                                  <Text style={styles.suggestionText}>{suggestion}</Text>
                                </Pressable>
                              ))}
                            </View>
                          </View>
                        ) : null}
                        <Button
                          label={isCorrecting ? "Interpretez corectura…" : "Aplică corectura"}
                          color="violet"
                          disabled={isCorrecting || !instruction.trim() || !selectedVersion}
                          onPress={() => void applyCorrection()}
                        />
                        <Text style={styles.interpretedNote}>{correctionNote}</Text>
                        {rejection ? (
                          <View style={styles.rejectionBox}>
                            <Text style={styles.rejectionTitle}>Cererea nu a produs o versiune nouă</Text>
                            <Text style={styles.bodyText}>{rejection.summary}</Text>
                            {rejection.reasons.map((reason, index) => <Text key={`reason-${index}`} style={styles.bodyText}>· {reason}</Text>)}
                            <Text style={styles.interpretedNote}>Interpretat de {rejection.mode === "simulat" ? "AI simulat" : "Claude"}.</Text>
                          </View>
                        ) : null}
                        {actionError ? (
                          <View style={styles.actionErrorBox}>
                            <Text accessibilityRole="alert" style={styles.errorText}>{actionError}</Text>
                            {pendingCorrection ? <Button label="Încearcă din nou" color="neutral" onPress={retryCorrection} /> : null}
                          </View>
                        ) : null}
                      </View>
                    </>
                  ) : (
                    <Text style={styles.bodyText}>Versiunea clipului nu este disponibilă.</Text>
                  )}

                  {error && lot ? <Text style={styles.connectionNote}>Nu ajung la server. Ultimele date rămân afișate.</Text> : null}
                </>
              ) : null}
            </ScrollView>

            {hasAccess && !notFound && variant && selectedVersion ? (
              <View style={styles.bottomBar}>
                {approvalError ? (
                  <Text accessibilityRole="alert" numberOfLines={1} style={styles.approvalErrorText}>
                    {approvalError}
                  </Text>
                ) : null}
                <View style={styles.bottomBarActions}>
                  {isApproved ? (
                    <>
                      <Text accessibilityLiveRegion="polite" style={styles.approvedStatus}>v{selectedVersion.number} e aprobată</Text>
                      <Button label="Kit de fan" color="violet" onPress={openKit} />
                    </>
                  ) : (
                    <>
                      <Button
                        label={approvingVersionId === selectedVersion.id ? "Se aprobă…" : `Aprobă v${selectedVersion.number}`}
                        color="lime"
                        variant="filled"
                        disabled={selectedVersion.render_status !== "gata" || approvingVersionId !== null || isCorrecting}
                        onPress={() => void approve()}
                      />
                      {selectedVersion.checks?.passed === 13 && selectedVersion.checks.total === 13 ? (
                        <View accessibilityLabel="13 din 13 verificări tehnice trecute" style={styles.exportChip}>
                          <Text style={styles.exportChipText}>✓ Export 13/13</Text>
                        </View>
                      ) : null}
                    </>
                  )}
                </View>
              </View>
            ) : null}
          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.lg,
  },
  backControl: {
    minHeight: 44,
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
    gap: theme.spacing.sm,
  },
  title: {
    color: theme.colors.text,
    fontFamily: theme.fonts.title,
    fontSize: 28,
    lineHeight: 34,
  },
  formatBadge: {
    minHeight: 38,
    alignSelf: "flex-start",
    justifyContent: "center",
    borderRadius: theme.radii.pill,
    paddingHorizontal: theme.spacing.md,
    backgroundColor: "#B39DFF24",
    borderWidth: 1,
    borderColor: "#B39DFF70",
  },
  formatLabel: {
    color: theme.colors.violet,
    fontSize: 14,
    fontWeight: "700",
  },
  versionSection: {
    gap: theme.spacing.sm,
  },
  sectionTitle: {
    color: theme.colors.muted,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  versionPills: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  versionPill: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  versionPillSelected: {
    borderColor: theme.colors.violet,
    backgroundColor: "#B39DFF20",
  },
  authorDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  versionPillText: {
    color: theme.colors.text,
    fontSize: 13,
    fontWeight: "700",
  },
  renderStatus: {
    color: theme.colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  infoCard: {
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  cardHeadingRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
  },
  sectionCard: {
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  cardTitle: {
    color: theme.colors.text,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "800",
  },
  authorTag: {
    minHeight: 30,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radii.pill,
    backgroundColor: "#B39DFF1A",
  },
  authorTagText: {
    color: theme.colors.violet,
    fontSize: 11,
    fontWeight: "800",
  },
  artistTag: {
    backgroundColor: "#C8F73A1A",
  },
  aiTag: {
    backgroundColor: "#B39DFF1A",
  },
  bodyText: {
    color: theme.colors.muted,
    fontSize: 15,
    lineHeight: 22,
  },
  changeList: {
    gap: theme.spacing.sm,
  },
  changeRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: theme.spacing.sm,
  },
  checkmark: {
    color: theme.colors.lime,
    fontSize: 17,
    fontWeight: "900",
    lineHeight: 22,
  },
  expandButton: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  expandText: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: "700",
    flexShrink: 1,
  },
  expandIcon: {
    color: theme.colors.violet,
    fontSize: 22,
    fontWeight: "600",
  },
  keptItem: {
    color: theme.colors.muted,
    fontSize: 14,
    lineHeight: 20,
    paddingLeft: theme.spacing.sm,
  },
  rejectedChanges: {
    gap: theme.spacing.xs,
    padding: theme.spacing.sm,
    borderRadius: theme.radii.sm,
    backgroundColor: "#FF6B6B14",
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.danger,
  },
  rejectedTitle: {
    color: theme.colors.danger,
    fontSize: 13,
    fontWeight: "800",
  },
  rejectedText: {
    color: theme.colors.text,
    fontSize: 14,
    lineHeight: 20,
  },
  interpretedNote: {
    color: theme.colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  tableSubheading: {
    color: theme.colors.muted,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  compositionRow: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  compositionLabel: {
    flex: 1,
    color: theme.colors.text,
    fontSize: 14,
    lineHeight: 20,
  },
  textInput: {
    minHeight: 126,
    color: theme.colors.text,
    fontSize: 16,
    lineHeight: 23,
    padding: theme.spacing.md,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  suggestionBlock: {
    gap: theme.spacing.sm,
  },
  suggestionChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  suggestionChip: {
    minHeight: 44,
    maxWidth: "100%",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.pill,
    borderWidth: 1,
    borderColor: "#B39DFF70",
    backgroundColor: "#B39DFF1A",
  },
  suggestionText: {
    color: theme.colors.violet,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
  },
  rejectionBox: {
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: "#B39DFF70",
    backgroundColor: "#B39DFF12",
  },
  rejectionTitle: {
    color: theme.colors.violet,
    fontSize: 14,
    fontWeight: "800",
  },
  actionErrorBox: {
    gap: theme.spacing.sm,
    padding: theme.spacing.sm,
    borderRadius: theme.radii.sm,
    backgroundColor: "#FF6B6B14",
  },
  errorText: {
    color: theme.colors.danger,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  connectionNote: {
    color: theme.colors.muted,
    fontSize: 13,
    textAlign: "center",
  },
  stateBlock: {
    minHeight: 260,
    justifyContent: "center",
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.md,
  },
  bottomBar: {
    alignItems: "stretch",
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  approvalErrorText: {
    color: theme.colors.danger,
    fontSize: 13,
    lineHeight: 18,
  },
  bottomBarActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  approvedStatus: {
    flex: 1,
    color: theme.colors.lime,
    fontSize: 14,
    fontWeight: "800",
  },
  exportChip: {
    minHeight: 40,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radii.pill,
    backgroundColor: "#C8F73A1A",
    borderWidth: 1,
    borderColor: "#C8F73A70",
  },
  exportChipText: {
    color: theme.colors.lime,
    fontSize: 11,
    fontWeight: "800",
  },
  pressed: {
    opacity: 0.78,
  },
});
