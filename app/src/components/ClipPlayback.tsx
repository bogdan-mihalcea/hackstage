import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo, Animated, Modal, PanResponder, Pressable, StyleSheet, Text, View,
  useWindowDimensions, type StyleProp, type ViewStyle,
} from "react-native";
import { useEvent, useEventListener } from "expo";
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from "expo-glass-effect";
import { Image } from "expo-image";
import { VideoView, type VideoPlayer } from "expo-video";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

import { ClipSeekBar } from "@/components/ClipSeekBar";
import { FanClipDisclosure, fanClipColors } from "@/components/FanClipAppearance";
import { Icon } from "@/components/Icon";
import { theme } from "@/theme";

interface ClipPlaybackProps {
  player: VideoPlayer;
  posterSource: { uri: string; headers: Record<string, string> } | null;
  posterFit: "contain" | "cover";
  inlineFrame: StyleProp<ViewStyle>;
  shortFrame: boolean;
  showInlineTime: boolean;
  focused: boolean;
  accessibilityLabel?: string;
  accentColor: string;
  aiLabel?: string;
  fanResult: boolean;
}

const supportsGlass = isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
const controlsTimeout = 2500;

function formatTime(seconds: number) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function GlassBackground({ glass, fanResult = false }: { glass: boolean; fanResult?: boolean }) {
  return glass ? (
    <GlassView
      colorScheme="dark"
      glassEffectStyle="regular"
      pointerEvents="none"
      style={styles.glass}
      tintColor={fanResult ? fanClipColors.glass : theme.colors.glass}
    />
  ) : <View pointerEvents="none" style={[styles.glass, fanResult ? styles.fanOpaque : styles.opaque]} />;
}

function usePlaybackAccessibility() {
  const [reduceMotion, setReduceMotion] = useState(true);
  const [reduceTransparency, setReduceTransparency] = useState(true);
  const [screenReader, setScreenReader] = useState(false);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (active) setReduceMotion(value); });
    void AccessibilityInfo.isReduceTransparencyEnabled().then((value) => { if (active) setReduceTransparency(value); });
    void AccessibilityInfo.isScreenReaderEnabled().then((value) => { if (active) setScreenReader(value); });
    const subscriptions = [
      AccessibilityInfo.addEventListener("reduceMotionChanged", setReduceMotion),
      AccessibilityInfo.addEventListener("reduceTransparencyChanged", setReduceTransparency),
      AccessibilityInfo.addEventListener("screenReaderChanged", setScreenReader),
    ];
    return () => {
      active = false;
      subscriptions.forEach((subscription) => subscription.remove());
    };
  }, []);

  return { reduceMotion, glass: supportsGlass && !reduceTransparency, screenReader };
}

