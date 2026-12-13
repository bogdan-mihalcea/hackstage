import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, ScrollView, StyleSheet, Text, View } from "react-native";
import * as Crypto from "expo-crypto";
import { File, Paths } from "expo-file-system";
import { CameraType, launchCameraAsync, launchImageLibraryAsync, type ImagePickerAsset } from "expo-image-picker";
import { useKeepAwake } from "expo-keep-awake";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";

import { api } from "@/api";
import { getFanKey } from "@/api/fan-key";
import { clearAccess } from "@/api/access";
import { ApiRequestError } from "@/api/http";
import { getApiOrigin } from "@/api/server";
import { getCurrentSource } from "@/api/source";
import type { FanClipSource } from "@/api/types";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/Screen";
import { canPreviewSong, SongPreview, type SongPreviewHandle } from "@/components/SongPreview";
import { CaptureStatus } from "@/fan/capture-ui";
import { FilmingAction, filmingColors, filmingStyles } from "@/fan/filming-ui";
import { FootagePreview } from "@/fan/FootagePreview";
import { recallKit } from "@/fan/kit-session";
import {
  clearPendingClip,
  readPendingClip,
  savePendingClip,
  updatePendingClipId,
  type PendingFanClip,
} from "@/fan/pending-clip";
import { useRequireAccess } from "@/hooks/use-require-access";
import { useReturnToInvitation } from "@/hooks/use-return-to-invitation";
import { fanFilmingPrompt } from "@/lib/fan-copy";
import { theme } from "@/theme";

const SYSTEM_CAMERA_BUTTON = false; // Enable only after testing on an iPhone build without microphone permission.
const UPLOAD_RETRY_INTERVAL_MS = 2_000;
const MISSING_LOCAL_FILE = "Nu mai găsesc filmarea pe telefon. Alege altă filmare.";
const headerOptions = {
  title: "Filmare",
  headerTransparent: false,
  headerStyle: { backgroundColor: filmingColors.background },
  headerTitleStyle: { fontSize: 17, fontWeight: "600" },
} as const;
const PENDING_ERRORS: Record<string, string> = {
  "Invalid pending fan clip identity.": "Nu pot continua cu această invitație. Deschide-o din nou.",
  "The selected video must be a local file.": "Filmarea nu e disponibilă pe telefon. Alege o altă filmare.",
  "A pending fan clip already exists for this kit.": "Ai deja o filmare în lucru. Redeschide invitația.",
  "Invalid pending fan clip record.": "Nu pot pregăti filmarea. Alege-o din nou.",
  "Invalid fan clip id.": "Nu pot găsi clipul. Redeschide invitația.",
  "Cererea salvată nu mai există pe telefon.": "Nu mai găsesc filmarea. Alege altă filmare.",
  "Filmarea salvată nu mai există pe telefon.": "Nu mai găsesc filmarea. Alege altă filmare.",
  "Nu pot deschide această pagină. Revino la ecranul anterior.": "Nu pot deschide această pagină. Revino la ecranul anterior.",
  "Nu mă pot conecta la Seed. Redeschide aplicația.": "Nu mă pot conecta la Seed. Redeschide aplicația.",
  "Nu pot trimite filmarea. Alege-o din nou.": "Nu pot trimite filmarea. Alege-o din nou.",
  "Trimiterea s-a oprit. Încearcă din nou.": "Trimiterea s-a oprit. Încearcă din nou.",
};

type ScreenState = "loading" | "alege" | "previzualizare" | "trimit" | "retea" | "refuzata";

interface SelectedFootage {
  asset: ImagePickerAsset;
  durationMs: number;
  source: FanClipSource;
  sequence: number;
}

function secondsValue(seconds: number): string {
  const value = Number.isInteger(seconds) ? String(seconds) : String(seconds).replace(".", ",");
  return value;
}

function secondsLabel(seconds: number): string {
  return `${secondsValue(seconds)} s`;
}

function errorText(error: unknown): string {
  if (error instanceof ApiRequestError) return error.message;
  if (error instanceof Error && PENDING_ERRORS[error.message]) return PENDING_ERRORS[error.message];
  return "Nu pot folosi filmarea. Alege alta.";
}

