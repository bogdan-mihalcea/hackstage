import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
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
import { Icon } from "@/components/Icon";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Screen } from "@/components/Screen";
import { StateView } from "@/components/StateView";
import { useLot } from "@/hooks/use-lot";
import { useRequireAccess } from "@/hooks/use-require-access";
import {
  formatElementCount,
  formatInterval,
  formatIntervalForVoice,
  formatLabel,
  formatSpokenSeconds,
  kindLabel,
} from "@/lib/format";
import { haptics } from "@/lib/haptics";
import { theme } from "@/theme";

const CORRECTION_POLL_INTERVAL_MS = 2_000;
const CORRECTION_PLACEHOLDER = "Mută versurile sus.";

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
  return error instanceof Error ? error.message : "Serverul a răspuns cu o eroare.";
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

function formatDuration(seconds: number): string {
  const formatted = Number.isInteger(seconds) ? String(seconds) : String(seconds).replace(".", ",");
  return `${formatted} s`;
}

function formatDurationForVoice(seconds: number): string {
  if (seconds === 1) return "o secundă";
  if (Number.isInteger(seconds)) return formatSpokenSeconds(seconds);
  return `${String(seconds).replace(".", ",")} secunde`;
}

function renderStatusLabel(version: Version): string {
  switch (version.render_status) {
    case "in_coada": return "În așteptare";
    case "randare": return "Se montează";
    case "gata": return version.render_ms === null ? "Gata" : `Montat în ${formatDuration(version.render_ms / 1_000)}`;
    case "eroare": return version.message;
  }
}

function renderStatusForVoice(version: Version): string {
  switch (version.render_status) {
    case "in_coada": return "Clipul e în așteptare";
    case "randare": return "Clipul se montează";
    case "gata": return version.render_ms === null ? "Clipul e gata" : `Clipul a fost montat în ${formatDurationForVoice(version.render_ms / 1_000)}`;
    case "eroare": return version.message;
  }
}

