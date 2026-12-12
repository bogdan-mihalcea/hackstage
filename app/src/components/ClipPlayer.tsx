import { useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, View, useWindowDimensions, type GestureResponderEvent } from "react-native";
import { Image } from "expo-image";
import { useEvent, useEventListener } from "expo";
import { useIsFocused } from "expo-router";
import { VideoView, useVideoPlayer, type VideoPlayer } from "expo-video";
import Animated, { FadeOut, ReduceMotion } from "react-native-reanimated";

import { mediaHeaders } from "@/api/http";
import { getApiOrigin } from "@/api/server";
import { Icon } from "@/components/Icon";
import { theme } from "@/theme";

interface ClipPlayerProps {
  videoUrl: string | null;
  posterUrl: string | null;
  /** A cached file to play without authenticated network requests. */
  localUri?: string;
  /** Show a loading frame when the media is being prepared outside the player. */
  loadingLabel?: string;
  /** Fill the loading frame with a local preview while the clip is prepared. */
  loadingPreview?: ReactNode;
  /** Start playback once, when this mounted player becomes ready. */
  autoPlay?: boolean;
  /** A fan's private clip: its media is served only to the key that made it. */
  fanKey?: string;
  /** A smaller frame, for a clip shown as an example next to other content. */
  compact?: boolean;
  /** Override the default height limit. null sizes the frame to the content width. */
  maxFrameHeight?: number | null;
  /** Accessible name for an artist clip with a known format and version. */
  accessibilityLabel?: string;
  accentColor?: string;
}

function isConfiguredMediaUrl(value: string | null): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.origin === new URL(getApiOrigin()).origin && !url.username && !url.password;
  } catch {
    return false;
  }
}

function Placeholder({ label }: { label: string }) {
  return (
    <View style={styles.placeholder}>
      <Icon name="play.fill" size={28} color={theme.colors.ai} />
      <Text style={styles.placeholderText}>{label}</Text>
    </View>
  );
}

const hideControlsAfter = 2500;
const controlsFade = FadeOut.duration(180).reduceMotion(ReduceMotion.System);