function isAccessError(error: unknown): boolean {
  return error instanceof ApiRequestError && error.kind === "access";
}

function isNetworkError(error: unknown): error is ApiRequestError {
  return error instanceof ApiRequestError && error.kind === "network";
}

function deletePickerCopy(uri: string) {
  const cachedFile = new File(uri);
  const cacheDirectory = Paths.cache.uri.replace(/\/$/, "") + "/";
  if (cachedFile.uri.startsWith(cacheDirectory) && cachedFile.exists) cachedFile.delete();
}

function BusyKeepAwake() {
  useKeepAwake("fan-clip-upload-wait");
  return null;
}

function CancelToolbar({ onCancel, screenState }: { onCancel: () => void; screenState: ScreenState }) {
  return (
    <Stack.Toolbar placement="left">
      <Stack.Toolbar.Button
        accessibilityLabel={screenState === "alege" || screenState === "previzualizare"
          ? "Renunță și revino la invitație"
          : "Renunță la clip și revino la invitație"}
        onPress={onCancel}
      >
        Renunță
      </Stack.Toolbar.Button>
    </Stack.Toolbar>
  );
}

export default function FanFilmingScreen() {
  const { token: tokenParam } = useLocalSearchParams<{ token?: string | string[] }>();
  const token = Array.isArray(tokenParam) ? tokenParam[0] ?? "" : tokenParam ?? "";
  const router = useRouter();
  const closeToInvitation = useReturnToInvitation(token);
  const hasAccess = useRequireAccess();
  const openedKit = token ? recallKit(token) : null;
  const kit = openedKit?.kit ?? null;
  const songPreview = useRef<SongPreviewHandle>(null);
  const [screenState, setScreenState] = useState<ScreenState>("loading");
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [durationNote, setDurationNote] = useState<string | null>(null);
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectedFootage, setSelectedFootage] = useState<SelectedFootage | null>(null);
  const mountedRef = useRef(false);
  const accessRedirectedRef = useRef(false);
  const loadedTokenRef = useRef("");
  const flowRunningRef = useRef(false);
  const flowSequenceRef = useRef(0);
  const selectionSequenceRef = useRef(0);
  const submittingRef = useRef(false);
  const uploadControllerRef = useRef<AbortController | null>(null);
  const pendingRef = useRef<PendingFanClip | null>(null);
  const foregroundRef = useRef(AppState.currentState === "active");
  const foregroundWaitersRef = useRef(new Set<() => void>());
  const source = getCurrentSource();
  const origin = getApiOrigin();
  const isSample = source === "fixtures";
  const isChoosing = screenState === "alege";

  const redirectForAccess = useCallback(() => {
    if (accessRedirectedRef.current) return;
    accessRedirectedRef.current = true;
    void clearAccess()
      .catch(() => undefined)
      .then(() => router.replace({ pathname: "/acces", params: { motiv: "respins" } }));
  }, [router]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      flowSequenceRef.current += 1;
      uploadControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (hasAccess && !kit && token) {
      router.replace({ pathname: "/fan/kit/[token]", params: { token } } as never);
    }
  }, [hasAccess, kit, router, token]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      const active = nextState === "active";
      foregroundRef.current = active;
      if (active) {
        for (const resolve of foregroundWaitersRef.current) resolve();
        foregroundWaitersRef.current.clear();
      }
    });
    return () => subscription.remove();
  }, []);

  const waitForForeground = useCallback((sequence: number): Promise<void> => {
    if (!mountedRef.current || sequence !== flowSequenceRef.current || foregroundRef.current) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const done = () => resolve();
      foregroundWaitersRef.current.add(done);
    });
  }, []);

  const runClipFlow = useCallback(async (initialRecord: PendingFanClip) => {
    if (flowRunningRef.current) return;
    flowRunningRef.current = true;
    const sequence = ++flowSequenceRef.current;
    let record = initialRecord;

    try {
      while (mountedRef.current && sequence === flowSequenceRef.current) {
        await waitForForeground(sequence);
        if (!mountedRef.current || sequence !== flowSequenceRef.current) return;

        if (record.fanClipId === null) {
          setScreenState("trimit");
          setProgress(0);
          setErrorMessage(null);
          const controller = new AbortController();
          uploadControllerRef.current = controller;
          try {
            const fanKey = await getFanKey();
            const response = await api.createFanClip(
              record.token,
              {
                video: { uri: record.fileUri, name: record.fileName, type: record.mimeType },
                duration_ms: record.durationMs,
                audio_offset_ms: record.audioOffsetMs,
                source: record.source,
                request_id: record.requestId,
              },
              fanKey,
              setProgress,
              controller.signal,
            );
            if (!mountedRef.current || sequence !== flowSequenceRef.current) return;
            if (response.fan_clip_id !== null) {
              const updated = await updatePendingClipId(token, response.fan_clip_id);
              if (!mountedRef.current || sequence !== flowSequenceRef.current) return;
              if (!updated) throw new Error("Cererea salvată nu mai există pe telefon.");
              record = updated;
              pendingRef.current = updated;
              continue;
            }
          } catch (error: unknown) {
            if (!mountedRef.current || sequence !== flowSequenceRef.current || controller.signal.aborted) return;
            if (isAccessError(error)) {
              redirectForAccess();
            } else if (error instanceof ApiRequestError && error.status === 401) {
              setErrorMessage("Serverul a refuzat trimiterea. Filmarea e pe telefon. Poți încerca din nou.");
              setScreenState("retea");
            } else if (isNetworkError(error)) {
              if (error.message === MISSING_LOCAL_FILE) {
                setErrorMessage(MISSING_LOCAL_FILE);
                setScreenState("refuzata");
              } else {
                setErrorMessage("S-a întrerupt conexiunea. Filmarea e pe telefon.\nVerifică internetul și încearcă din nou.");
                setScreenState("retea");
              }
            } else {
              setErrorMessage(errorText(error));
              setScreenState("refuzata");
            }
            return;
          } finally {
            if (uploadControllerRef.current === controller) uploadControllerRef.current = null;
          }
        } else {
          router.replace({
            pathname: "/fan/clip/[id]",
            params: {
              id: String(record.fanClipId),
              token,
              ...(initialRecord.fanClipId === null ? { upload: "nou" } : {}),
            },
          });
          return;
        }

        await new Promise<void>((resolve) => setTimeout(resolve, UPLOAD_RETRY_INTERVAL_MS));
      }
    } finally {
      flowRunningRef.current = false;
    }
  }, [redirectForAccess, router, token, waitForForeground]);

  useEffect(() => {
    if (!hasAccess || !kit || !token || loadedTokenRef.current === token) return;
    loadedTokenRef.current = token;
    let active = true;
    void readPendingClip(token).then((record) => {
      if (!active || !mountedRef.current) return;
      if (record) {
        pendingRef.current = record;
        void runClipFlow(record);
      } else {
        setScreenState("alege");
      }
    }).catch((error: unknown) => {
      if (active && mountedRef.current) {
        setErrorMessage(errorText(error));
        setScreenState("alege");
      }
    });
    return () => { active = false; };
  }, [hasAccess, kit, runClipFlow, token]);

  const previewAsset = (asset: ImagePickerAsset, source: FanClipSource, sequence: number) => {
    const minMs = Math.round((kit?.limits.min_seconds ?? 3) * 1_000);
    const maxSeconds = kit?.limits.max_seconds ?? 8;
    const maxMs = Math.round(maxSeconds * 1_000);
    if (typeof asset.duration !== "number" || !Number.isFinite(asset.duration) || asset.duration <= 0) {
      setErrorMessage("Nu pot verifica durata. Alege altă filmare.");
      return;
    }
    const durationMs = Math.round(asset.duration);
    if (durationMs < minMs) {
      setErrorMessage(`Filmarea e prea scurtă. Alege una de cel puțin ${secondsLabel(kit?.limits.min_seconds ?? 3)}.`);
      return;
    }
    const longNote = durationMs > maxMs
      ? `Filmarea e mai lungă. Folosim primele ${secondsLabel(maxSeconds)}.`
      : null;
    setErrorMessage(null);
    setDurationNote(longNote);
    setSelectedFootage({ asset, durationMs, source, sequence });
    setScreenState("previzualizare");
  };

  const submitAsset = async () => {
    if (!selectedFootage || isSelecting || submittingRef.current || flowRunningRef.current) return;
    const { asset, durationMs, source } = selectedFootage;
    const selectionSequence = selectionSequenceRef.current;
    const extension = asset.fileName?.split(".").pop()?.toLowerCase() ?? asset.uri.split("?")[0]?.split(".").pop()?.toLowerCase();
    const mimeType = asset.mimeType || (extension === "mov" ? "video/quicktime" : "video/mp4");
    const requestId = Crypto.randomUUID();
    const sourceFileName = asset.fileName || `filmare.${extension === "mov" ? "mov" : "mp4"}`;

    submittingRef.current = true;
    setErrorMessage(null);
    setProgress(0);
    setScreenState("trimit");
    try {
      const record = await savePendingClip({
        token,
        requestId,
        sourceUri: asset.uri,
        fileName: sourceFileName,
        mimeType,
        durationMs,
        audioOffsetMs: 0,
        source,
      });
      try {
        deletePickerCopy(asset.uri);
      } catch (error: unknown) {
        await clearPendingClip(token);
        throw error;
      }
      if (selectionSequence !== selectionSequenceRef.current) {
        await clearPendingClip(token);
        return;
      }
      pendingRef.current = record;
      setSelectedFootage(null);
      void runClipFlow(record);
    } catch (error: unknown) {
      if (selectionSequence === selectionSequenceRef.current && mountedRef.current) {
        setErrorMessage(errorText(error));
        setScreenState("previzualizare");
      }
    } finally {
      submittingRef.current = false;
    }
  };

  const chooseFromGallery = async () => {
    if (isSelecting || submittingRef.current || flowRunningRef.current || !kit) return;
    const sequence = ++selectionSequenceRef.current;
    songPreview.current?.pause();
    setIsSelecting(true);
    setErrorMessage(null);
    try {
      const result = await launchImageLibraryAsync({
        mediaTypes: ["videos"],
        allowsMultipleSelection: false,
        allowsEditing: true,
        videoMaxDuration: kit.limits.max_seconds,
      });
      if (result.canceled || sequence !== selectionSequenceRef.current) return;
      const asset = result.assets[0];
      if (!asset) return;
      previewAsset(asset, "fisier", sequence);
    } catch (error: unknown) {
      if (sequence === selectionSequenceRef.current) setErrorMessage("Nu pot deschide Poze. Încearcă din nou.");
    } finally {
      if (sequence === selectionSequenceRef.current && mountedRef.current) setIsSelecting(false);
    }
  };

  const chooseWithCamera = async () => {
    if (!SYSTEM_CAMERA_BUTTON || isSelecting || flowRunningRef.current || !kit) return;
    const sequence = ++selectionSequenceRef.current;
    songPreview.current?.pause();
    setIsSelecting(true);
    setErrorMessage(null);
    try {
      const result = await launchCameraAsync({
        mediaTypes: ["videos"],
        allowsEditing: false,
        videoMaxDuration: kit.limits.max_seconds,
        cameraType: CameraType.back,
      });
      if (result.canceled || sequence !== selectionSequenceRef.current) return;
      const asset = result.assets[0];
      if (!asset) return;
      previewAsset(asset, "camera", sequence);
    } catch (error: unknown) {
      if (sequence === selectionSequenceRef.current) setErrorMessage("Nu pot deschide camera. Alege o filmare din Poze.");
    } finally {
      if (sequence === selectionSequenceRef.current && mountedRef.current) setIsSelecting(false);
    }
  };

  const retryUpload = () => {
    const record = pendingRef.current;
    if (!record) return;
    void runClipFlow(record);
  };

  const chooseAnother = async () => {
    try {
      await clearPendingClip(token);
      pendingRef.current = null;
      setDurationNote(null);
      setErrorMessage(null);
      setScreenState("alege");
    } catch (error: unknown) {
      setErrorMessage(errorText(error));
    }
  };

  const cancel = async () => {
    songPreview.current?.pause();
    flowSequenceRef.current += 1;
    selectionSequenceRef.current += 1;
    setSelectedFootage(null);
    uploadControllerRef.current?.abort();
    try {
      await clearPendingClip(token);
    } catch {
      // The invitation remains reachable if local cleanup fails.
    }
    pendingRef.current = null;
    closeToInvitation();
  };

  if (!hasAccess || !kit) {
    return (
      <Screen contentStyle={filmingStyles.screen}>
        <Stack.Screen options={headerOptions} />
        <CancelToolbar onCancel={() => void cancel()} screenState={screenState} />
        <View style={styles.center}><CaptureStatus title="Verific invitația…" /></View>
      </Screen>
    );
  }

  const showPreview = screenState === "previzualizare" && selectedFootage;

  return (
    <Screen contentStyle={filmingStyles.screen}>
      <Stack.Screen options={headerOptions} />
      {screenState === "trimit" && <BusyKeepAwake />}

      <ScrollView
        contentContainerStyle={[
          styles.content,
          (isChoosing || screenState === "previzualizare") && styles.contentTopAligned,
        ]}
        contentInsetAdjustmentBehavior="automatic"
        style={styles.scrollView}
      >
        {screenState === "loading" && <CaptureStatus title="Verific invitația…" />}
        {screenState === "alege" && (
          <>
            <View style={styles.intro}>
              <Text accessibilityRole="header" style={styles.title}>
                {SYSTEM_CAMERA_BUTTON ? "Filmează sau alege din Poze" : "Alege o filmare"}
              </Text>
              <Text style={styles.prompt}>{fanFilmingPrompt(kit)}</Text>
            </View>
            <View style={styles.audioSection}>
              <Text style={styles.songLabel}>{kit.title} · {kit.artist}</Text>
              {canPreviewSong(kit.audio_url, origin, source) ? (
                <SongPreview
                  ref={songPreview}
                  token={token}
                  origin={origin}
                  source={source}
                  audioUrl={kit.audio_url}
                  duration={kit.duration}
                  disabled={isSelecting}
                />
              ) : (
                <Text style={filmingStyles.body}>Fragmentul audio nu e disponibil. Poți alege filmarea.</Text>
              )}
            </View>
            <View style={styles.instructionList}>
              <View style={styles.instructionRow}>
                <Icon name="person.slash" size={18} color={filmingColors.muted} />
                <Text style={styles.instructions}>Fără oameni în cadru.</Text>
              </View>
              <View style={styles.instructionRow}>
                <Icon name="timer" size={18} color={filmingColors.muted} />
                <Text style={styles.instructions}>
                  Pe verticală, {secondsValue(kit.limits.min_seconds)}–{secondsLabel(kit.limits.max_seconds)}. Poți scurta o filmare mai lungă în Poze.
                </Text>
              </View>
            </View>
            <Text style={styles.aiDisclosure}>Montaj asistat de AI</Text>
            {durationNote && <Text style={filmingStyles.body}>{durationNote}</Text>}
          </>
        )}

        {showPreview && (
          <>
            <Text accessibilityRole="header" style={[styles.title, styles.reviewTitle]}>Filmarea ta pe piesă</Text>
            <FootagePreview
              key={showPreview.sequence}
              uri={showPreview.asset.uri}
              token={token}
              kit={kit}
              exceedsDurationLimit={durationNote !== null}
              isSelecting={isSelecting}
            />
            {durationNote && <Text style={[filmingStyles.body, styles.centeredText]}>{durationNote}</Text>}
          </>
        )}

        {screenState === "trimit" && (
          <View style={styles.busyStatusBlock}>
            <Icon name="arrow.up.circle" size={44} color={filmingColors.muted} />
            <Text accessibilityRole="header" style={[styles.title, styles.centeredText]}>{isSample ? "Pregătesc clipul de probă…" : "Trimit filmarea…"}</Text>
            <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }} style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
            </View>
            <Text accessibilityLabel={`${isSample ? "Pregătirea clipului de probă" : "Trimiterea filmării"}, ${Math.round(progress * 100)} la sută.`} style={styles.progressLabel}>
              {Math.round(progress * 100)}%
            </Text>
            {durationNote && <Text style={filmingStyles.body}>{durationNote}</Text>}
          </View>
        )}

        {screenState === "retea" && (
          <CaptureStatus
            icon="exclamationmark.circle"
            title="Trimiterea s-a oprit"
            message={errorMessage ?? "S-a întrerupt conexiunea. Filmarea e pe telefon.\nVerifică internetul și încearcă din nou."}
            alert
          >
            <FilmingAction accessibilityLabel="Încearcă din nou trimiterea aceleiași filmări." label="Încearcă din nou" icon="arrow.clockwise" onPress={retryUpload} />
          </CaptureStatus>
        )}

        {screenState === "refuzata" && (
          <CaptureStatus icon="exclamationmark.circle" title="Filmarea nu poate fi folosită" message={errorMessage ?? undefined} alert>
            <FilmingAction accessibilityLabel="Alege o altă filmare pentru acest clip." label="Alege altă filmare" icon="photo.on.rectangle" onPress={() => void chooseAnother()} />
          </CaptureStatus>
        )}

      </ScrollView>
      {screenState === "alege" ? (
        <View style={filmingStyles.footer}>
          {errorMessage ? <SelectionError message={errorMessage} /> : null}
          <FilmingAction
            accessibilityLabel="Alege o filmare din Poze"
            label={isSelecting ? "Deschid Poze…" : "Alege din Poze"}
            onPress={() => void chooseFromGallery()}
            icon="photo.on.rectangle"
            disabled={isSelecting}
          />
          {SYSTEM_CAMERA_BUTTON && (
            <FilmingAction
              accessibilityLabel="Deschide camera pentru o filmare nouă"
              label="Deschide camera"
              onPress={() => void chooseWithCamera()}
              secondary
              disabled={isSelecting}
            />
          )}
        </View>
      ) : null}
      {showPreview && (
        <View style={filmingStyles.footer}>
          {errorMessage ? <SelectionError message={errorMessage} /> : null}
          <FilmingAction
            accessibilityLabel={isSample ? "Continuă la clipul de probă" : "Trimite filmarea pentru montaj"}
            label={isSample ? "Vezi clipul de probă" : "Trimite filmarea"}
            onPress={() => void submitAsset()}
            icon={isSample ? "play.fill" : "arrow.up"}
            disabled={isSelecting}
          />
          <FilmingAction
            accessibilityLabel="Alege din nou filmarea sau altă parte din ea."
            label="Alege altă parte"
            onPress={() => void chooseFromGallery()}
            icon="crop"
            secondary
            disabled={isSelecting}
          />
        </View>
      )}
      <CancelToolbar onCancel={() => void cancel()} screenState={screenState} />
    </Screen>
  );
}

