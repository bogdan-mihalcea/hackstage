import { useEffect, useRef, useState, type ReactNode } from "react";
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { useEvent } from "expo";
import { useIsFocused } from "expo-router";
import { useVideoPlayer } from "expo-video";

import { mediaHeaders } from "@/api/http";
import { getApiOrigin } from "@/api/server";
import { ClipPlayback } from "@/components/ClipPlayback";
import { FanClipDisclosure, fanClipColors, fanClipGutter } from "@/components/FanClipAppearance";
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
  /** The source clip’s disclosure, also shown when the inline label is offscreen. */
  aiLabel?: string;
  /** Use the wider fan-result frame and keep the disclosure on the media. */
  fanResult?: boolean;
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

export function ClipPlayer({
  videoUrl, posterUrl, localUri, loadingLabel, loadingPreview, autoPlay = false,
  fanKey, compact = false, maxFrameHeight, accessibilityLabel, accentColor = theme.colors.fanText,
  aiLabel, fanResult = false,
}: ClipPlayerProps) {
  // Explicit size: a full-width 9:16 frame would fill the whole screen.
  const { width: windowWidth, height: windowHeight, fontScale } = useWindowDimensions();
  const contentWidth = windowWidth - 2 * (fanResult ? fanClipGutter : theme.spacing.md);
  const heightLimit = maxFrameHeight === null ? Infinity : maxFrameHeight ?? windowHeight * (compact ? 0.3 : 0.52);
  const frameHeight = Math.round(Math.min(heightLimit, (contentWidth * 16) / 9));
  // Keep the controls usable when a short frame is constrained by surrounding content.
  const videoWidth = Math.round((frameHeight * 9) / 16);
  const frameWidth = fanResult ? contentWidth : Math.min(contentWidth, Math.max(136, videoWidth));
  const frameStyle = [styles.frame, { height: frameHeight, width: frameWidth }, fanResult && styles.fanFrame];
  const loadingColor = fanResult ? fanClipColors.accent : theme.colors.ai;
  const disclosure = fanResult && aiLabel ? (
    <View pointerEvents="none" style={styles.disclosure}>
      <FanClipDisclosure label={aiLabel} />
    </View>
  ) : null;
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
  const [playbackReady, setPlaybackReady] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [posterSource, setPosterSource] = useState<{ uri: string; headers: Record<string, string> } | null>(null);
  const [retry, setRetry] = useState(0);
  const validVideoUrl = isConfiguredMediaUrl(videoUrl);
  const focused = useIsFocused();
  const autoPlayHandled = useRef(false);

  useEffect(() => {
    let active = true;
    setHeadersReady(false);
    setPlaybackReady(false);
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
    if (headersReady && status === "readyToPlay") setPlaybackReady(true);
  }, [headersReady, status]);

  // Pause on route blur while keeping the player and its position for the return.
  useEffect(() => {
    if (!focused) player.pause();
  }, [focused, player]);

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
    const placeholderStyle = maxFrameHeight === null && !fanResult
      ? [styles.frame, { width: contentWidth, aspectRatio: 6 / 5 }]
      : frameStyle;
    return (
      <View style={placeholderStyle}>
        {loadingPreview ?? (loadingLabel ? (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator color={loadingColor} />
            <Text style={styles.stateText}>{loadingLabel}</Text>
          </View>
        ) : <Placeholder label="Clipul nu e încă disponibil." />)}
        {disclosure}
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
        {disclosure}
      </View>
    );
  }

  if (!headersReady || (!playbackReady && status !== "readyToPlay")) {
    return (
      <View style={frameStyle}>
        {posterSource ? <Image contentFit="cover" source={posterSource} style={StyleSheet.absoluteFill} /> : null}
        <View style={styles.loadingOverlay}>
          <ActivityIndicator color={loadingColor} />
          <Text style={styles.stateText}>Încarc clipul…</Text>
        </View>
        {disclosure}
      </View>
    );
  }

  return (
    <ClipPlayback
      accessibilityLabel={accessibilityLabel}
      accentColor={accentColor}
      aiLabel={aiLabel}
      fanResult={fanResult}
      focused={focused}
      inlineFrame={frameStyle}
      player={player}
      posterFit={frameWidth > videoWidth ? "contain" : "cover"}
      posterSource={posterSource}
      shortFrame={frameHeight < 156}
      showInlineTime={frameWidth >= (fanResult ? 156 : 104) + 78 * fontScale}
    />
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
  fanFrame: { width: "100%", borderWidth: 0, borderRadius: 14, backgroundColor: fanClipColors.media },
  disclosure: { position: "absolute", top: 10, left: 10, right: 10, alignItems: "flex-start" },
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
  pressed: {
    opacity: 0.78,
  },
});
