import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import * as Crypto from "expo-crypto";
import { useAudioPlayer, setAudioModeAsync } from "expo-audio";
import { CameraType, launchCameraAsync, launchImageLibraryAsync, type ImagePickerAsset } from "expo-image-picker";
import { useKeepAwake } from "expo-keep-awake";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { File } from "expo-file-system";

import { api } from "@/api";
import { getFanKey } from "@/api/fan-key";
import { clearAccess } from "@/api/access";
import { ApiRequestError, mediaHeaders } from "@/api/http";
import { getApiOrigin } from "@/api/server";
import { getCurrentSource } from "@/api/source";
import type { FanClipSource } from "@/api/types";
import { Button } from "@/components/Button";
import { FloatingActionBar } from "@/components/FloatingActionBar";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/Screen";
import { FootagePreview } from "@/fan/FootagePreview";
import { fetchKitAudioFile } from "@/fan/kit-audio";
import { recallKit } from "@/fan/kit-session";
import {
  clearPendingClip,
  readPendingClip,
  replacePendingClipRequestId,
  savePendingClip,
  updatePendingClipId,
  type PendingFanClip,
} from "@/fan/pending-clip";
import { useRequireAccess } from "@/hooks/use-require-access";
import { theme } from "@/theme";

const SYSTEM_CAMERA_BUTTON = false; // Enable only after testing on an iPhone build without microphone permission.
const POLL_INTERVAL_MS = 2_000;
const MISSING_LOCAL_FILE = "Nu mai găsesc filmarea pe telefon. Alege altă filmare.";
const PENDING_ERRORS: Record<string, string> = {
  "Invalid pending fan clip identity.": "Nu pot continua cu această invitație. Deschide-o din nou.",
  "The selected video must be a local file.": "Filmarea nu e disponibilă pe telefon. Alege o altă filmare.",
  "A pending fan clip already exists for this kit.": "Ai deja o filmare în lucru. Redeschide invitația.",
  "Invalid pending fan clip record.": "Nu pot pregăti filmarea. Alege-o din nou.",
  "Invalid fan clip id.": "Nu pot găsi clipul. Redeschide invitația.",
  "Invalid fan clip request id.": "Nu pot relua montajul. Redeschide invitația.",
  "Cererea salvată nu mai există pe telefon.": "Nu mai găsesc filmarea. Alege altă filmare.",
  "Filmarea salvată nu mai există pe telefon.": "Nu mai găsesc filmarea. Alege altă filmare.",
  "Nu pot deschide această pagină. Revino la ecranul anterior.": "Nu pot deschide această pagină. Revino la ecranul anterior.",
  "Nu mă pot conecta la Seed. Redeschide aplicația.": "Nu mă pot conecta la Seed. Redeschide aplicația.",
  "Nu pot trimite filmarea. Alege-o din nou.": "Nu pot trimite filmarea. Alege-o din nou.",
  "Trimiterea s-a oprit. Încearcă din nou.": "Trimiterea s-a oprit. Încearcă din nou.",
};

type ScreenState = "loading" | "alege" | "previzualizare" | "trimit" | "montez" | "retea" | "refuzata" | "randare-eroare";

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

function hasConfiguredOrigin(url: string): boolean {
  try {
    return new URL(url).origin === new URL(getApiOrigin()).origin;
  } catch {
    return false;
  }
}