function SelectionError({ message }: { message: string }) {
  return (
    <View style={styles.errorRow}>
      <Icon name="exclamationmark.circle.fill" color={theme.colors.danger} size={17} />
      <Text accessibilityRole="alert" style={styles.error}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollView: { flex: 1 },
  content: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 20, paddingVertical: 16, gap: 16 },
  contentTopAligned: { justifyContent: "flex-start" },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  intro: { gap: 6 },
  title: { color: filmingColors.text, fontSize: 28, fontWeight: "700", letterSpacing: -0.65 },
  reviewTitle: { fontSize: 24, textAlign: "center" },
  prompt: { color: filmingColors.text, fontSize: 17, fontWeight: "500" },
  songLabel: { color: filmingColors.text, fontSize: 14, fontWeight: "600" },
  audioSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: filmingColors.border,
    gap: 4,
    paddingTop: 10,
    paddingBottom: 4,
  },
  instructionList: { gap: 10 },
  instructionRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  instructions: { ...filmingStyles.body, flex: 1 },
  aiDisclosure: { ...filmingStyles.disclosure, color: filmingColors.muted },
  errorRow: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingVertical: 4 },
  error: { ...filmingStyles.body, flex: 1, color: theme.colors.danger },
  busyStatusBlock: { alignItems: "center", gap: 12 },
  centeredText: { textAlign: "center" },
  progressTrack: { alignSelf: "stretch", height: 5, overflow: "hidden", borderRadius: 3, backgroundColor: filmingColors.border },
  progressFill: { height: "100%", borderRadius: 3, backgroundColor: filmingColors.accent },
  progressLabel: { ...filmingStyles.body, fontVariant: ["tabular-nums"], textAlign: "center" },
});
