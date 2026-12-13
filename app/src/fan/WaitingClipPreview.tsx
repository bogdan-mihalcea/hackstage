import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useEvent } from "expo";
import { VideoView, useVideoPlayer } from "expo-video";

import type { KitOpenResponse } from "@/api/types";
import { ClipPlayer } from "@/components/ClipPlayer";
import { LyricWords } from "@/components/LyricWords";
import { filmingColors, filmingStyles } from "@/fan/filming-ui";
import { currentLyricLine } from "@/fan/lyrics";
import { theme } from "@/theme";

export function WaitingClipPreview({ uri, kit, label }: {
  uri: string;
  kit: KitOpenResponse;
  label: string;
}) {
  const video = useVideoPlayer(uri, (player) => {
    player.muted = true;
    player.loop = true;
    player.audioMixingMode = "mixWithOthers";
  });
  const { status } = useEvent(video, "statusChange", { status: video.status });
  const failed = status === "error";
  const [firstFrame, setFirstFrame] = useState(false);
  const [position, setPosition] = useState(0);

  useEffect(() => {
    video.play();
  }, [video]);

  useEffect(() => {
    if (!firstFrame || failed || kit.duration <= 0) return;
    const startedAt = performance.now();
    const timer = setInterval(() => {
      setPosition(((performance.now() - startedAt) / 1_000) % kit.duration);
    }, 80);
    return () => clearInterval(timer);
  }, [failed, firstFrame, kit.duration]);

  const line = currentLyricLine(kit.lyrics, position);
  return (
    <View style={styles.preview}>
      {!failed ? <Text style={filmingStyles.disclosure}>Montaj asistat de AI</Text> : null}
      <ClipPlayer
        videoUrl={null}
        posterUrl={null}
        loadingLabel={label}
        loadingPreview={failed ? undefined : (
          <>
            <VideoView
              accessibilityElementsHidden
              allowsVideoFrameAnalysis={false}
              contentFit="contain"
              nativeControls={false}
              onFirstFrameRender={() => setFirstFrame(true)}
              player={video}
              style={StyleSheet.absoluteFill}
            />
            {firstFrame && line ? (
              <View style={styles.lyricBand}>
                <LyricWords line={line} positionSeconds={position} style={styles.lyric} />
              </View>
            ) : null}
          </>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  preview: { alignItems: "center", gap: 8 },
  lyricBand: {
    position: "absolute",
    left: theme.spacing.sm,
    right: theme.spacing.sm,
    bottom: theme.spacing.md,
    padding: theme.spacing.sm,
    borderRadius: 8,
    backgroundColor: filmingColors.scrim,
  },
  lyric: {
    color: theme.colors.text,
    fontFamily: theme.fonts.emphasis,
    fontSize: 16,
    textAlign: "center",
  },
});
