import { useCallback, useEffect, useRef, useState } from "react";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useFocusEffect } from "expo-router";
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, View } from "react-native";

import { getApiOrigin, subscribe as subscribeServer } from "@/api/server";
import { getCurrentSource, subscribe as subscribeSource, type DataSource } from "@/api/source";
import { Icon } from "@/components/Icon";
import { fetchKitAudioFile } from "@/fan/kit-audio";
import { formatSeconds, formatTimeForVoice } from "@/lib/format";

export const posterGreen = "#42ff30";

export function useSongPreview(token: string, origin: string, source: DataSource) {
  const player = useAudioPlayer(null, { updateInterval: 100 });
  const status = useAudioPlayerStatus(player);
  const focused = useRef(false);
  const revision = useRef(0);
  const pendingPlay = useRef(false);
  const download = useRef<Promise<string> | null>(null);
  const hasTrack = useRef(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const pause = useCallback(() => {
    revision.current += 1;
    pendingPlay.current = false;
    player.pause();
    setLoading(false);
  }, [player]);

  useFocusEffect(useCallback(() => {
    focused.current = true;
    const appState = AppState.addEventListener("change", (state) => {
      if (state !== "active") pause();
    });
    const unsubscribeServer = subscribeServer(pause);
    const unsubscribeSource = subscribeSource(pause);
    return () => {
      focused.current = false;
      pause();
      appState.remove();
      unsubscribeServer();
      unsubscribeSource();
    };
  }, [pause]));

  const error = Boolean(status.error) || status.playbackState === "failed";
  const buffering = status.timeControlStatus === "waitingToPlayAtSpecifiedRate";
  const ended = status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration);

  useEffect(() => {
    if (!error) return;
    hasTrack.current = false;
    setFailed(true);
  }, [error]);

  async function toggle() {
    if (pendingPlay.current || player.playing || player.currentStatus.timeControlStatus === "waitingToPlayAtSpecifiedRate") {
      pause();
      return;
    }

    const request = ++revision.current;
    const canPlay = () => (
      revision.current === request && focused.current && AppState.currentState === "active" &&
      getCurrentSource() === source && getApiOrigin() === origin
    );
    if (!canPlay()) return;

    pendingPlay.current = true;
    setLoading(true);
    setFailed(false);
    try {
      if (!hasTrack.current || error) {
        download.current ??= fetchKitAudioFile({
          token,
          audioUrl: `${origin}/api/k/${encodeURIComponent(token)}/audio`,
        }).finally(() => { download.current = null; });
        const uri = await download.current;
        if (!canPlay()) return;

        await setAudioModeAsync({
          playsInSilentMode: true,
          allowsRecording: false,
          shouldPlayInBackground: false,
        });
        if (!canPlay()) return;
        player.replace({ uri });
        hasTrack.current = true;
      } else if (ended) {
        await player.seekTo(0);
        if (!canPlay()) return;
      }

      player.play();
    } catch {
      if (canPlay()) setFailed(true);
    } finally {
      if (revision.current === request) {
        pendingPlay.current = false;
        setLoading(false);
      }
    }
  }

  return {
    duration: Number.isFinite(status.duration) ? status.duration : 0,
    elapsed: status.currentTime,
    playing: status.playing,
    loading: loading || buffering,
    ended,
    failed,
    pause,
    toggle,
  };
}

// A decorative envelope. The highlighted portion follows the player's clock.
const barHeights = [
  4, 9, 15, 11, 6, 9, 14, 11, 17, 22, 12, 9, 13, 9, 21, 12,
  10, 15, 11, 19, 9, 7, 11, 8, 6, 12, 10, 18, 22, 10, 15, 9,
  12, 20, 14, 8, 16, 11, 19, 15, 9, 15, 7, 11, 5, 20,
];

export function SongPreview({ preview, duration }: {
  preview: ReturnType<typeof useSongPreview>;
  duration: number;
}) {
  const { elapsed, playing, loading, ended, failed, toggle } = preview;
  const progress = duration > 0 ? Math.max(0, Math.min(1, elapsed / duration)) : 0;
  const label = loading ? "Anulează redarea fragmentului"
    : playing ? "Pune fragmentul pe pauză"
    : failed ? "Încearcă din nou să redai fragmentul"
    : ended ? "Redă fragmentul de la început"
    : "Redă fragmentul";

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ busy: loading }}
        accessibilityValue={duration > 0 ? {
          text: `${formatTimeForVoice(elapsed)} din ${formatTimeForVoice(duration)}`,
        } : undefined}
        onPress={toggle}
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      >
        <View style={styles.button}>
          {loading
            ? <ActivityIndicator size="small" color="#0b0d0a" />
            : <Icon name={playing ? "pause.fill" : ended ? "arrow.counterclockwise" : "play.fill"} color="#0b0d0a" size={15} weight="semibold" />}
        </View>
        <View style={styles.wave} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {barHeights.map((height, index) => (
            <View
              key={index}
              style={[styles.bar, { height }, progress > index / barHeights.length && styles.playedBar]}
            />
          ))}
        </View>
        <Text style={styles.time}>{duration > 0 ? formatSeconds(Math.ceil(Math.max(0, duration - elapsed))) : "—"}</Text>
      </Pressable>
      {failed && <Text accessibilityRole="alert" style={styles.error}>Fragment indisponibil. Încearcă din nou.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 55, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 5 },
  button: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" },
  pressed: { opacity: 0.72 },
  wave: { flex: 1, flexDirection: "row", alignItems: "center", gap: 2 },
  bar: { flex: 1, maxWidth: 4, borderRadius: 3, backgroundColor: "#ffffff66" },
  playedBar: { backgroundColor: posterGreen },
  time: { color: "#fafaf7", fontFamily: "Menlo", fontWeight: "700", fontSize: 11 },
  error: { color: "#ffb9ab", fontSize: 13 },
});
