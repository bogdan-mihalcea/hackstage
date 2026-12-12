import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import * as Crypto from "expo-crypto";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { CameraView, useCameraPermissions, type CameraType } from "expo-camera";
import { File } from "expo-file-system";
import * as Haptics from "expo-haptics";
import { useKeepAwake } from "expo-keep-awake";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Circle, Svg } from "react-native-svg";
import { SafeAreaView } from "react-native-safe-area-context";

import { Button } from "@/components/Button";
import { fetchKitAudioFile } from "@/fan/kit-audio";
import { currentLyricLine } from "@/fan/lyrics";
import { recallKit } from "@/fan/kit-session";
import { savePendingClip } from "@/fan/pending-clip";
import { useRequireAccess } from "@/hooks/use-require-access";
import { theme } from "@/theme";

type CameraPhase = "pregatire" | "gata" | "numaratoare" | "filmare" | "salvare";

interface ActiveCapture {
  sequence: number;
  startedAt: number;
  audioOffsetMs: number;
  stopRequestedAt: number | null;
  discard: boolean;
}

const PREPARATION_ERROR = "Nu am putut pregăti piesa. Încearcă din nou.";

function firstParam(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function fileNameFromUri(uri: string): string {
  const encodedName = uri.split("?")[0]?.split("/").pop() ?? "filmare.mov";
  try {
    return decodeURIComponent(encodedName);
  } catch {
    return encodedName;
  }
}

function deleteLocalFile(uri: string): void {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Temporary camera files can be left for the operating system to clear.
  }
}