function changeForVoice(item: string): string {
  return item.replace(/\s*→\s*/g, " cu ");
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
  const artistVersion = version.author === "artist";
  const authorText = artistVersion ? "corectura ta" : aiMode === "simulat" ? "AI simulat" : "Claude";
  const accent = artistVersion ? theme.colors.artist : theme.colors.ai;
  const label = `v${version.number} · ${authorText}`;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Vezi versiunea ${version.number}, ${artistVersion ? "cu corectura ta" : `propusă de ${authorText}`}.`}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.versionPill,
        selected && styles.versionPillSelected,
        selected && { borderColor: accent },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.authorDot, { backgroundColor: accent }]} />
      <Text style={styles.versionPillText}>{label}</Text>
    </Pressable>
  );
}

function AuthorTag({ artist }: { artist: boolean }) {
  return (
    <View style={[styles.authorTag, artist ? styles.artistTag : styles.aiTag]}>
      <Text style={[styles.authorTagText, { color: artist ? theme.colors.artist : theme.colors.ai }]}>
        {artist ? "Tu" : "Seed"}
      </Text>
    </View>
  );
}

function CompositionRow({ label, chosenBy, accessibilityLabel }: {
  label: string;
  chosenBy: "ai" | "artist";
  accessibilityLabel: string;
}) {
  const author = chosenBy === "artist" ? "Tu ai ales acest element." : "Seed a ales acest element.";
  return (
    <View accessibilityLabel={`${accessibilityLabel}. ${author}`} accessibilityRole="summary" style={styles.compositionRow}>
      <Text style={styles.compositionLabel}>{label}</Text>
      <AuthorTag artist={chosenBy === "artist"} />
    </View>
  );
}

function ExportBadge() {
  return (
    <View accessibilityLabel="Clipul a trecut toate cele 13 verificări tehnice ale Seed." style={styles.exportChip}>
      <Icon name="checkmark" size={14} color={theme.colors.artist} />
      <Text style={styles.exportChipText}>Export 13/13</Text>
    </View>
  );
}

function ClipAction({
  label,
  accessibilityLabel,
  color = "neutral",
  filled = false,
  busy = false,
  disabled = false,
  style,
  onPress,
}: {
  label: string;
  accessibilityLabel: string;
  color?: "artist" | "ai" | "neutral";
  filled?: boolean;
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  onPress: () => void;
}) {
  const accent = color === "artist" ? theme.colors.artist : color === "ai" ? theme.colors.ai : theme.colors.muted;
  const unavailable = busy || disabled;
  const labelColor = unavailable ? theme.colors.muted : filled ? theme.colors.onAccent : accent;
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: busy || disabled }}
      disabled={busy || disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.clipAction,
        style,
        { backgroundColor: filled ? accent : `${accent}1A`, borderColor: filled ? accent : `${accent}73` },
        pressed && !unavailable && styles.pressed,
        unavailable && styles.clipActionDisabled,
      ]}
    >
      <Text style={[styles.clipActionText, { color: labelColor }]}>{label}</Text>
    </Pressable>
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
  const [correctionOpen, setCorrectionOpen] = useState(false);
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
  const insets = useSafeAreaInsets();
  const correctionInputRef = useRef<ComponentRef<typeof TextInput>>(null);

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
          setCorrectionOpen(false);
          setKeptExpanded(false);
          haptics.success();
          scrollRef.current?.scrollTo({ y: 0, animated: true });
          await refetch();
          return;
        }

        if (response.rejected) {
          await SecureStore.deleteItemAsync(pendingKey(pending.variantId)).catch(() => undefined);
          if (!mounted.current) return;
          setPendingCorrection(null);
          setRejection(response.rejected);
          setCorrectionOpen(true);
          haptics.warning();
          return;
        }

        if (mounted.current) setActionError("Nu am primit răspunsul la corectură. Încearcă din nou.");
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
      setCorrectionOpen(true);
      void executeCorrection(pending);
    }).catch((storeError: unknown) => {
      if (active) setActionError(displayError(storeError));
    });
    return () => { active = false; };
  }, [executeCorrection, resolvedVariantId]);

  const applyCorrection = async () => {
    if (!variant || !selectedVersion || !instruction.trim() || isCorrecting || pendingCorrection || activeRequestId.current !== null) return;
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
    } catch {
      setActionError("Nu am putut păstra corectura pe telefon. Încearcă din nou.");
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
      haptics.success();
      if (mounted.current) setLocallyApprovedVersionId(selectedVersion.id);
      void refetch().catch(() => undefined);
      if (mounted.current) openKit();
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
  const changes = selectedVersion?.changes ?? null;
  const canEditCorrection = !isCorrecting && pendingCorrection === null;
  const canCloseCorrection = !isCorrecting && pendingCorrection === null;
  const errorState = selectedVersion?.render_status === "eroare";
  const approvalInProgress = selectedVersion !== null && selectedVersion !== undefined && approvingVersionId === selectedVersion.id;

  const closeCorrection = () => {
    if (!canCloseCorrection) return;
    setCorrectionOpen(false);
  };

  useEffect(() => {
    if (!correctionOpen || isCorrecting || pendingCorrection !== null) return;
    const frame = requestAnimationFrame(() => correctionInputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [correctionOpen, isCorrecting, pendingCorrection]);

  return (
    <Screen contentStyle={styles.screen} edges={["right", "left"]}>
      {!hasAccess ? (
        <StateView kind="loading" label="Verific accesul…" />
      ) : showLoading ? (
        <View accessibilityLabel="Încarc clipul…" style={styles.loadingLayout}>
          <View style={styles.loadingHeader}>
            <View style={styles.skeletonLineLarge} />
            <View style={styles.skeletonLine} />
            <View style={styles.skeletonPlayer} />
            <Text style={styles.loadingLabel}>Încarc clipul…</Text>
          </View>
        </View>
      ) : error && !lot ? (
        <View style={styles.initialError}>
          <StateView kind="error" message={displayError(error)} />
          <Pressable
            accessibilityLabel="Încearcă din nou încărcarea clipului."
            accessibilityRole="button"
            onPress={() => void refetch()}
            style={({ pressed }) => [styles.retryStateButton, pressed && styles.pressed]}
          >
            <Text style={styles.retryStateText}>Încearcă din nou</Text>
          </Pressable>
        </View>
      ) : notFound ? (
        <View style={styles.stateBlock}>
          <StateView kind="empty" message="Clipul nu mai e în lot. Alege alt clip." />
          <Button label="Înapoi la lot" color="neutral" onPress={() => router.back()} />
        </View>
      ) : variant && fragment && lot ? (
        <>
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.scrollContent}
            contentInsetAdjustmentBehavior="automatic"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.header}>
              <Text
                accessibilityLabel={`Fragmentul ${fragment.position}, ${kindLabel(fragment.kind)}, ${formatIntervalForVoice(fragment.start, fragment.end)}.`}
                style={styles.title}
              >{`Fragmentul ${fragment.position} · ${formatInterval(fragment.start, fragment.end)}`}</Text>
              <View style={styles.formatBadge}>
                <Text accessibilityLabel={`${formatLabel(variant.format)}, fragmentul ${fragment.position}, ${formatIntervalForVoice(fragment.start, fragment.end)}.`} style={styles.formatLabel}>
                  {formatLabel(variant.format)}
                </Text>
              </View>
            </View>

            {versions.length > 0 ? (
              <View style={styles.versionSection}>
                <Text style={styles.sectionTitle}>Versiuni</Text>
                <ScrollView
                  contentContainerStyle={styles.versionPills}
                  decelerationRate="fast"
                  horizontal
                  showsHorizontalScrollIndicator={false}
                >
                  {versions.map((version) => (
                    <VersionPill
                      aiMode={lot.batch.ai_mode}
                      key={version.id}
                      onPress={() => {
                        if (selectedVersion?.id !== version.id) haptics.selection();
                        setKeptExpanded(false);
                        setSelectedVersionId(version.id);
                      }}
                      selected={selectedVersion?.id === version.id}
                      version={version}
                    />
                  ))}
                </ScrollView>
              </View>
            ) : null}

            {selectedVersion ? (
              <>
                {/* The correction result is the moment the artist looks for: it sits above the player. */}
                {changes ? (
                  <View style={styles.sectionBlock}>
                    <Text style={styles.cardTitle}>Ce am înțeles</Text>
                    <Text style={styles.bodyText}>{changes.summary}</Text>
                    {changes.changed.length > 0 ? (
                      <View style={styles.changeList}>
                        {changes.changed.map((item, index) => (
                          <View accessibilityLabel={`Am schimbat ${changeForVoice(item)}.`} key={`changed-${index}`} style={styles.changeRow}>
                            <Icon name="checkmark" size={18} color={theme.colors.artist} />
                            <Text style={[styles.bodyText, styles.changeText]}>{item}</Text>
                          </View>
                        ))}
                      </View>
                    ) : null}
                    {changes.kept.length > 0 ? (
                      <>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={keptExpanded
                            ? "Ascunde lista elementelor păstrate."
                            : `Arată ce a rămas neschimbat. ${formatElementCount(changes.kept.length)}.`}
                          accessibilityState={{ expanded: keptExpanded }}
                          onPress={() => setKeptExpanded((value) => !value)}
                          style={({ pressed }) => [styles.expandButton, pressed && styles.pressed]}
                        >
                          <Text style={styles.expandText}>Am păstrat {formatElementCount(changes.kept.length)}</Text>
                          <Icon name={keptExpanded ? "chevron.up" : "chevron.down"} size={20} color={theme.colors.ai} />
                        </Pressable>
                        {keptExpanded ? changes.kept.map((item, index) => (
                          <Text key={`kept-${index}`} style={styles.keptItem}>· {item}</Text>
                        )) : null}
                      </>
                    ) : null}
                    {changes.rejected.length > 0 ? (
                      <View style={styles.rejectedChanges}>
                        <Text style={styles.rejectedTitle}>Ce nu am putut schimba</Text>
                        {changes.rejected.map((item, index) => <Text key={`rejected-${index}`} style={styles.rejectedText}>· {item}</Text>)}
                      </View>
                    ) : null}
                    <Text style={styles.interpretedNote}>Cerere interpretată de {changes.mode === "simulat" ? "AI simulat" : "Claude"}.</Text>
                    {changes.mode === "simulat" ? <Text style={styles.interpretedNote}>AI simulat folosește reguli simple pentru corecturi.</Text> : null}
                  </View>
                ) : null}
                <ClipPlayer
                  aiLabel={selectedVersion.plan.ai_label}
                  accentColor={theme.colors.artist}
                  accessibilityLabel={`Clipul ${formatLabel(variant.format)}, versiunea ${selectedVersion.number}.`}
                  loadingLabel={selectedVersion.render_status === "in_coada"
                    ? "În așteptare"
                    : selectedVersion.render_status === "randare"
                      ? "Se montează clipul…"
                      : undefined}
                  posterUrl={selectedVersion.poster_url}
                  videoUrl={selectedVersion.video_url}
                />
                <Text
                  accessibilityLabel={`Versiunea ${selectedVersion.number}. ${renderStatusForVoice(selectedVersion)}.`}
                  accessibilityLiveRegion="polite"
                  style={[styles.renderStatus, errorState && styles.errorText]}
                >{`v${selectedVersion.number} · ${renderStatusLabel(selectedVersion)}`}</Text>
                <View style={styles.aiLabel}>
                  <Text style={styles.aiLabelText}>{selectedVersion.plan.ai_label}</Text>
                </View>
                <View style={styles.infoBlock}>
                  <View style={styles.cardHeadingRow}>
                    <Text style={styles.cardTitle}>De ce tocmai aici?</Text>
                    <View style={styles.authorTag}>
                      <Text style={styles.authorTagText}>{lot.batch.ai_mode === "simulat" ? "AI simulat" : "Claude"}</Text>
                    </View>
                  </View>
                  <Text style={styles.bodyText}>{fragment.reason}</Text>
                </View>

                <View style={styles.sectionBlock}>
                  <Text style={styles.cardTitle}>Montajul</Text>
                  <Text style={styles.tableSubheading}>Cadre</Text>
                  {selectedVersion.plan.shots.map((shot, index) => (
                    <CompositionRow
                      accessibilityLabel={`Cadrul ${index + 1}, ${shot.label}, ${formatDurationForVoice(shot.duration)}`}
                      chosenBy={shot.chosen_by}
                      key={shot.id}
                      label={`Cadrul ${index + 1} · ${shot.label} · ${formatDuration(shot.duration)}`}
                    />
                  ))}
                  {selectedVersion.plan.texts.length > 0 ? <Text style={styles.tableSubheading}>Texte</Text> : null}
                  {selectedVersion.plan.texts.map((item: PlanText) => (
                    <CompositionRow
                      accessibilityLabel={`Textul „${item.text}” apare ${item.position}.`}
                      chosenBy={item.chosen_by}
                      key={item.id}
                      label={`„${item.text}” · ${item.position}`}
                    />
                  ))}
                </View>
              </>
            ) : (
              <Text style={styles.bodyText}>{versions.length > 0 ? "Versiunea nu e disponibilă. Alege altă versiune." : "Clipul nu e disponibil. Revino la lot."}</Text>
            )}

            {error && lot ? <Text style={styles.connectionNote}>Nu pot actualiza clipul. Verifică internetul.</Text> : null}
          </ScrollView>

          {selectedVersion ? (
            <View style={[styles.bottomBar, { paddingBottom: insets.bottom + theme.spacing.sm }]}>
              {approvalError ? <Text accessibilityRole="alert" style={styles.approvalErrorText}>{approvalError}</Text> : null}
              {isApproved ? (
                <View style={styles.approvedActions}>
                  <Text accessibilityLabel={`Ai aprobat versiunea ${selectedVersion.number}.`} accessibilityLiveRegion="polite" style={styles.approvedStatus}>v{selectedVersion.number} · Aprobată</Text>
                  <Button
                    accessibilityLabel="Vezi kitul de fan pentru versiunea aprobată."
                    color="fan"
                    label="Vezi kitul"
                    onPress={openKit}
                  />
                </View>
              ) : approvalInProgress ? (
                <ClipAction
                  accessibilityLabel={`Se aprobă versiunea ${selectedVersion.number}.`}
                  busy
                  color="artist"
                  filled
                  label="Se aprobă…"
                  onPress={() => undefined}
                />
              ) : selectedVersion.render_status === "gata" ? (
                <View style={styles.bottomBarActions}>
                  <ClipAction
                    accessibilityLabel={`Cere o corectură pentru versiunea ${selectedVersion.number}.`}
                    label="Corectează"
                    style={styles.clipActionInRow}
                    color="ai"
                    disabled={isCorrecting || pendingCorrection !== null}
                    onPress={() => { setCorrectionOpen(true); setActionError(null); }}
                  />
                  <ClipAction
                    label={`Aprobă v${selectedVersion.number}`}
                    accessibilityLabel={`Aprobă versiunea ${selectedVersion.number} și creează kitul de fan.`}
                    style={styles.clipActionInRow}
                    color="artist"
                    filled
                    disabled={isCorrecting || pendingCorrection !== null}
                    onPress={() => void approve()}
                  />
                </View>
              ) : (
                <View style={styles.bottomBarActions}>
                  <Text style={[styles.bottomState, errorState && styles.errorText]}>{renderStatusLabel(selectedVersion)}</Text>
                  <ClipAction
                    label={pendingCorrection ? (isCorrecting ? "Citesc cererea…" : "Corectură în curs") : "Corectează"}
                    accessibilityLabel={pendingCorrection
                      ? "Corectura este încă în curs."
                      : `Cere o corectură pentru versiunea ${selectedVersion.number}.`}
                    color="ai"
                    disabled={isCorrecting || pendingCorrection !== null}
                    onPress={() => { setCorrectionOpen(true); setActionError(null); }}
                  />
                </View>
              )}
              {!isApproved && selectedVersion.checks?.passed === 13 && selectedVersion.checks.total === 13 ? <ExportBadge /> : null}
            </View>
          ) : null}
        </>
      ) : null}

      <Modal
        animationType="slide"
        onRequestClose={closeCorrection}
        presentationStyle="pageSheet"
        visible={correctionOpen}
      >
        <Screen contentStyle={styles.sheetScreen} edges={["top", "bottom"]}>
          <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.flex}>
            <View style={styles.sheetLayout}>
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>Corectură</Text>
                <Pressable
                  accessibilityLabel="Renunță la corectură și revino la clip."
                  accessibilityRole="button"
                  accessibilityState={{ disabled: !canCloseCorrection }}
                  disabled={!canCloseCorrection}
                  onPress={closeCorrection}
                  style={({ pressed }) => [styles.dismissButton, pressed && styles.pressed, !canCloseCorrection && styles.disabled]}
                >
                  <Text style={styles.dismissText}>Renunță</Text>
                </Pressable>
              </View>
              <Text style={styles.sheetQuestion}>Ce vrei să schimbi la v{selectedVersion?.number}?</Text>
              <ScrollView
                contentContainerStyle={styles.sheetScrollContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <TextInput
                  accessibilityLabel={`Scrie ce vrei să schimbi la versiunea ${selectedVersion?.number}.`}
                  autoCapitalize="sentences"
                  autoCorrect={false}
                  editable={canEditCorrection}
                  multiline
                  onChangeText={(value) => { setInstruction(value); setRejection(null); setActionError(null); }}
                  placeholder={CORRECTION_PLACEHOLDER}
                  placeholderTextColor={theme.colors.muted}
                  ref={correctionInputRef}
                  returnKeyType="default"
                  spellCheck={false}
                  textAlignVertical="top"
                  value={instruction}
                  style={[styles.textInput, !canEditCorrection && styles.disabledField]}
                />
                {selectedVersion && selectedVersion.suggestions.length > 0 ? (
                  <View style={styles.suggestionBlock}>
                    <Text style={styles.tableSubheading}>Poți încerca</Text>
                    <View style={styles.suggestionChips}>
                      {selectedVersion.suggestions.map((suggestion, index) => (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Completează cererea cu „${suggestion}”.`}
                          accessibilityState={{ disabled: !canEditCorrection }}
                          disabled={!canEditCorrection}
                          key={`${suggestion}-${index}`}
                          onPress={() => { setInstruction(suggestion); setRejection(null); setActionError(null); }}
                          style={({ pressed }) => [styles.suggestionChip, pressed && styles.pressed, !canEditCorrection && styles.disabled]}
                        >
                          <Text style={styles.suggestionText}>{suggestion}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ) : null}
                <Text style={styles.interpretedNote}>
                  {selectedVersion ? `Corectura se salvează într-o versiune nouă. Păstrezi și v${selectedVersion.number}.` : "Corectura se salvează într-o versiune nouă."}
                </Text>

                {rejection ? (
                  <View style={styles.rejectionBox}>
                    <Text style={styles.rejectionTitle}>Clipul a rămas la fel</Text>
                    <Text style={styles.bodyText}>{rejection.summary}</Text>
                    {rejection.reasons.map((reason, index) => <Text key={`reason-${index}`} style={styles.bodyText}>· {reason}</Text>)}
                    <Text style={styles.bodyText}>Încearcă o altă corectură.</Text>
                    <Text style={styles.interpretedNote}>Cerere interpretată de {rejection.mode === "simulat" ? "AI simulat" : "Claude"}.</Text>
                    {rejection.mode === "simulat" ? <Text style={styles.interpretedNote}>AI simulat folosește reguli simple pentru corecturi.</Text> : null}
                  </View>
                ) : null}
                {actionError ? (
                  <View style={styles.actionErrorBox}>
                    <Text accessibilityRole="alert" style={styles.errorText}>{actionError}</Text>
                    {pendingCorrection ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Trimite din nou aceeași corectură."
                        accessibilityState={{ disabled: isCorrecting }}
                        disabled={isCorrecting}
                        onPress={retryCorrection}
                        style={({ pressed }) => [styles.retryCorrectionButton, pressed && styles.pressed, isCorrecting && styles.disabled]}
                      >
                        <Text style={styles.retryCorrectionText}>Încearcă din nou</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
              </ScrollView>
              <View style={styles.sheetAction}>
                <ClipAction
                  accessibilityLabel={selectedVersion
                    ? `Aplică această corectură versiunii ${selectedVersion.number}.`
                    : "Aplică această corectură."}
                  label={isCorrecting ? "Citesc cererea…" : "Aplică corectura"}
                  color="ai"
                  filled
                  disabled={isCorrecting || pendingCorrection !== null || !instruction.trim() || !selectedVersion}
                  onPress={() => void applyCorrection()}
                />
              </View>
            </View>
          </KeyboardAvoidingView>
        </Screen>
      </Modal>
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
    gap: theme.spacing.lg,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.xl,
  },
  header: {
    gap: theme.spacing.sm,
  },
  title: {
    ...theme.type.title,
    color: theme.colors.text,
    fontSize: 22,
    lineHeight: 30,
  },
  formatBadge: {
    minHeight: 40,
    alignSelf: "flex-start",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.raised,
    borderWidth: 1,
    borderColor: theme.colors.ai,
  },
  formatLabel: {
    ...theme.type.overline,
    color: theme.colors.ai,
  },
  versionSection: {
    gap: theme.spacing.sm,
  },
  sectionTitle: {
    ...theme.type.overline,
    color: theme.colors.muted,
  },
  versionPills: {
    gap: theme.spacing.sm,
    paddingRight: theme.spacing.md,
  },
  versionPill: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  versionPillSelected: {
    backgroundColor: theme.colors.raised,
  },
  authorDot: {
    width: 10,
    height: 10,
    borderRadius: theme.radii.pill,
  },
  versionPillText: {
    color: theme.colors.text,
    fontFamily: theme.fonts.emphasis,
    fontSize: 14,
  },
  renderStatus: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    lineHeight: 20,
  },
  aiLabel: {
    alignSelf: "flex-start",
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.raised,
    borderWidth: 1,
    borderColor: theme.colors.ai,
  },
  aiLabelText: {
    ...theme.type.overline,
    color: theme.colors.ai,
  },
  infoBlock: {
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: theme.colors.border,
  },
  cardHeadingRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
  },
  sectionBlock: {
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.studioBorder,
  },
  cardTitle: {
    ...theme.type.heading,
    color: theme.colors.text,
  },
  authorTag: {
    minHeight: 32,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.raised,
  },
  authorTagText: {
    ...theme.type.overline,
    color: theme.colors.ai,
  },
  artistTag: {
    backgroundColor: theme.colors.raised,
  },
  aiTag: {
    backgroundColor: theme.colors.raised,
  },
  bodyText: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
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
  changeText: {
    flex: 1,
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
    fontFamily: theme.fonts.emphasis,
    fontSize: 14,
    flexShrink: 1,
  },
  keptItem: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    lineHeight: 20,
    paddingLeft: theme.spacing.sm,
  },
  rejectedChanges: {
    gap: theme.spacing.xs,
    padding: theme.spacing.md,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.raised,
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.danger,
  },
  rejectedTitle: {
    color: theme.colors.danger,
    fontFamily: theme.fonts.emphasis,
    fontSize: 14,
  },
  rejectedText: {
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    lineHeight: 20,
  },
  interpretedNote: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  tableSubheading: {
    ...theme.type.overline,
    color: theme.colors.muted,
  },
  compositionRow: {
    minHeight: 48,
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
    fontFamily: theme.fonts.body,
    fontSize: 14,
    lineHeight: 20,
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
    borderColor: theme.colors.ai,
    backgroundColor: theme.colors.raised,
  },
  suggestionText: {
    color: theme.colors.ai,
    fontFamily: theme.fonts.emphasis,
    fontSize: 14,
    lineHeight: 20,
  },
  textInput: {
    minHeight: 126,
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: 16,
    lineHeight: 23,
    padding: theme.spacing.md,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  disabledField: {
    opacity: 0.65,
  },
  rejectionBox: {
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.ai,
    backgroundColor: theme.colors.raised,
  },
  rejectionTitle: {
    color: theme.colors.ai,
    fontFamily: theme.fonts.emphasis,
    fontSize: 16,
  },
  actionErrorBox: {
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.raised,
  },
  errorText: {
    color: theme.colors.danger,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    lineHeight: 20,
  },
  connectionNote: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 13,
    textAlign: "center",
  },
  stateBlock: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.md,
  },
  initialError: {
    flex: 1,
  },
  retryStateButton: {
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
  retryStateText: {
    color: theme.colors.text,
    fontFamily: theme.fonts.emphasis,
    fontSize: 15,
  },
  bottomBar: {
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.colors.border,
    backgroundColor: theme.colors.raised,
  },
  approvalErrorText: {
    color: theme.colors.danger,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    lineHeight: 20,
  },
  bottomBarActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
  },
  approvedActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: theme.spacing.sm,
  },
  approvedStatus: {
    flex: 1,
    color: theme.colors.artist,
    fontFamily: theme.fonts.emphasis,
    fontSize: 15,
  },
  bottomState: {
    flex: 1,
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 14,
  },
  exportChip: {
    minHeight: 36,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.xs,
    paddingHorizontal: theme.spacing.sm,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.artist,
  },
  exportChipText: {
    color: theme.colors.artist,
    fontFamily: theme.fonts.emphasis,
    fontSize: 12,
  },
  clipAction: {
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: theme.spacing.sm,
    borderWidth: 1,
    borderRadius: theme.radii.pill,
  },
  clipActionInRow: {
    flex: 1,
    minWidth: 0,
  },
  clipActionDisabled: {
    backgroundColor: theme.colors.raised,
    borderColor: theme.colors.border,
  },
  clipActionText: {
    ...theme.type.label,
    textAlign: "center",
  },
  loadingLayout: {
    flex: 1,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.md,
  },
  loadingHeader: {
    gap: theme.spacing.md,
  },
  skeletonLineLarge: {
    width: "75%",
    height: 34,
    borderRadius: theme.radii.sm,
    backgroundColor: theme.colors.surface,
  },
  skeletonLine: {
    width: "42%",
    height: 16,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.surface,
  },
  skeletonPlayer: {
    alignSelf: "center",
    width: "72%",
    aspectRatio: 9 / 16,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
  },
  loadingLabel: {
    alignSelf: "center",
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 14,
  },
  sheetScreen: {
    flex: 1,
    paddingHorizontal: 0,
    paddingVertical: 0,
    backgroundColor: theme.colors.background,
  },
  sheetLayout: {
    flex: 1,
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.sm,
  },
  sheetHeader: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sheetTitle: {
    ...theme.type.heading,
    flexShrink: 1,
    color: theme.colors.text,
  },
  dismissButton: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.sm,
  },
  dismissText: {
    color: theme.colors.ai,
    fontFamily: theme.fonts.emphasis,
    fontSize: 15,
  },
  sheetQuestion: {
    ...theme.type.heading,
    color: theme.colors.text,
  },
  sheetScrollContent: {
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.md,
  },
  sheetAction: {
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.colors.border,
  },
  retryCorrectionButton: {
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: theme.spacing.md,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.raised,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  retryCorrectionText: {
    color: theme.colors.text,
    fontFamily: theme.fonts.emphasis,
    fontSize: 15,
  },
  pressed: {
    opacity: 0.76,
  },
  disabled: {
    opacity: 0.5,
  },
});
