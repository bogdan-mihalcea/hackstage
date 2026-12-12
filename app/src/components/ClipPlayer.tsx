import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { useEvent } from "expo";
import { VideoView, useVideoPlayer } from "expo-video";

import { API_ORIGIN } from "@/config";
import { mediaHeaders } from "@/api/http";
import { theme } from "@/theme";

interface ClipPlayerProps {
  videoUrl: string | null;
  posterUrl: string | null;
  /** A cached file to play without authenticated network requests. */
  localUri?: string;
  /** Show a loading frame when the media is being prepared outside the player. */
  loadingLabel?: string;
  /** A fan's private clip: its media is served only to the key that made it. */
  fanKey?: string;
  /** A smaller frame, for a clip shown as an example next to other content. */
  compact?: boolean;
}

function isConfiguredMediaUrl(value: string | null): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.origin === new URL(API_ORIGIN).origin && !url.username && !url.password;
  } catch {
    return false;
  }
}

function Placeholder() {
  return (
    <View style={styles.placeholder}>
      <Text style={styles.placeholderGlyph}>▶</Text>
      <Text style={styles.placeholderText}>Previzualizarea apare când clipul e pe server.</Text>
    </View>
  );
}

export function ClipPlayer({ videoUrl, posterUrl, localUri, loadingLabel, fanKey, compact = false }: ClipPlayerProps) {
  // Explicit size: a full-width 9:16 frame would fill the whole screen.
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const frameHeight = Math.round(Math.min(windowHeight * (compact ? 0.3 : 0.52), ((windowWidth - 2 * theme.spacing.md) * 16) / 9));
  const frameStyle = [styles.frame, { height: frameHeight, width: Math.round((frameHeight * 9) / 16) }];
  const player = useVideoPlayer(null, (instance) => {
    instance.loop = false;
    instance.muted = false;
    instance.audioMixingMode = "doNotMix";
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

  if (!localUri && !validVideoUrl) {
    return (
      <View style={frameStyle}>
        {loadingLabel ? (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator color={theme.colors.violet} />
            <Text style={styles.stateText}>{loadingLabel}</Text>
          </View>
        ) : <Placeholder />}
      </View>
    );
  }

  const errorMessage = requestError ?? (status === "error" ? playerError?.message ?? "Clipul nu s-a putut încărca." : null);
  if (errorMessage) {
    return (
      <View style={frameStyle}>
        {posterSource ? <Image contentFit="cover" source={posterSource} style={StyleSheet.absoluteFill} /> : null}
        <View style={styles.errorOverlay}>
          <Text accessibilityRole="alert" style={styles.stateText}>{errorMessage}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reîncearcă încărcarea clipului"
            onPress={() => setRetry((value) => value + 1)}
            style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
          >
            <Text style={styles.retryText}>Reîncearcă</Text>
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
          <ActivityIndicator color={theme.colors.violet} />
          <Text style={styles.stateText}>Se încarcă previzualizarea…</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={frameStyle}>
      <VideoView
        accessibilityLabel="Previzualizarea clipului"
        contentFit="contain"
        nativeControls
        player={player}
        style={StyleSheet.absoluteFill}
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
    backgroundColor: "#090511",
  },
  placeholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    padding: theme.spacing.lg,
    backgroundColor: theme.colors.surface,
  },
  placeholderGlyph: {
    color: theme.colors.violet,
    fontSize: 28,
  },
  placeholderText: {
    color: theme.colors.muted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.md,
    backgroundColor: "#130B26D9",
  },
  errorOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
    backgroundColor: "#130B26E8",
  },
  stateText: {
    color: theme.colors.text,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  retryButton: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.lg,
    borderRadius: theme.radii.pill,
    backgroundColor: "#B8ADD61A",
    borderWidth: 1,
    borderColor: theme.colors.muted,
  },
  retryText: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.78,
  },
});