export default function FanKitCameraScreen() {
  const { token: tokenParam } = useLocalSearchParams<{ token?: string | string[] }>();
  const token = firstParam(tokenParam);
  const router = useRouter();
  const hasAccess = useRequireAccess();
  const openedKit = token ? recallKit(token) : null;
  const kit = openedKit?.kit ?? null;
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraAvailableChecked, setCameraAvailableChecked] = useState(false);
  const [cameraUnavailable, setCameraUnavailable] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [facing, setFacing] = useState<CameraType>("back");
  const [phase, setPhase] = useState<CameraPhase>("pregatire");
  const [countdown, setCountdown] = useState(3);
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [audioReady, setAudioReady] = useState(false);
  const [preparationError, setPreparationError] = useState<string | null>(null);
  const [recordingMessage, setRecordingMessage] = useState<string | null>(null);
  const [captureBusy, setCaptureBusy] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [lyricPosition, setLyricPosition] = useState(0);
  const [isForeground, setIsForeground] = useState(AppState.currentState === "active");
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const cameraRef = useRef<CameraView | null>(null);
  const player = useAudioPlayer(null, { updateInterval: 100 });
  const playerStatus = useAudioPlayerStatus(player);
  const phaseRef = useRef<CameraPhase>("pregatire");
  const captureRef = useRef<ActiveCapture | null>(null);
  const captureSequenceRef = useRef(0);
  const preparationSequenceRef = useRef(0);
  const countdownStartingRef = useRef(false);
  const mountedRef = useRef(false);
  const foregroundRef = useRef(AppState.currentState === "active");
  const recordingStartedAtRef = useRef(0);
  const missingKitRedirectedRef = useRef(false);

  useKeepAwake("fan-kit-camera");

  const transitionTo = useCallback((nextPhase: CameraPhase) => {
    phaseRef.current = nextPhase;
    setPhase(nextPhase);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      preparationSequenceRef.current += 1;
      countdownStartingRef.current = false;
      const capture = captureRef.current;
      if (capture) {
        capture.discard = true;
        capture.stopRequestedAt = Date.now();
        try {
          cameraRef.current?.stopRecording();
        } catch {
          // The camera may already have stopped while the route is unmounting.
        }
      }
      player.pause();
    };
  }, [player]);

  useEffect(() => {
    if (!hasAccess || kit || missingKitRedirectedRef.current) return;
    missingKitRedirectedRef.current = true;
    router.replace({ pathname: "/fan/kit/[token]", params: { token } } as never);
  }, [hasAccess, kit, router, token]);

  useEffect(() => {
    let active = true;
    void CameraView.isAvailableAsync()
      .then((available) => {
        if (!active) return;
        setCameraUnavailable(!available);
        setCameraAvailableChecked(true);
      })
      .catch(() => {
        if (!active) return;
        setCameraUnavailable(true);
        setCameraAvailableChecked(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const prepareAudio = useCallback(async () => {
    if (!token || !kit) return;
    const sequence = ++preparationSequenceRef.current;
    transitionTo("pregatire");
    setPreparationError(null);
    setAudioReady(false);
    setAudioUri(null);

    try {
      const localUri = await fetchKitAudioFile({ token, audioUrl: kit.audio_url });
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
      if (!mountedRef.current || sequence !== preparationSequenceRef.current) return;
      player.replace({ uri: localUri });
      setAudioUri(localUri);
    } catch (error: unknown) {
      if (!mountedRef.current || sequence !== preparationSequenceRef.current) return;
      setPreparationError(error instanceof Error ? error.message : PREPARATION_ERROR);
    }
  }, [kit, player, token, transitionTo]);

  useEffect(() => {
    if (!hasAccess || !kit || !permission?.granted) return;
    void prepareAudio();
    return () => {
      preparationSequenceRef.current += 1;
    };
  }, [hasAccess, kit, permission?.granted, prepareAudio]);

  useEffect(() => {
    if (audioUri && playerStatus.isLoaded) setAudioReady(true);
  }, [audioUri, playerStatus.isLoaded]);

  useEffect(() => {
    if (
      phase === "pregatire" &&
      !preparationError &&
      audioReady &&
      cameraAvailableChecked &&
      !cameraUnavailable &&
      cameraReady
    ) {
      transitionTo("gata");
    }
  }, [audioReady, cameraAvailableChecked, cameraReady, cameraUnavailable, phase, preparationError, transitionTo]);

  const finishCapture = useCallback(async (
    sequence: number,
    result: { uri: string } | undefined,
  ) => {
    const capture = captureRef.current;
    if (!capture || capture.sequence !== sequence) return;
    captureRef.current = null;
    setCaptureBusy(false);
    player.pause();

    if (!result?.uri) {
      if (capture.discard || !mountedRef.current) return;
      setRecordingMessage("Nu am putut salva filmarea. Încearcă din nou.");
      transitionTo("gata");
      return;
    }

    if (capture.discard || !mountedRef.current || !kit) {
      deleteLocalFile(result.uri);
      return;
    }

    const stopAt = capture.stopRequestedAt ?? Date.now();
    const durationMs = Math.min(
      kit.limits.max_seconds * 1_000,
      Math.max(0, Math.round(stopAt - capture.startedAt)),
    );

    if (durationMs < kit.limits.min_seconds * 1_000) {
      deleteLocalFile(result.uri);
      setRecordingMessage(`Filmarea are sub ${kit.limits.min_seconds} s. Mai filmează o dată.`);
      transitionTo("gata");
      return;
    }

    const fileName = fileNameFromUri(result.uri);
    const extension = fileName.split(".").pop()?.toLowerCase();
    const mimeType = extension === "mov" ? "video/quicktime" : "video/mp4";
    transitionTo("salvare");

    try {
      await savePendingClip({
        token,
        requestId: Crypto.randomUUID(),
        sourceUri: result.uri,
        fileName,
        mimeType,
        durationMs,
        audioOffsetMs: capture.audioOffsetMs,
        source: "camera",
      });
      deleteLocalFile(result.uri);
      if (!mountedRef.current) return;
      router.replace({ pathname: "/fan/kit/[token]/filmare", params: { token } } as never);
    } catch (error: unknown) {
      deleteLocalFile(result.uri);
      if (!mountedRef.current) return;
      setRecordingMessage(error instanceof Error ? error.message : "Nu am putut pregăti filmarea. Încearcă din nou.");
      transitionTo("gata");
    }
  }, [kit, player, router, token, transitionTo]);

  const startRecording = useCallback(() => {
    const camera = cameraRef.current;
    if (
      !camera ||
      !kit ||
      phaseRef.current !== "numaratoare" ||
      !foregroundRef.current ||
      captureRef.current
    ) {
      countdownStartingRef.current = false;
      if (mountedRef.current) transitionTo("gata");
      return;
    }

    countdownStartingRef.current = false;
    setRecordingMessage(null);
    void player.seekTo(0).catch(() => undefined);
    setCaptureBusy(true);
    player.play();
    const startedAt = Date.now();
    recordingStartedAtRef.current = startedAt;

    let recording: Promise<{ uri: string } | undefined>;
    try {
      recording = camera.recordAsync({
        maxDuration: kit.limits.max_seconds,
        progressUpdateInterval: 0.1,
      });
    } catch {
      player.pause();
      setCaptureBusy(false);
      setRecordingMessage("Nu am putut porni filmarea. Încearcă din nou.");
      transitionTo("gata");
      return;
    }

    const sequence = ++captureSequenceRef.current;
    captureRef.current = {
      sequence,
      startedAt,
      audioOffsetMs: Math.max(0, Math.round(player.currentTime * 1_000)),
      stopRequestedAt: null,
      discard: false,
    };
    setElapsedMs(0);
    setLyricPosition(player.currentTime);
    transitionTo("filmare");
    void recording
      .then((result) => finishCapture(sequence, result))
      .catch(() => finishCapture(sequence, undefined));
  }, [finishCapture, kit, player, transitionTo]);

  const beginCountdown = useCallback(async () => {
    if (
      phaseRef.current !== "gata" ||
      !cameraReady ||
      !audioReady ||
      captureBusy ||
      countdownStartingRef.current
    ) {
      return;
    }

    countdownStartingRef.current = true;
    setRecordingMessage(null);
    player.pause();
    try {
      await player.seekTo(0);
      if (!mountedRef.current || !foregroundRef.current || phaseRef.current !== "gata") {
        countdownStartingRef.current = false;
        return;
      }
      setCountdown(3);
      transitionTo("numaratoare");
    } catch {
      countdownStartingRef.current = false;
      setRecordingMessage("Nu am putut porni piesa. Încearcă din nou.");
    }
  }, [audioReady, cameraReady, captureBusy, player, transitionTo]);

  const stopRecording = useCallback(() => {
    const capture = captureRef.current;
    if (!capture || phaseRef.current !== "filmare") return;
    if (capture.stopRequestedAt === null) capture.stopRequestedAt = Date.now();
    try {
      cameraRef.current?.stopRecording();
    } catch {
      // The recording promise handles a camera that has already stopped.
    }
  }, []);

  const discardRecording = useCallback(() => {
    const capture = captureRef.current;
    if (!capture) return;
    capture.discard = true;
    capture.stopRequestedAt = Date.now();
    try {
      cameraRef.current?.stopRecording();
    } catch {
      // The camera may already have stopped.
    }
  }, []);

  useEffect(() => {
    if (phase !== "numaratoare") return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    const timer = setTimeout(() => {
      if (countdown > 1) setCountdown(countdown - 1);
      else startRecording();
    }, 1_000);
    return () => clearTimeout(timer);
  }, [countdown, phase, startRecording]);

  useEffect(() => {
    if (phase !== "filmare") return;
    const updateProgress = () => {
      const startedAt = recordingStartedAtRef.current;
      if (startedAt > 0) setElapsedMs(Date.now() - startedAt);
      setLyricPosition(player.currentTime);
    };
    updateProgress();
    const timer = setInterval(updateProgress, 100);
    return () => clearInterval(timer);
  }, [phase, player]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      const isForeground = nextState === "active";
      foregroundRef.current = isForeground;
      setIsForeground(isForeground);
      if (isForeground) return;

      if (countdownStartingRef.current || phaseRef.current === "numaratoare") {
        countdownStartingRef.current = false;
        player.pause();
        transitionTo("gata");
      } else if (phaseRef.current === "filmare") {
        discardRecording();
        player.pause();
        transitionTo("gata");
      }
    });
    return () => subscription.remove();
  }, [discardRecording, player, transitionTo]);

  const returnToInvitation = useCallback(() => {
    countdownStartingRef.current = false;
    discardRecording();
    player.pause();
    router.replace({ pathname: "/fan/kit/[token]", params: { token } } as never);
  }, [discardRecording, player, router, token]);

  const retryPreparation = useCallback(() => {
    void prepareAudio();
  }, [prepareAudio]);

  const lyric = kit ? currentLyricLine(kit.lyrics, lyricPosition) : null;
  const maxDurationMs = (kit?.limits.max_seconds ?? 1) * 1_000;
  const progress = Math.max(0, Math.min(1, elapsedMs / maxDurationMs));
  const ringRadius = 43;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const lyricFontSize = kit ? screenHeight * kit.layout.font_size : 32;
  const lyricWidth = kit ? screenWidth * kit.layout.max_width : screenWidth * 0.84;
  const lyricCenterY = kit ? screenHeight * kit.layout.center_y : screenHeight * 0.58;
  const lyricLeft = (screenWidth - lyricWidth) / 2;

  if (!hasAccess || !kit) {
    return (
      <View style={styles.root}>
        <SafeAreaView edges={["top", "right", "bottom", "left"]} style={styles.centeredContent}>
          <ActivityIndicator color={theme.colors.pink} />
          <Text style={styles.status}>Verific accesul la kit…</Text>
        </SafeAreaView>
      </View>
    );
  }

  if (cameraUnavailable) {
    return (
      <View style={styles.root}>
        <SafeAreaView edges={["top", "right", "bottom", "left"]} style={styles.centeredContent}>
          <Text accessibilityRole="alert" style={styles.permissionMessage}>
            Camera nu e disponibilă pe acest dispozitiv.
          </Text>
          <Button
            color="pink"
            label="Alege din galerie"
            onPress={() => router.replace({ pathname: "/fan/kit/[token]/filmare", params: { token } } as never)}
            variant="filled"
          />
        </SafeAreaView>
      </View>
    );
  }

  if (!permission) {
    return (
      <View style={styles.root}>
        <SafeAreaView edges={["top", "right", "bottom", "left"]} style={styles.centeredContent}>
          <ActivityIndicator color={theme.colors.pink} />
          <Text style={styles.status}>Verific permisiunea camerei…</Text>
        </SafeAreaView>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.root}>
        <SafeAreaView edges={["top", "right", "bottom", "left"]} style={styles.centeredContent}>
          <Pressable accessibilityLabel="Înapoi la invitație" accessibilityRole="button" onPress={returnToInvitation} style={styles.permissionClose}>
            <Text style={styles.closeText}>✕</Text>
          </Pressable>
          <Text style={styles.permissionMessage}>
            {permission.canAskAgain
              ? "Seed are nevoie de cameră ca să filmezi clipul."
              : "Camera e oprită pentru Seed. O poți porni din Setări."}
          </Text>
          {permission.canAskAgain ? (
            <Button color="pink" label="Permite camera" onPress={() => void requestPermission()} variant="filled" />
          ) : (
            <Button
              color="pink"
              label="Deschide Setările"
              onPress={() => void Linking.openSettings().catch(() => undefined)}
              variant="filled"
            />
          )}
        </SafeAreaView>
      </View>
    );
  }

  const cameraCanMount = cameraAvailableChecked && !cameraUnavailable;
  const isCameraPhase = phase === "gata" || phase === "numaratoare" || phase === "filmare";

  return (
    <View style={styles.root}>
      {cameraCanMount ? (
        <CameraView
          active={isForeground}
          facing={facing}
          mode="video"
          mute
          onCameraReady={() => setCameraReady(true)}
          onMountError={() => {
            setCameraReady(false);
            setCameraUnavailable(true);
            setCameraAvailableChecked(true);
          }}
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          videoQuality="720p"
        />
      ) : null}

      <SafeAreaView edges={["top", "right", "bottom", "left"]} style={styles.safeArea}>
        {phase === "pregatire" ? (
          <View style={styles.centeredContent}>
            {preparationError ? (
              <>
                <Text accessibilityRole="alert" style={styles.permissionMessage}>{preparationError}</Text>
                <Button color="pink" label="Reîncearcă" onPress={retryPreparation} variant="filled" />
              </>
            ) : (
              <>
                <ActivityIndicator color={theme.colors.pink} />
                <Text style={styles.status}>Pregătesc piesa…</Text>
              </>
            )}
          </View>
        ) : phase === "salvare" ? (
          <View style={styles.centeredContent}>
            <ActivityIndicator color={theme.colors.pink} />
            <Text style={styles.status}>Pregătesc filmarea…</Text>
          </View>
        ) : isCameraPhase ? (
          <>
            <View style={styles.topBar}>
              <Pressable accessibilityLabel="Înapoi la invitație" accessibilityRole="button" onPress={returnToInvitation} style={styles.roundControl}>
                <Text style={styles.closeText}>✕</Text>
              </Pressable>
              <Text numberOfLines={1} style={styles.topCaption}>Piesa se aude în timp ce filmezi</Text>
              {phase === "gata" ? (
                <Pressable
                  accessibilityLabel="Schimbă camera"
                  accessibilityRole="button"
                  onPress={() => {
                    setCameraReady(false);
                    setFacing((current) => current === "back" ? "front" : "back");
                  }}
                  style={styles.roundControl}
                >
                  <Text style={styles.flipText}>↻</Text>
                </Pressable>
              ) : <View style={styles.roundControl} />}
            </View>

            {phase === "numaratoare" ? (
              <View pointerEvents="none" style={styles.countdownOverlay}>
                <Text accessibilityLiveRegion="assertive" style={styles.countdownText}>{countdown}</Text>
              </View>
            ) : null}

            {phase === "filmare" ? (
              <>
                <View style={styles.recordingBadge}>
                  <Text style={styles.recordingBadgeText}>
                    ● {Math.floor(Math.min(elapsedMs, maxDurationMs) / 1_000)} s
                  </Text>
                </View>
                {lyric ? (
                  <View
                    pointerEvents="none"
                    style={[
                      styles.lyricFrame,
                      {
                        left: lyricLeft,
                        top: lyricCenterY - lyricFontSize,
                        width: lyricWidth,
                        height: lyricFontSize * 2,
                      },
                    ]}
                  >
                    <Text style={[styles.lyricText, { fontSize: lyricFontSize, lineHeight: lyricFontSize * 1.12 }]}>
                      {lyric.text}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.recordingControls}>
                  <Text style={styles.stopHint}>Atinge ca să te oprești.</Text>
                  <Pressable
                    accessibilityLabel="Oprește filmarea"
                    accessibilityRole="button"
                    onPress={stopRecording}
                    style={({ pressed }) => [styles.stopButtonArea, pressed && styles.pressed]}
                  >
                    <Svg height={100} style={StyleSheet.absoluteFill} viewBox="0 0 100 100" width={100}>
                      <Circle cx={50} cy={50} fill="none" r={ringRadius} stroke="rgba(255,255,255,0.42)" strokeWidth={5} />
                      <Circle
                        cx={50}
                        cy={50}
                        fill="none"
                        r={ringRadius}
                        rotation={-90}
                        originX={50}
                        originY={50}
                        stroke={theme.colors.pink}
                        strokeDasharray={`${ringCircumference}`}
                        strokeDashoffset={ringCircumference * (1 - progress)}
                        strokeLinecap="round"
                        strokeWidth={5}
                      />
                    </Svg>
                    <View style={styles.stopButton} />
                  </Pressable>
                </View>
              </>
            ) : (
              <View style={styles.bottomControls}>
                {recordingMessage ? <Text accessibilityRole="alert" style={styles.recordingMessage}>{recordingMessage}</Text> : null}
                <Text style={styles.instruction}>Dă volumul tare. Piesa pornește după 3, 2, 1.</Text>
                {phase === "gata" ? (
                  <Pressable
                    accessibilityLabel="Începe filmarea"
                    accessibilityRole="button"
                    accessibilityState={{ disabled: !cameraReady || !audioReady || captureBusy }}
                    disabled={!cameraReady || !audioReady || captureBusy}
                    onPress={() => void beginCountdown()}
                    style={({ pressed }) => [
                      styles.recordButton,
                      pressed && styles.pressed,
                      (!cameraReady || !audioReady || captureBusy) && styles.disabledRecordButton,
                    ]}
                  >
                    <View style={styles.recordButtonCore} />
                  </Pressable>
                ) : null}
              </View>
            )}
          </>
        ) : null}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#09070D",
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: theme.spacing.md,
  },
  centeredContent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
  },
  status: {
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  permissionMessage: {
    color: theme.colors.text,
    fontSize: 17,
    fontWeight: "600",
    lineHeight: 25,
    textAlign: "center",
  },
  permissionClose: {
    position: "absolute",
    top: 8,
    left: theme.spacing.md,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 52,
    gap: theme.spacing.sm,
  },
  roundControl: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.pill,
    backgroundColor: "rgba(19, 11, 38, 0.68)",
  },
  closeText: {
    color: "white",
    fontSize: 23,
    fontWeight: "500",
  },
  flipText: {
    color: "white",
    fontSize: 26,
    fontWeight: "700",
  },
  topCaption: {
    flex: 1,
    color: "white",
    fontSize: 15,
    fontWeight: "700",
    textAlign: "center",
    textShadowColor: "rgba(0, 0, 0, 0.8)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  countdownOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  countdownText: {
    color: "white",
    fontSize: 132,
    fontWeight: "800",
    textShadowColor: "rgba(0, 0, 0, 0.8)",
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 12,
  },
  bottomControls: {
    marginTop: "auto",
    alignItems: "center",
    paddingTop: theme.spacing.md,
    paddingBottom: theme.spacing.xl,
    gap: theme.spacing.md,
  },
  instruction: {
    maxWidth: 330,
    color: "white",
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 22,
    textAlign: "center",
    textShadowColor: "rgba(0, 0, 0, 0.9)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 5,
  },
  recordingMessage: {
    maxWidth: 340,
    color: "white",
    fontSize: 14,
    fontWeight: "700",
    textAlign: "center",
    textShadowColor: "rgba(0, 0, 0, 0.9)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 5,
  },
  recordButton: {
    width: 84,
    height: 84,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 4,
    borderColor: "white",
    borderRadius: theme.radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
  },
  recordButtonCore: {
    width: 58,
    height: 58,
    borderRadius: theme.radii.pill,
    backgroundColor: "#F13D58",
  },
  disabledRecordButton: {
    opacity: 0.45,
  },
  recordingBadge: {
    alignSelf: "center",
    marginTop: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.pill,
    backgroundColor: "rgba(19, 11, 38, 0.72)",
  },
  recordingBadgeText: {
    color: "white",
    fontSize: 15,
    fontWeight: "800",
  },
  lyricFrame: {
    position: "absolute",
    justifyContent: "center",
    alignItems: "center",
  },
  lyricText: {
    color: "white",
    fontWeight: "800",
    textAlign: "center",
    textShadowColor: "rgba(0, 0, 0, 0.95)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  recordingControls: {
    marginTop: "auto",
    alignItems: "center",
    paddingBottom: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  stopHint: {
    color: "white",
    fontSize: 14,
    fontWeight: "700",
    textShadowColor: "rgba(0, 0, 0, 0.9)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 5,
  },
  stopButtonArea: {
    width: 100,
    height: 100,
    alignItems: "center",
    justifyContent: "center",
  },
  stopButton: {
    width: 48,
    height: 48,
    borderRadius: theme.radii.sm,
    backgroundColor: "#F13D58",
  },
  pressed: {
    opacity: 0.78,
  },
});