function formatTime(seconds: number) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function ClipPlayback({
  player, posterSource, showTime, accessibilityLabel, accentColor,
}: {
  player: VideoPlayer;
  posterSource: { uri: string; headers: Record<string, string> } | null;
  showTime: boolean;
  accessibilityLabel?: string;
  accentColor: string;
}) {
  const { isPlaying: playing } = useEvent(player, "playingChange", { isPlaying: player.playing });
  const { muted } = useEvent(player, "mutedChange", { muted: player.muted });
  const [time, setTime] = useState(() => player.currentTime);
  const [ended, setEnded] = useState(false);
  const [showPoster, setShowPoster] = useState(() => !player.playing && player.currentTime === 0);
  const [firstFrameReady, setFirstFrameReady] = useState(false);
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const [controlsHidden, setControlsHidden] = useState(false);
  const [interaction, setInteraction] = useState(0);
  const [trackWidth, setTrackWidth] = useState(0);
  const trackLeft = useRef(0);
  const isPlaying = playing && !ended;
  const isScrubbing = scrubTime !== null;
  const duration = Number.isFinite(player.duration) ? Math.max(0, player.duration) : 0;
  const position = ended && !isScrubbing ? duration : Math.max(0, Math.min(scrubTime ?? time, duration));

  useEventListener(player, "timeUpdate", ({ currentTime }) => {
    if (Number.isFinite(currentTime)) setTime(currentTime);
  });
  useEventListener(player, "playToEnd", () => {
    setEnded(true);
    setControlsHidden(false);
  });

  // Moving on to another screen (for example, to film) must not leave the clip playing behind it.
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) player.pause();
  }, [focused, player]);

  useEffect(() => {
    if (!isPlaying || isScrubbing) return;
    const timer = setTimeout(() => setControlsHidden(true), hideControlsAfter);
    return () => clearTimeout(timer);
  }, [interaction, isPlaying, isScrubbing]);

  const revealControls = () => {
    setControlsHidden(false);
    setInteraction((value) => value + 1);
  };

  const togglePlayback = () => {
    revealControls();
    if (isPlaying) {
      player.pause();
      return;
    }

    setShowPoster(false);
    if (ended) {
      setEnded(false);
      setTime(0);
      player.replay();
    } else {
      player.play();
    }
  };

  const seek = (seconds: number) => {
    if (!duration) return;
    const target = Math.max(0, Math.min(seconds, duration));
    setShowPoster(false);
    setEnded(target === duration && !isPlaying);
    setTime(target);
    player.currentTime = target;
    revealControls();
  };

  const timeAtTouch = ({ nativeEvent: { pageX } }: GestureResponderEvent) =>
    (Math.max(0, Math.min(pageX - trackLeft.current, trackWidth)) / trackWidth) * duration;

  const playbackLabel = isPlaying ? "Pune pauză" : ended ? "Redă din nou" : "Redă clipul";
  const displayTime = formatTime(position);
  const displayDuration = formatTime(duration);

  return (
    <>
      <VideoView
        accessibilityElementsHidden
        allowsPictureInPicture={false}
        allowsVideoFrameAnalysis={false}
        contentFit="contain"
        fullscreenOptions={{ enable: false }}
        nativeControls={false}
        onFirstFrameRender={() => setFirstFrameReady(true)}
        player={player}
        pointerEvents="none"
        startsPictureInPictureAutomatically={false}
        style={StyleSheet.absoluteFill}
      />
      {posterSource && (showPoster || !firstFrameReady) ? (
        <Image contentFit="cover" pointerEvents="none" source={posterSource} style={StyleSheet.absoluteFill} />
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ? `${playbackLabel}. ${accessibilityLabel}` : playbackLabel}
        onPress={togglePlayback}
        style={styles.playSurface}
      >
        {({ pressed }) => !isPlaying ? (
          <View style={[styles.playButton, pressed && styles.pressed]}>
            <Icon name={ended ? "arrow.counterclockwise" : "play.fill"} size={20} color={theme.colors.fanText} />
          </View>
        ) : null}
      </Pressable>
      {(!isPlaying || !controlsHidden) ? (
        <Animated.View exiting={controlsFade} pointerEvents="box-none" style={[styles.controls, !showTime && styles.narrowControls]}>
          <View
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel="Poziția redării"
            accessibilityState={{ disabled: !duration }}
            accessibilityValue={{ text: `${Math.floor(position)} din ${Math.floor(duration)} secunde` }}
            accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
            onAccessibilityAction={({ nativeEvent: { actionName } }) => {
              if (actionName === "increment") seek(position + 1);
              if (actionName === "decrement") seek(position - 1);
            }}
            onLayout={({ nativeEvent }) => setTrackWidth(nativeEvent.layout.width)}
            onStartShouldSetResponder={() => duration > 0 && trackWidth > 0}
            onResponderGrant={(event) => {
              const { locationX, pageX } = event.nativeEvent;
              trackLeft.current = pageX - locationX;
              revealControls();
              setScrubTime(timeAtTouch(event));
            }}
            onResponderMove={(event) => setScrubTime(timeAtTouch(event))}
            onResponderRelease={(event) => {
              seek(timeAtTouch(event));
              setScrubTime(null);
            }}
            onResponderTerminate={() => setScrubTime(null)}
            style={styles.seekTarget}
          >
            <View pointerEvents="none" style={styles.track}>
              <View style={[styles.progress, { width: `${duration ? (position / duration) * 100 : 0}%`, backgroundColor: accentColor }]} />
            </View>
          </View>
          {showTime ? (
            <Text accessible={false} numberOfLines={1} style={styles.time}>
              {displayTime} / {displayDuration}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={muted ? "Pornește sunetul" : "Oprește sunetul"}
            accessibilityState={{ selected: muted }}
            onPressIn={revealControls}
            onPress={() => { player.muted = !player.muted; }}
            style={({ pressed }) => [styles.muteButton, pressed && styles.pressed]}
          >
            <Icon name={muted ? "speaker.slash.fill" : "speaker.wave.2.fill"} size={17} color={accentColor} />
          </Pressable>
        </Animated.View>
      ) : null}
    </>
  );
}

export function ClipPlayer({
  videoUrl, posterUrl, localUri, loadingLabel, loadingPreview, autoPlay = false,
  fanKey, compact = false, maxFrameHeight, accessibilityLabel, accentColor = theme.colors.fanText,
}: ClipPlayerProps) {
  // Explicit size: a full-width 9:16 frame would fill the whole screen.
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const contentWidth = windowWidth - 2 * theme.spacing.md;
  const heightLimit = maxFrameHeight === null ? Infinity : maxFrameHeight ?? windowHeight * (compact ? 0.3 : 0.52);
  const frameHeight = Math.round(Math.min(heightLimit, (contentWidth * 16) / 9));
  const frameWidth = Math.round((frameHeight * 9) / 16);
  const frameStyle = [styles.frame, { height: frameHeight, width: frameWidth }];
  const player = useVideoPlayer(null, (instance) => {
    instance.loop = false;
    instance.muted = false;
    instance.audioMixingMode = "doNotMix";
    instance.timeUpdateEventInterval = 0.1;
  });
  const { status, error: playerError } = useEvent(player, "statusChange", {
    status: player.status,
    error: undefined,
  });
  const [headersReady, setHeadersReady] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [posterSource, setPosterSource] = useState<{ uri: string; headers: Record<string, string> } | null>(null);
  const [retry, setRetry] = useState(0);
  const validVideoUrl = isConfiguredMediaUrl(videoUrl);
  const focused = useIsFocused();
  const autoPlayHandled = useRef(false);

  useEffect(() => {
    let active = true;
    setHeadersReady(false);
    setRequestError(null);
    setPosterSource(null);

    if (localUri) {
      void player.replaceAsync({ uri: localUri }).then(() => {
        if (active) setHeadersReady(true);
      }).catch((error: unknown) => {
        if (active) setRequestError(error instanceof Error ? error.message : "Clipul nu s-a putut încărca.");
      });
      return () => { active = false; };
    }

    if (!validVideoUrl || videoUrl === null) return () => { active = false; };

    void Promise.all([
      mediaHeaders(videoUrl, fanKey),
      isConfiguredMediaUrl(posterUrl) ? mediaHeaders(posterUrl, fanKey) : Promise.resolve(null),
    ]).then(async ([videoHeaders, posterHeaders]) => {
      if (!active) return;
      if (posterUrl && posterHeaders) setPosterSource({ uri: posterUrl, headers: posterHeaders });
      await player.replaceAsync({ uri: videoUrl, headers: videoHeaders });
      if (active) setHeadersReady(true);
    }).catch((error: unknown) => {
      if (active) setRequestError(error instanceof Error ? error.message : "Clipul nu s-a putut încărca.");
    });

    return () => { active = false; };
  }, [fanKey, localUri, player, posterUrl, retry, validVideoUrl, videoUrl]);

  useEffect(() => {
    if (!autoPlay || autoPlayHandled.current || !headersReady || status !== "readyToPlay") return;
    autoPlayHandled.current = true;
    if (focused && AppState.currentState === "active") {
      player.muted = false;
      player.play();
    }
  }, [autoPlay, focused, headersReady, player, status]);

  if (!localUri && !validVideoUrl) {
    // Keep an empty, full-width invitation frame compact since there's no video to size.
    const placeholderStyle = maxFrameHeight === null
      ? [styles.frame, { width: contentWidth, aspectRatio: 6 / 5 }]
      : frameStyle;
    return (
      <View style={placeholderStyle}>
        {loadingPreview ?? (loadingLabel ? (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator color={theme.colors.ai} />
            <Text style={styles.stateText}>{loadingLabel}</Text>
          </View>
        ) : <Placeholder label="Clipul nu e încă disponibil." />)}
      </View>
    );
  }

  const errorMessage = requestError ?? (status === "error" ? playerError?.message ?? "Clipul nu s-a putut încărca." : null);
  if (errorMessage) {
    return (
      <View style={frameStyle}>
        {posterSource ? <Image contentFit="cover" source={posterSource} style={StyleSheet.absoluteFill} /> : null}
        <View style={styles.errorOverlay}>
          <Text accessibilityRole="alert" style={styles.stateText}>Nu pot reda clipul. Încearcă din nou.</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Încearcă din nou redarea clipului."
            onPress={() => setRetry((value) => value + 1)}
            style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
          >
            <Text style={styles.retryText}>Încearcă din nou</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (!headersReady || status === "idle" || status === "loading") {
    return (
      <View style={frameStyle}>
        {posterSource ? <Image contentFit="cover" source={posterSource} style={StyleSheet.absoluteFill} /> : null}
        <View style={styles.loadingOverlay}>
          <ActivityIndicator color={theme.colors.ai} />
          <Text style={styles.stateText}>Încarc clipul…</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={frameStyle}>
      <ClipPlayback
        accessibilityLabel={accessibilityLabel}
        accentColor={accentColor}
        player={player}
        posterSource={posterSource}
        showTime={frameWidth >= 178}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    alignSelf: "center",
    overflow: "hidden",
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  placeholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    padding: theme.spacing.lg,
    backgroundColor: theme.colors.surface,
  },
  placeholderText: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.md,
    backgroundColor: theme.colors.background,
  },
  errorOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    backgroundColor: theme.colors.background,
  },
  stateText: {
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  retryButton: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.raised,
    borderWidth: 1,
    borderColor: theme.colors.muted,
  },
  retryText: {
    color: theme.colors.text,
    fontFamily: theme.fonts.emphasis,
    fontSize: 14,
  },
  playSurface: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  playButton: {
    width: 44,
    height: 44,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.mediaScrim,
    alignItems: "center",
    justifyContent: "center",
  },
  controls: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingLeft: theme.spacing.sm,
    backgroundColor: theme.colors.mediaScrim,
  },
  narrowControls: {
    gap: theme.spacing.xs,
    paddingLeft: theme.spacing.xs,
  },
  seekTarget: {
    flex: 1,
    minWidth: 44,
    height: 44,
    justifyContent: "center",
  },
  track: {
    height: 3,
    overflow: "hidden",
    borderRadius: theme.radii.pill,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
  },
  progress: {
    height: "100%",
  },
  time: {
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: 11,
    fontVariant: ["tabular-nums"],
    flexShrink: 1,
  },
  muteButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.78,
  },
});