export function ClipPlayback({
  player, posterSource, posterFit, inlineFrame, shortFrame, showInlineTime, focused,
  accessibilityLabel, accentColor, aiLabel, fanResult,
}: ClipPlaybackProps) {
  const { isPlaying: playing } = useEvent(player, "playingChange", { isPlaying: player.playing });
  const { muted } = useEvent(player, "mutedChange", { muted: player.muted });
  const [time, setTime] = useState(() => player.currentTime);
  const [ended, setEnded] = useState(false);
  const [showPoster, setShowPoster] = useState(() => !player.playing && player.currentTime === 0);
  const [firstFrameReady, setFirstFrameReady] = useState(false);
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const [controlsHidden, setControlsHidden] = useState(false);
  const [interaction, setInteraction] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const { reduceMotion, glass, screenReader } = usePlaybackAccessibility();
  const { height: windowHeight } = useWindowDimensions();
  const drag = useRef(new Animated.Value(0)).current;
  const isPlaying = playing && !ended;
  const isScrubbing = scrubTime !== null;
  const showControls = !isPlaying || !controlsHidden || screenReader || isScrubbing;
  const duration = Number.isFinite(player.duration) ? Math.max(0, player.duration) : 0;
  const position = ended && !isScrubbing ? duration : Math.max(0, Math.min(scrubTime ?? time, duration));

  useEventListener(player, "timeUpdate", ({ currentTime }) => {
    if (Number.isFinite(currentTime)) setTime(currentTime);
  });
  useEventListener(player, "playToEnd", () => {
    setEnded(true);
    setControlsHidden(false);
  });

  useEffect(() => {
    if (!isPlaying || isScrubbing || screenReader) return;
    const timer = setTimeout(() => setControlsHidden(true), controlsTimeout);
    return () => clearTimeout(timer);
  }, [interaction, isPlaying, isScrubbing, screenReader]);

  const revealControls = useCallback(() => {
    setControlsHidden(false);
    setInteraction((value) => value + 1);
  }, []);

  const closeFullscreen = useCallback(() => {
    setScrubTime(null);
    setFullscreen(false);
    revealControls();
  }, [revealControls]);

  useEffect(() => {
    if (!focused && fullscreen) closeFullscreen();
  }, [closeFullscreen, focused, fullscreen]);

  const fullscreenPan = useMemo(() => {
    const settle = (dismiss: boolean) => {
      if (reduceMotion) {
        if (dismiss) closeFullscreen();
        return;
      }
      Animated.timing(drag, {
        toValue: dismiss ? windowHeight : 0,
        duration: dismiss ? 180 : 160,
        useNativeDriver: true,
      }).start(({ finished }) => { if (finished && dismiss) closeFullscreen(); });
    };
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, { dx, dy }) => dy > 12 && dy > Math.abs(dx) * 1.4,
      onPanResponderGrant: () => drag.stopAnimation(),
      onPanResponderMove: (_, { dy }) => { if (!reduceMotion) drag.setValue(Math.max(0, dy)); },
      onPanResponderRelease: (_, { dy, vy }) => settle(dy > 110 || (dy > 40 && vy > 0.75)),
      onPanResponderTerminate: () => settle(false),
    });
  }, [closeFullscreen, drag, reduceMotion, windowHeight]);

  const openFullscreen = () => {
    drag.setValue(0);
    setScrubTime(null);
    setFullscreen(true);
    revealControls();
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

  const playbackLabel = isPlaying ? "Pune pauză" : ended ? "Redă din nou" : "Redă clipul";
  const playbackAccessibilityLabel = accessibilityLabel ? `${playbackLabel}. ${accessibilityLabel}` : playbackLabel;
  const playbackIcon = isPlaying ? "pause.fill" : ended ? "arrow.counterclockwise" : "play.fill";
  const pressedColor = fanResult ? fanClipColors.muted : theme.colors.text;
  const fanDisclosure = fanResult && aiLabel ? (
    <View pointerEvents="none" style={styles.disclosure}>
      <FanClipDisclosure label={aiLabel} />
    </View>
  ) : null;
  const fullScreenControl = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={fullscreen ? "Închide ecranul complet" : "Deschide pe tot ecranul"}
      onPress={fullscreen ? closeFullscreen : openFullscreen}
      style={styles.roundButton}
    >
      {({ pressed }) => (
        <>
          <GlassBackground glass={glass} fanResult={fanResult} />
          <Icon
            name={fullscreen ? "xmark" : "arrow.up.left.and.arrow.down.right"}
            color={pressed ? pressedColor : accentColor}
            size={18}
          />
        </>
      )}
    </Pressable>
  );
  const controls = showControls ? (
    <View pointerEvents="box-none" style={[styles.controls, fanResult && styles.fanControls]}>
      <GlassBackground glass={glass} fanResult={fanResult} />
      {fanResult ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={playbackAccessibilityLabel}
          onPress={togglePlayback}
          style={styles.roundButton}
        >
          {({ pressed }) => <Icon name={playbackIcon} size={16} color={pressed ? pressedColor : accentColor} />}
        </Pressable>
      ) : null}
      <ClipSeekBar accentColor={accentColor} duration={duration} position={position} onScrub={setScrubTime} onSeek={seek} />
      {fullscreen || showInlineTime ? (
        <Text accessible={false} maxFontSizeMultiplier={2} numberOfLines={1} style={[styles.time, fanResult && styles.fanTime]}>
          {formatTime(position)} / {formatTime(duration)}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={muted ? "Pornește sunetul" : "Oprește sunetul"}
        onPressIn={revealControls}
        onPress={() => { player.muted = !player.muted; }}
        style={styles.roundButton}
      >
        {({ pressed }) => (
          <Icon
            name={muted ? "speaker.slash.fill" : "speaker.wave.2.fill"}
            size={17}
            color={pressed ? pressedColor : accentColor}
          />
        )}
      </Pressable>
    </View>
  ) : null;

  const media = (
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
        <Image
          contentFit={fullscreen ? "contain" : posterFit}
          pointerEvents="none"
          source={posterSource}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      <View style={StyleSheet.absoluteFill} {...(fullscreen ? fullscreenPan.panHandlers : undefined)}>
        <Pressable
          accessible={!fanResult || !showControls}
          accessibilityRole="button"
          accessibilityLabel={playbackAccessibilityLabel}
          onPress={togglePlayback}
          style={[styles.playSurface, !fullscreen && shortFrame && styles.shortPlaySurface]}
        >
          {({ pressed }) => !fanResult && showControls ? (
            <View style={[styles.roundButton, (fullscreen || !shortFrame) && styles.playButton]}>
              <GlassBackground glass={glass} />
              <Icon name={playbackIcon} size={20} color={pressed ? theme.colors.text : accentColor} />
            </View>
          ) : null}
        </Pressable>
      </View>
    </>
  );

  // Only one video surface is mounted. Both presentations use the same VideoPlayer and state.
  if (!fullscreen) {
    return (
      <View style={inlineFrame}>
        {media}
        <View pointerEvents="box-none" style={fanResult ? styles.fanInlineTop : styles.inlineTop}>
          {fanDisclosure}
          {fullScreenControl}
        </View>
        <View pointerEvents="box-none" style={[styles.inlineBottom, fanResult && styles.fanInlineBottom]}>{controls}</View>
      </View>
    );
  }

  return (
    <>
      <View style={inlineFrame} />
      <Modal animationType="none" transparent onRequestClose={closeFullscreen}>
        <SafeAreaProvider style={styles.backdrop}>
          <Animated.View
            accessibilityViewIsModal
            onAccessibilityEscape={closeFullscreen}
            style={[styles.backdrop, { transform: [{ translateY: drag }] }]}
          >
            {media}
            <SafeAreaView pointerEvents="box-none" edges={["top", "left", "right"]} style={styles.fullscreenTop}>
              {fanResult ? fanDisclosure : aiLabel ? <Text style={styles.aiLabel}>{aiLabel}</Text> : null}
              {fullScreenControl}
            </SafeAreaView>
            <SafeAreaView pointerEvents="box-none" edges={["bottom", "left", "right"]} style={styles.fullscreenBottom}>
              {controls}
            </SafeAreaView>
          </Animated.View>
        </SafeAreaProvider>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: theme.colors.background },
  glass: { ...StyleSheet.absoluteFill, borderRadius: theme.radii.pill },
  opaque: { backgroundColor: theme.colors.raised, borderWidth: 1, borderColor: theme.colors.muted },
  fanOpaque: { backgroundColor: "#1C1C1D", borderWidth: 1, borderColor: "#4A4A4A" },
  roundButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  playButton: { width: 52, height: 52 },
  playSurface: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  shortPlaySurface: { alignItems: "flex-start", justifyContent: "flex-start", padding: 6 },
  controls: { flexDirection: "row", alignItems: "center", gap: 4, paddingLeft: 8, paddingRight: 2, minHeight: 44 },
  fanControls: { paddingLeft: 0, paddingRight: 0, gap: 0 },
  time: { flexShrink: 1, color: theme.colors.text, fontFamily: theme.fonts.body, fontSize: 11, fontVariant: ["tabular-nums"] },
  fanTime: { marginLeft: 8, fontFamily: "Menlo", fontSize: 10, fontWeight: "600" },
  inlineTop: { position: "absolute", top: 6, right: 6 },
  fanInlineTop: {
    position: "absolute", top: 10, left: 10, right: 10,
    flexDirection: "row", alignItems: "flex-start", justifyContent: "flex-end", gap: 8,
  },
  inlineBottom: { position: "absolute", bottom: 6, left: 6, right: 6 },
  fanInlineBottom: { bottom: 10, left: 10, right: 10 },
  disclosure: { marginRight: "auto", flexShrink: 1 },
  fullscreenTop: {
    position: "absolute", top: 0, left: 0, right: 0,
    flexDirection: "row", alignItems: "flex-start", justifyContent: "flex-end", gap: 12, padding: 12,
  },
  fullscreenBottom: { position: "absolute", bottom: 0, left: 0, right: 0, padding: 12 },
  aiLabel: {
    ...theme.type.overline,
    marginRight: "auto", flexShrink: 1,
    color: theme.colors.ai, backgroundColor: theme.colors.surface, borderColor: theme.colors.ai,
    borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8,
  },
});