function hasPendingLocalFile(record: PendingFanClip | null): boolean {
  if (!record) return false;
  try {
    return new File(record.fileUri).exists;
  } catch {
    return false;
  }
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
          : "Renunță la clip și revino la invitație."}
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
  const hasAccess = useRequireAccess();
  const openedKit = token ? recallKit(token) : null;
  const kit = openedKit?.kit ?? null;
  const player = useAudioPlayer(null);
  const [screenState, setScreenState] = useState<ScreenState>("loading");
  const [actionBarHeight, setActionBarHeight] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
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
  const isSample = getCurrentSource() === "fixtures";
  const audioPlayable = kit !== null && (isSample || hasConfiguredOrigin(kit.audio_url));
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
      player.pause();
    };
  }, [player]);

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

  useEffect(() => {
    if (!hasAccess || !kit || !audioPlayable || !isChoosing) return;
    let active = true;
    const audio = isSample
      ? fetchKitAudioFile({ token, audioUrl: kit.audio_url }).then((uri) => ({ uri }))
      : mediaHeaders(kit.audio_url).then((headers) => ({ uri: kit.audio_url, headers }));
    void Promise.all([
      setAudioModeAsync({ playsInSilentMode: true }),
      audio,
    ]).then(([, source]) => {
      if (active) player.replace(source);
    }).catch(() => {
      if (active) setErrorMessage("Nu pot reda fragmentul. Redeschide invitația sau alege filmarea.");
    });
    return () => {
      active = false;
      player.pause();
      setIsPlaying(false);
    };
  }, [audioPlayable, hasAccess, isChoosing, isSample, kit, player, token]);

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
              if (!updated) throw new Error("Cererea salvată nu mai există pe telefon.");
              record = updated;
              pendingRef.current = updated;
              continue;
            }
          } catch (error: unknown) {
            if (!mountedRef.current || sequence !== flowSequenceRef.current || controller.signal.aborted) return;
            if (isAccessError(error)) {
              redirectForAccess();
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
          setScreenState("montez");
          setErrorMessage(null);
          try {
            const fanKey = await getFanKey();
            const response = await api.fanClip(record.fanClipId, fanKey);
            if (!mountedRef.current || sequence !== flowSequenceRef.current) return;
            if (response.status === "gata") {
              const destination = {
                pathname: "/fan/clip/[id]",
                params: { id: String(record.fanClipId), token },
              };
              await clearPendingClip(token);
              pendingRef.current = null;
              router.replace(destination as never);
              return;
            }
            if (response.status === "eroare") {
              setErrorMessage(response.message);
              setScreenState("randare-eroare");
              return;
            }
          } catch (error: unknown) {
            if (!mountedRef.current || sequence !== flowSequenceRef.current) return;
            if (isAccessError(error)) {
              redirectForAccess();
              return;
            }
            if (isNetworkError(error)) {
              setErrorMessage("S-a întrerupt conexiunea. Filmarea e pe telefon.\nVerifică internetul și încearcă din nou.");
              setScreenState("retea");
              return;
            }
            setErrorMessage(errorText(error));
            setScreenState("retea");
            return;
          }
        }

        await new Promise<void>((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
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

  const playPause = () => {
    if (!audioPlayable) return;
    if (isPlaying) {
      player.pause();
      setIsPlaying(false);
    } else {
      player.play();
      setIsPlaying(true);
    }
  };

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
    player.pause();
    setIsPlaying(false);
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
    player.pause();
    setIsPlaying(false);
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

  const retryRender = async () => {
    const record = pendingRef.current;
    if (!record) return;
    try {
      const updated = await replacePendingClipRequestId(token, Crypto.randomUUID());
      if (!updated) throw new Error("Filmarea salvată nu mai există pe telefon.");
      pendingRef.current = updated;
      setProgress(0);
      void runClipFlow(updated);
    } catch (error: unknown) {
      setErrorMessage("Nu pot schimba filmarea acum. Încearcă din nou.");
    }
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
    router.replace({ pathname: "/fan/kit/[token]", params: { token } } as never);
  };

  if (!hasAccess || !kit) {
    return (
      <Screen headerInset>
        <Stack.Screen options={{ title: "Filmare" }} />
        <CancelToolbar onCancel={() => void cancel()} screenState={screenState} />
        <View style={styles.center}><ActivityIndicator color={theme.colors.pink} /></View>
      </Screen>
    );
  }

  const showPreview = screenState === "previzualizare" && selectedFootage;
  const hasActionBar = screenState === "alege" || showPreview;

  return (
    <Screen contentStyle={styles.screen}>
      <Stack.Screen options={{ title: "Filmare" }} />
      {(screenState === "trimit" || screenState === "montez") && <BusyKeepAwake />}

      <ScrollView
        contentContainerStyle={[
          styles.content,
          (isChoosing || screenState === "previzualizare") && styles.contentTopAligned,
          hasActionBar && { paddingBottom: actionBarHeight + theme.spacing.xl },
        ]}
        contentInsetAdjustmentBehavior="automatic"
      >
        {screenState === "loading" ? (
          <View style={styles.statusBlock}>
            <ActivityIndicator color={theme.colors.pink} />
            <Text style={styles.helper}>Verific invitația…</Text>
          </View>
        ) : null}
        {screenState === "alege" && (
          <>
            <Text style={styles.title}>
              {SYSTEM_CAMERA_BUTTON ? "Ascultă fragmentul, apoi filmează" : "Ascultă piesa și alege o filmare"}
            </Text>
            <View style={styles.card}>
              <Text style={styles.prompt}>{kit.fan_prompt}</Text>
              {audioPlayable ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={isPlaying
                    ? "Pune pe pauză redarea fragmentului."
                    : `Ascultă fragmentul din piesa „${kit.title}”.`}
                  onPress={playPause}
                  style={({ pressed }) => [styles.audioControl, pressed && styles.pressed]}
                >
                  <Icon name={isPlaying ? "pause.fill" : "play.fill"} size={20} color={theme.colors.pink} />
                  <Text style={styles.audioLabel}>{isPlaying ? "Pauză" : "Ascultă fragmentul"}</Text>
                </Pressable>
              ) : (
                <Text style={styles.helper}>Fragmentul audio nu e disponibil. Poți alege filmarea.</Text>
              )}
            </View>
            <View style={styles.instructionList}>
              <View style={styles.instructionRow}>
                <Icon name="shippingbox" size={20} color={theme.colors.pink} />
                <Text style={styles.instructions}>Doar un obiect, fără oameni în cadru.</Text>
              </View>
              <View style={styles.instructionRow}>
                <Icon name="timer" size={20} color={theme.colors.pink} />
                <Text style={styles.instructions}>
                  Alege o filmare verticală. Dacă are peste {secondsLabel(kit.limits.max_seconds)}, alegi partea pe care o păstrezi.
                </Text>
              </View>
            </View>
            {durationNote && <Text style={styles.note}>{durationNote}</Text>}
          </>
        )}

        {showPreview && (
          <>
            <Text accessibilityRole="header" style={styles.title}>Potrivește filmarea cu piesa</Text>
            <FootagePreview
              key={showPreview.sequence}
              uri={showPreview.asset.uri}
              token={token}
              kit={kit}
              exceedsDurationLimit={durationNote !== null}
              isSelecting={isSelecting}
            />
            {durationNote && <Text style={styles.note}>{durationNote}</Text>}
          </>
        )}

        {screenState === "trimit" && (
          <View style={[styles.statusBlock, styles.busyStatusBlock]}>
            <Text style={[styles.title, styles.statusTitle]}>Trimit filmarea…</Text>
            <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }} style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
            </View>
            <Text accessibilityLabel={`Trimiterea filmării, ${Math.round(progress * 100)} la sută.`} style={styles.progressLabel}>
              {Math.round(progress * 100)}%
            </Text>
            {durationNote && <Text style={styles.note}>{durationNote}</Text>}
          </View>
        )}

        {screenState === "montez" && (
          <View style={[styles.statusBlock, styles.busyStatusBlock]}>
            <ActivityIndicator size="large" color={theme.colors.pink} />
            <Text style={[styles.title, styles.statusTitle]}>Montez clipul…</Text>
            {durationNote && <Text style={styles.note}>{durationNote}</Text>}
          </View>
        )}

        {screenState === "retea" && (
          <View style={styles.statusBlock}>
            <Text accessibilityRole="alert" style={styles.error}>{errorMessage ?? "S-a întrerupt conexiunea. Filmarea e pe telefon.\nVerifică internetul și încearcă din nou."}</Text>
            <Button accessibilityLabel="Încearcă din nou trimiterea aceleiași filmări." label="Încearcă din nou" onPress={retryUpload} variant="filled" color="pink" />
          </View>
        )}

        {screenState === "refuzata" && (
          <View style={styles.statusBlock}>
            <Text accessibilityRole="alert" style={styles.error}>{errorMessage}</Text>
            <Button accessibilityLabel="Alege o altă filmare pentru acest clip." label="Alege altă filmare" onPress={() => void chooseAnother()} variant="filled" color="pink" />
          </View>
        )}

        {screenState === "randare-eroare" && (
          <View style={styles.statusBlock}>
            <Text accessibilityRole="alert" style={styles.error}>{errorMessage}</Text>
            {hasPendingLocalFile(pendingRef.current) ? (
              <Text style={styles.note}>Filmarea e pe telefon. Poți încerca din nou.</Text>
            ) : null}
            <Button accessibilityLabel="Încearcă din nou montajul cu aceeași filmare." label="Încearcă din nou" onPress={() => void retryRender()} variant="filled" color="pink" />
          </View>
        )}
      </ScrollView>
      {screenState === "alege" ? (
        <FloatingActionBar
          onHeightChange={setActionBarHeight}
          status={errorMessage ? <Text accessibilityRole="alert" style={styles.error}>{errorMessage}</Text> : null}
        >
          <Button
            accessibilityLabel="Alege o filmare din aplicația Poze."
            label={isSelecting ? "Deschid Poze…" : "Alege din Poze"}
            onPress={() => void chooseFromGallery()}
            variant="filled"
            color="pink"
            disabled={isSelecting}
          />
          {SYSTEM_CAMERA_BUTTON && (
            <Button
              accessibilityLabel="Deschide camera telefonului ca să filmezi un obiect."
              label="Deschide camera"
              onPress={() => void chooseWithCamera()}
              color="pink"
              disabled={isSelecting}
            />
          )}
        </FloatingActionBar>
      ) : null}
      {showPreview && (
        <FloatingActionBar
          onHeightChange={setActionBarHeight}
          status={errorMessage ? <Text accessibilityRole="alert" style={styles.error}>{errorMessage}</Text> : null}
        >
          <Button
            accessibilityLabel="Trimite filmarea pentru montaj."
            label="Trimite filmarea"
            onPress={() => void submitAsset()}
            variant="filled"
            color="pink"
            disabled={isSelecting}
          />
          <Button
            accessibilityLabel="Alege din nou filmarea sau altă parte din ea."
            label="Alege altă parte"
            onPress={() => void chooseFromGallery()}
            color="pink"
            disabled={isSelecting}
          />
        </FloatingActionBar>
      )}
      <CancelToolbar onCancel={() => void cancel()} screenState={screenState} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingHorizontal: 0, paddingVertical: 0 },
  content: { flexGrow: 1, justifyContent: "center", paddingHorizontal: theme.spacing.md, paddingBottom: theme.spacing.xl, gap: theme.spacing.md },
  contentTopAligned: { justifyContent: "flex-start", paddingTop: theme.spacing.md },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  title: { color: theme.colors.text, fontFamily: theme.fonts.title, fontSize: 28, lineHeight: 34 },
  card: { padding: theme.spacing.lg, borderRadius: theme.radii.lg, borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface, gap: theme.spacing.md },
  prompt: { color: theme.colors.text, fontFamily: theme.fonts.title, fontSize: 21, lineHeight: 28 },
  audioControl: { minHeight: 48, alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: theme.spacing.sm, paddingHorizontal: theme.spacing.md, borderRadius: theme.radii.pill, backgroundColor: theme.colors.raised },
  audioLabel: { color: theme.colors.text, fontFamily: theme.fonts.body, fontSize: 15, fontWeight: "700" },
  helper: { color: theme.colors.muted, fontFamily: theme.fonts.body, fontSize: 14, lineHeight: 20 },
  instructionList: { gap: theme.spacing.md },
  instructionRow: { flexDirection: "row", alignItems: "flex-start", gap: theme.spacing.md },
  instructions: { flex: 1, color: theme.colors.muted, fontFamily: theme.fonts.body, fontSize: 15, lineHeight: 23 },
  note: { color: theme.colors.muted, fontFamily: theme.fonts.body, fontSize: 14, lineHeight: 20 },
  error: { color: theme.colors.danger, fontFamily: theme.fonts.body, fontSize: 15, lineHeight: 22, textAlign: "center" },
  statusBlock: { flexGrow: 1, justifyContent: "center", alignItems: "stretch", gap: theme.spacing.lg },
  busyStatusBlock: { alignItems: "center" },
  statusTitle: { textAlign: "center" },
  progressTrack: { alignSelf: "stretch", height: 12, overflow: "hidden", borderRadius: theme.radii.pill, backgroundColor: theme.colors.raised },
  progressFill: { height: "100%", borderRadius: theme.radii.pill, backgroundColor: theme.colors.pink },
  progressLabel: { color: theme.colors.muted, fontFamily: theme.fonts.body, fontSize: 15, fontWeight: "700", textAlign: "center" },
  pressed: { opacity: 0.75 },
});
