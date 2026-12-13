import * as Device from "expo-device";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  AppState,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import * as Crypto from "expo-crypto";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { CameraView, useCameraPermissions } from "expo-camera";
import { File } from "expo-file-system";
import { useKeepAwake } from "expo-keep-awake";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Circle, Svg } from "react-native-svg";
import { SafeAreaView } from "react-native-safe-area-context";

import { ApiRequestError } from "@/api/http";
import { Icon } from "@/components/Icon";
import { LyricWords } from "@/components/LyricWords";
import { CaptureGlassButton, CaptureStatus } from "@/fan/capture-ui";
import { FilmingAction, filmingColors } from "@/fan/filming-ui";
import { fetchKitAudioFile } from "@/fan/kit-audio";
import { currentLyricLine } from "@/fan/lyrics";
import { recallKit } from "@/fan/kit-session";
import { savePendingClip } from "@/fan/pending-clip";
import { useRequireAccess } from "@/hooks/use-require-access";
import { useReturnToInvitation } from "@/hooks/use-return-to-invitation";
import { haptics } from "@/lib/haptics";
import { secondsForVoiceOver } from "@/lib/copy";
import { theme } from "@/theme";

type CameraPhase = "pregatire" | "gata" | "numaratoare" | "filmare" | "salvare";

interface ActiveCapture {
  sequence: number;
  startedAt: number;
  audioOffsetMs: number;
  stopRequestedAt: number | null;
  discard: boolean;
  startFeedbackSent: boolean;
}

