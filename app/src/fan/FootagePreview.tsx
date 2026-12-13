import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useEvent, useEventListener } from "expo";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useIsFocused } from "expo-router";
import { VideoView, useVideoPlayer } from "expo-video";

import type { KitOpenResponse } from "@/api/types";
import { Icon } from "@/components/Icon";
import { LyricWords } from "@/components/LyricWords";
import { CaptureGlassButton } from "@/fan/capture-ui";
import { filmingColors, filmingStyles } from "@/fan/filming-ui";
import { fetchKitAudioFile } from "@/fan/kit-audio";
import { currentLyricLine } from "@/fan/lyrics";
import { theme } from "@/theme";

const AUDIO_LOAD_TIMEOUT_MS = 6_000;

interface FootagePreviewProps {
  uri: string;
  token: string;
  kit: KitOpenResponse;
  exceedsDurationLimit: boolean;
  isSelecting: boolean;
}

export function FootagePreview({ uri, token, kit, exceedsDurationLimit, isSelecting }: FootagePreviewProps) {
  const { width, height } = useWindowDimensions();
  const frameHeight = Math.round(Math.min(Math.max(144, height - 525), height * 0.39, ((width - 40) * 16) / 9));
  const video = useVideoPlayer(uri, (player) => {
    player.muted = true;
    player.loop = false;
    player.audioMixingMode = "mixWithOthers";
    if (exceedsDurationLimit) player.timeUpdateEventInterval = 0.05;
  });
  const { status: videoStatus } = useEvent(video, "statusChange", { status: video.status });
  const audio = useAudioPlayer(null, { updateInterval: 100 });
  const audioStatus = useAudioPlayerStatus(audio);
  const [silent, setSilent] = useState(false);
  const [wantsPlayback, setWantsPlayback] = useState(true);
  const [loopCount, setLoopCount] = useState(0);
  const needsRewind = useRef(false);
  const isFocused = useIsFocused();
  const audioDuration = audioStatus.duration;
  const audioReady = audioStatus.isLoaded && audioDuration > 0;
  const ready = videoStatus === "readyToPlay" && (audioReady || silent);

  useEventListener(audio, "playbackStatusUpdate", (status) => {
    if (status.error || status.playbackState === "failed") setSilent(true);
  });

  useEffect(() => {
    let active = true;
    void fetchKitAudioFile({ token, audioUrl: kit.audio_url })
      .then(async (localUri) => {
        if (!active) return;
        await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
        if (active) {
          audio.replace({ uri: localUri });
          audio.loop = false;
        }
      })
      .catch(() => {
        if (active) setSilent(true);
      });
    return () => { active = false; };
  }, [audio, kit.audio_url, token]);

  useEffect(() => {
    if (audioReady || silent) return;
    const timer = setTimeout(() => setSilent(true), AUDIO_LOAD_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [audioReady, silent]);

  const pause = useCallback(() => {
    audio.pause();
    video.pause();
  }, [audio, video]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      if (state !== "active") {
        pause();
        setWantsPlayback(false);
      }
    });
    return () => subscription.remove();
  }, [pause]);

  useEffect(() => {
    if (!isFocused || isSelecting) setWantsPlayback(false);
  }, [isFocused, isSelecting]);

  const rewind = () => {
    if (needsRewind.current) return;
    needsRewind.current = true;
    pause();
    video.currentTime = 0;
    setLoopCount((count) => count + 1);
  };
  useEventListener(video, "playToEnd", rewind);
  useEventListener(video, "timeUpdate", ({ currentTime }) => {
    // A longer asset can still be returned by the picker. Match the montage's limit.
    if (exceedsDurationLimit && currentTime >= kit.limits.max_seconds && video.currentTime >= kit.limits.max_seconds) {
      rewind();
    }
  });

  useLayoutEffect(() => {
    if (!ready || !wantsPlayback || !isFocused || isSelecting || AppState.currentState !== "active") return;
    let active = true;
    const position = needsRewind.current ? 0 : video.currentTime;
    const withAudio = !silent && position < audioDuration;

    // The video owns the loop. Re-cue the song before every start, including a resume.
    void (async () => {
      try {
        if (withAudio) await audio.seekTo(position, 0, 0);
        if (!active || AppState.currentState !== "active") return;
        needsRewind.current = false;
        video.play();
        if (withAudio) audio.play();
      } catch {
        if (active) setSilent(true);
      }
    })();

    return () => {
      active = false;
      pause();
    };
  }, [audio, audioDuration, isFocused, isSelecting, loopCount, pause, ready, silent, video, wantsPlayback]);

  const lyricPosition = audioStatus.currentTime;
  const lyric = !silent && audioReady ? currentLyricLine(kit.lyrics, lyricPosition) : null;
  return (
    <View style={styles.preview}>
      <View style={[styles.frame, { height: frameHeight, width: Math.round(frameHeight * 9 / 16) }]}>
        <VideoView
          accessibilityLabel="Filmarea aleasă"
          allowsVideoFrameAnalysis={false}
          contentFit="contain"
          nativeControls={false}
          player={video}
          style={StyleSheet.absoluteFill}
        />
        <View pointerEvents="none" style={styles.disclosure}>
          <Text style={filmingStyles.disclosure}>Montaj asistat de AI</Text>
        </View>
        {!ready && (
          <View pointerEvents="none" style={styles.frameStatus}>
            {videoStatus === "error"
              ? <Icon name="video.slash" size={36} color={filmingColors.muted} />
              : <ActivityIndicator accessibilityLabel="Pregătesc redarea…" color={filmingColors.text} />}
          </View>
        )}
        {ready && (
          <View style={styles.playControl}>
            <CaptureGlassButton
              icon={wantsPlayback ? "pause.fill" : "play.fill"}
              label={wantsPlayback ? "Pauză" : "Redă filmarea"}
              disabled={isSelecting}
              onPress={() => setWantsPlayback(!wantsPlayback)}
            />
          </View>
        )}
      </View>
      {!silent && kit.lyrics.length > 0 && (
        <LyricWords
          line={lyric}
          positionSeconds={lyricPosition}
          adjustsFontSizeToFit
          minimumFontScale={0.75}
          numberOfLines={2}
          style={styles.lyric}
        />
      )}
      <Text style={styles.hint}>
        {silent
          ? "Nu pot reda fragmentul acum. Poți continua cu filmarea aleasă."
          : "În clip se aude doar piesa, fără sunetul filmării."}
      </Text>
      {videoStatus === "error" && (
        <Text accessibilityRole="alert" style={styles.hint}>Nu pot reda filmarea. Poți alege alta.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  preview: { alignItems: "center", gap: 8 },
  frame: {
    overflow: "hidden",
    borderRadius: 20,
    borderCurve: "continuous",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: filmingColors.border,
    backgroundColor: "#000",
  },
  disclosure: {
    position: "absolute",
    alignItems: "center",
    alignSelf: "center",
    top: 8,
    maxWidth: "90%",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderCurve: "continuous",
    backgroundColor: filmingColors.scrim,
  },
  frameStatus: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  playControl: { position: "absolute", right: 8, bottom: 8 },
  lyric: {
    alignSelf: "stretch",
    minHeight: 24,
    color: filmingColors.text,
    fontFamily: theme.fonts.emphasis,
    fontSize: 18,
    textAlign: "center",
  },
  hint: { ...filmingStyles.body, fontSize: 14, lineHeight: 19, textAlign: "center" },
});