const PREPARATION_ERROR = "Nu pot încărca piesa. Încearcă din nou.";
const ACCESS_ERROR = "Acces refuzat. Verifică numele de utilizator și parola.";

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
  const closeToInvitation = useReturnToInvitation(token);
  const hasAccess = useRequireAccess();
  const openedKit = token ? recallKit(token) : null;
  const kit = openedKit?.kit ?? null;
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraAvailableChecked, setCameraAvailableChecked] = useState(false);
  const [cameraUnavailable, setCameraUnavailable] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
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
    // CameraView.isAvailableAsync exists only on web and throws on iOS.
    // The simulator is the device without a camera; a real failure arrives through onMountError.
    setCameraUnavailable(!Device.isDevice);
    setCameraAvailableChecked(true);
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
      setPreparationError(error instanceof ApiRequestError && error.kind === "access" ? ACCESS_ERROR : PREPARATION_ERROR);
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
      setRecordingMessage("Filmarea nu s-a salvat. Filmează din nou.");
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
      setRecordingMessage(`Filmarea e prea scurtă. Filmează cel puțin ${kit.limits.min_seconds} s.`);
      transitionTo("gata");
      return;
    }

    if (foregroundRef.current) haptics.tap();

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
      setRecordingMessage("Nu am putut păstra filmarea. Filmează din nou.");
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
      setRecordingMessage("Filmarea nu a pornit. Încearcă din nou.");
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
      startFeedbackSent: false,
    };
    setElapsedMs(0);
    setLyricPosition(player.currentTime);
    transitionTo("filmare");
    void recording
      .then((result) => finishCapture(sequence, result))
      .catch(() => finishCapture(sequence, undefined));
  }, [finishCapture, kit, player, transitionTo]);

  const acknowledgeRecordingStart = useCallback(({ duration }: { duration: number }) => {
    const capture = captureRef.current;
    if (
      !capture || capture.discard || capture.startFeedbackSent || capture.stopRequestedAt !== null ||
      !foregroundRef.current || duration <= 0
    ) return;
    capture.startFeedbackSent = true;
    haptics.selection();
  }, []);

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
      setRecordingMessage("Piesa nu a pornit. Încearcă din nou.");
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
    // A countdown or seek can finish during the native back animation.
    phaseRef.current = "pregatire";
    countdownStartingRef.current = false;
    discardRecording();
    player.pause();
    closeToInvitation();
  }, [closeToInvitation, discardRecording, player]);

  const retryPreparation = useCallback(() => {
    void prepareAudio();
  }, [prepareAudio]);

  const lyric = kit ? currentLyricLine(kit.lyrics, lyricPosition) : null;
  const maxDurationMs = (kit?.limits.max_seconds ?? 1) * 1_000;
  const minDurationSeconds = kit?.limits.min_seconds ?? 0;
  const elapsedSeconds = Math.floor(elapsedMs / 1_000);
  const progress = Math.max(0, Math.min(1, elapsedMs / maxDurationMs));
  if (!hasAccess || !kit) {
    return (
      <CameraNotice onClose={hasAccess && token ? returnToInvitation : undefined}>
        <CaptureStatus title="Verific invitația…" />
      </CameraNotice>
    );
  }

  if (cameraUnavailable) {
    return (
      <CameraNotice onClose={returnToInvitation}>
        <CaptureStatus icon="video.slash" title="Camera nu e disponibilă" message="Alege o filmare din Poze." alert>
          <FilmingAction
            accessibilityLabel="Alege o filmare din Poze"
            label="Alege din Poze"
            icon="photo.on.rectangle"
            onPress={() => router.replace({ pathname: "/fan/kit/[token]/filmare", params: { token } } as never)}
          />
        </CaptureStatus>
      </CameraNotice>
    );
  }

  if (!permission) {
    return (
      <CameraNotice onClose={returnToInvitation}>
        <CaptureStatus title="Verific accesul la cameră…" />
      </CameraNotice>
    );
  }

  if (!permission.granted) {
    return (
      <CameraNotice onClose={returnToInvitation}>
        <CaptureStatus
          icon="camera.fill"
          title="Acces la cameră"
          message={permission.canAskAgain
            ? "Permite accesul la cameră ca să filmezi pe piesă."
            : "Seed nu are acces la cameră. Îl poți activa în Configurări."}
        >
          {permission.canAskAgain ? (
            <FilmingAction
              accessibilityLabel="Continuă la cererea de acces la cameră"
              label="Continuă"
              onPress={() => void requestPermission()}
            />
          ) : (
            <FilmingAction
              accessibilityLabel="Deschide Configurări pentru a permite accesul Seed la cameră."
              label="Deschide Configurări"
              icon="gearshape"
              onPress={() => void Linking.openSettings().catch(() => undefined)}
            />
          )}
        </CaptureStatus>
      </CameraNotice>
    );
  }

  const cameraCanMount = cameraAvailableChecked && !cameraUnavailable;
  const isCameraPhase = phase === "gata" || phase === "numaratoare" || phase === "filmare";
  const isRecording = phase === "filmare";
  const isCountingDown = phase === "numaratoare";

  return (
    <View style={styles.root}>
      <StatusBar hidden={isCameraPhase} style="light" />
      {cameraCanMount ? (
        <CameraView
          active={isForeground}
          facing="back"
          mode="video"
          mute
          onCameraReady={() => setCameraReady(true)}
          onMountError={() => {
            setCameraReady(false);
            setCameraUnavailable(true);
            setCameraAvailableChecked(true);
          }}
          onRecordingProgress={acknowledgeRecordingStart}
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          videoQuality="720p"
        />
      ) : null}

      {phase === "pregatire" ? (
        <CameraNotice onClose={returnToInvitation}>
          {preparationError ? (
            <CaptureStatus icon="music.note" title="Piesa nu e disponibilă" message={preparationError} alert>
              <FilmingAction
                accessibilityLabel="Încearcă din nou încărcarea piesei."
                label="Încearcă din nou"
                icon="arrow.clockwise"
                onPress={retryPreparation}
              />
            </CaptureStatus>
          ) : <CaptureStatus title="Pregătesc piesa…" />}
        </CameraNotice>
      ) : phase === "salvare" ? (
        <CameraNotice>
          <CaptureStatus title="Pregătesc filmarea…" />
        </CameraNotice>
      ) : (
        <>
          <View pointerEvents="none" style={styles.cameraShade} />
          <SafeAreaView style={styles.safeArea}>
            <View style={styles.topBar}>
              <CaptureGlassButton
                icon="xmark"
                label={isRecording
                  ? "Renunță la filmare și revino la invitație."
                  : "Închide camera și revino la invitație."}
                onPress={returnToInvitation}
              />
              <View style={styles.readout}>
                <Text numberOfLines={1} style={styles.songTitle}>{kit.title}</Text>
                {isRecording ? (
                  <View style={styles.timer}>
                    <View style={styles.recordingDot} />
                    <Text
                      accessibilityLabel={`Durata filmării, ${secondsForVoiceOver(elapsedSeconds)}.`}
                      style={styles.elapsed}
                    >
                      {Math.floor(elapsedSeconds / 60)}:{String(elapsedSeconds % 60).padStart(2, "0")}
                    </Text>
                  </View>
                ) : <Text style={styles.readoutHint}>Auzi piesa cât filmezi</Text>}
              </View>
              <View style={styles.topBarSpacer} />
            </View>

            {isCountingDown && (
              <View pointerEvents="none" style={styles.countdownOverlay}>
                <View style={styles.countdownBadge}>
                  <Text accessibilityLiveRegion="assertive" style={styles.countdownText}>{countdown}</Text>
                </View>
              </View>
            )}

            <View style={styles.bottomControls}>
              {isRecording && lyric && (
                <View pointerEvents="none" style={[styles.lyricBackdrop, { maxWidth: screenWidth * kit.layout.max_width }]}>
                  <LyricWords
                    line={lyric}
                    positionSeconds={lyricPosition}
                    adjustsFontSizeToFit
                    minimumFontScale={0.65}
                    numberOfLines={3}
                    style={[styles.lyricText, { fontSize: Math.min(28, screenHeight * kit.layout.font_size) }]}
                  />
                </View>
              )}
              {!isCountingDown && (
                <View style={styles.guidance}>
                  {isRecording ? (
                    <Text style={styles.instruction}>
                      {elapsedSeconds < minDurationSeconds
                        ? `Filmează cel puțin ${minDurationSeconds} s.`
                        : "Atinge pentru a opri filmarea."}
                    </Text>
                  ) : recordingMessage ? (
                    <View style={styles.recordingAlert}>
                      <Icon name="exclamationmark.circle.fill" color={filmingColors.text} size={16} />
                      <Text accessibilityRole="alert" style={[styles.instruction, styles.alertText]}>{recordingMessage}</Text>
                    </View>
                  ) : (
                    <Text style={styles.instruction}>Ridică volumul. Piesa și filmarea pornesc după 3, 2, 1.</Text>
                  )}
                  {!isRecording && (
                    <Text style={styles.guidanceDetail}>
                      {kit.limits.min_seconds}–{kit.limits.max_seconds} s · Fără oameni în cadru
                    </Text>
                  )}
                </View>
              )}
              <CaptureShutter
                disabled={isCountingDown || (!isRecording && (!cameraReady || !audioReady || captureBusy))}
                isRecording={isRecording}
                onPress={isRecording ? stopRecording : () => void beginCountdown()}
                progress={progress}
              />
            </View>
          </SafeAreaView>
        </>
      )}
    </View>
  );
}

function CameraNotice({ onClose, children }: { onClose?: () => void; children: ReactNode }) {
  return (
    <SafeAreaView style={[styles.root, styles.safeArea]}>
      <View style={styles.noticeHeader}>
        {onClose && <CaptureGlassButton icon="xmark" label="Înapoi la invitație" onPress={onClose} />}
      </View>
      <ScrollView contentContainerStyle={styles.noticeContent} contentInsetAdjustmentBehavior="never">
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const ringRadius = 43;
const ringCircumference = 2 * Math.PI * ringRadius;
const recordColor = "#FF453A";

function CaptureShutter({ disabled, isRecording, onPress, progress }: {
  disabled: boolean;
  isRecording: boolean;
  onPress: () => void;
  progress: number;
}) {
  return (
    <Pressable
      accessibilityLabel={isRecording ? "Oprește filmarea" : "Pornește numărătoarea pentru filmare"}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.shutter, pressed && styles.shutterPressed, disabled && styles.shutterDisabled]}
    >
      {isRecording && (
        <Svg height={92} style={StyleSheet.absoluteFill} viewBox="0 0 100 100" width={92}>
          <Circle cx={50} cy={50} fill="none" r={ringRadius} stroke="rgba(255,255,255,0.42)" strokeWidth={4} />
          <Circle
            cx={50}
            cy={50}
            fill="none"
            r={ringRadius}
            rotation={-90}
            originX={50}
            originY={50}
            stroke={recordColor}
            strokeDasharray={`${ringCircumference}`}
            strokeDashoffset={ringCircumference * (1 - progress)}
            strokeLinecap="round"
            strokeWidth={4}
          />
        </Svg>
      )}
      <View style={styles.shutterRing}>
        <View style={[styles.shutterCore, isRecording && styles.shutterStop]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  cameraShade: {
    ...StyleSheet.absoluteFill,
    experimental_backgroundImage: "linear-gradient(to bottom, #000 0%, transparent 28%, transparent 56%, #000 100%)",
  },
  safeArea: { flex: 1, paddingHorizontal: 16 },
  noticeHeader: { minHeight: 52, justifyContent: "center" },
  noticeContent: { flexGrow: 1, justifyContent: "center", padding: 16 },
  topBar: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 4 },
  topBarSpacer: { width: 48 },
  readout: {
    flex: 1,
    maxWidth: 216,
    marginHorizontal: "auto",
    alignItems: "center",
    gap: 2,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderCurve: "continuous",
    backgroundColor: "rgba(0, 0, 0, 0.72)",
  },
  songTitle: { color: filmingColors.text, fontSize: 14, fontWeight: "600", textAlign: "center" },
  readoutHint: { color: "#D1D1D6", fontSize: 12, textAlign: "center" },
  timer: { flexDirection: "row", alignItems: "center", gap: 6 },
  recordingDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: recordColor },
  elapsed: { color: filmingColors.text, fontSize: 13, fontWeight: "600", fontVariant: ["tabular-nums"] },
  countdownOverlay: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  countdownBadge: {
    minWidth: 112,
    minHeight: 112,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 64,
    backgroundColor: "rgba(0, 0, 0, 0.76)",
  },
  countdownText: { color: filmingColors.text, fontSize: 76, fontWeight: "700", fontVariant: ["tabular-nums"] },
  bottomControls: { marginTop: "auto", alignItems: "center", paddingBottom: 14, gap: 8 },
  lyricBackdrop: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderCurve: "continuous",
    backgroundColor: "rgba(0, 0, 0, 0.82)",
  },
  lyricText: { color: filmingColors.text, fontFamily: theme.fonts.emphasis, textAlign: "center" },
  guidance: {
    maxWidth: 300,
    gap: 3,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderCurve: "continuous",
    backgroundColor: "rgba(0, 0, 0, 0.76)",
  },
  instruction: { color: filmingColors.text, fontSize: 13, fontWeight: "500", textAlign: "center" },
  guidanceDetail: { color: "#D1D1D6", fontSize: 12, textAlign: "center" },
  recordingAlert: { flexDirection: "row", alignItems: "center", gap: 6 },
  alertText: { flexShrink: 1 },
  shutter: { width: 92, height: 92, alignItems: "center", justifyContent: "center" },
  shutterRing: {
    width: 68,
    height: 68,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: filmingColors.text,
    borderRadius: 34,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
  },
  shutterCore: { width: 54, height: 54, borderRadius: 27, backgroundColor: recordColor },
  shutterStop: { width: 28, height: 28, borderRadius: 6, borderCurve: "continuous" },
  shutterPressed: { transform: [{ scale: 0.95 }] },
  shutterDisabled: { opacity: 0.55 },
});
