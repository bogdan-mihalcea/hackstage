import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus, type AudioSource } from "expo-audio";
import { useNavigation } from "expo-router";
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, View } from "react-native";

import { mediaHeaders } from "@/api/http";
import { getApiOrigin, subscribe as subscribeServer } from "@/api/server";
import { getCurrentSource, subscribe as subscribeSource, type DataSource } from "@/api/source";
import { Icon } from "@/components/Icon";
import { fetchKitAudioFile } from "@/fan/kit-audio";
import { formatSeconds, formatTimeForVoice } from "@/lib/format";

export const posterGreen = "#42ff30";

interface SongPreviewProps {
  token: string;
  origin: string;
  source: DataSource;
  audioUrl: string;
  duration?: number;
  disabled?: boolean;
  onDurationChange?: (duration: number) => void;
  ref?: Ref<SongPreviewHandle>;
}

export interface SongPreviewHandle {
  pause: () => void;
}

export function canPreviewSong(audioUrl: string, origin: string, source: DataSource): boolean {
  if (source === "fixtures") return true;
  try {
    const url = new URL(audioUrl);
    return url.origin === new URL(origin).origin && !url.username && !url.password;
  } catch {
    return false;
  }
}

function useSongPreview({ token, origin, source, audioUrl, disabled }: SongPreviewProps) {
  const navigation = useNavigation();
  const player = useAudioPlayer(null, { updateInterval: 100 });
  const status = useAudioPlayerStatus(player);
  const revision = useRef(0);
  const pendingPlay = useRef(false);
  const invalidated = useRef(false);
  const [hasTrack, setHasTrack] = useState(false);
  const [requested, setRequested] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  const cancel = useCallback(() => {
    revision.current += 1;
    pendingPlay.current = false;
    if (player.playing || player.currentStatus.timeControlStatus === "waitingToPlayAtSpecifiedRate") {
      player.pause();
    }
  }, [player]);

  const pause = useCallback(() => {
    cancel();
    setRequested(false);
    setLoading(false);
  }, [cancel]);

  useLayoutEffect(() => {
    function unload() {
      pause();
      player.replace(null);
      setHasTrack(false);
    }

    function invalidate() {
      invalidated.current = true;
      unload();
      setUnavailable(true);
    }

    const unsubscribeBlur = navigation.addListener("blur", pause);
    const appState = AppState.addEventListener("change", (state) => {
      // Expo can resume a player it paused itself on backgrounding.
      if (state !== "active") unload();
    });
    const unsubscribeServer = subscribeServer(invalidate);
    const unsubscribeSource = subscribeSource(invalidate);
    return () => {
      cancel();
      unsubscribeBlur();
      appState.remove();
      unsubscribeServer();
      unsubscribeSource();
    };
  }, [cancel, navigation, pause, player]);

  const error = Boolean(status.error) || status.playbackState === "failed";
  const buffering = status.timeControlStatus === "waitingToPlayAtSpecifiedRate";
  const duration = hasTrack && Number.isFinite(status.duration) ? status.duration : 0;
  const elapsed = hasTrack && Number.isFinite(status.currentTime) ? status.currentTime : 0;
  const ended = hasTrack && (status.didJustFinish || (duration > 0 && elapsed >= duration));

  useEffect(() => {
    if (error || ended) setRequested(false);
    if (error) {
      pause();
      setFailed(true);
    }
  }, [ended, error, pause]);

  async function toggle() {
    if (
      pendingPlay.current ||
      (hasTrack && (player.playing || player.currentStatus.timeControlStatus === "waitingToPlayAtSpecifiedRate"))
    ) {
      pause();
      return;
    }

    const request = ++revision.current;
    const canPlay = () => (
      revision.current === request && !disabled && !invalidated.current &&
      navigation.isFocused() && AppState.currentState === "active" &&
      getCurrentSource() === source && getApiOrigin() === origin
    );
    if (!canPlay() || !canPreviewSong(audioUrl, origin, source)) return;

    pendingPlay.current = true;
    setLoading(true);
    setRequested(true);
    setFailed(false);
    try {
      const needsTrack = !hasTrack || failed || error;
      let track: AudioSource = null;
      if (needsTrack) {
        track = source === "fixtures"
          ? { uri: await fetchKitAudioFile({ token, audioUrl }) }
          : { uri: audioUrl, headers: await mediaHeaders(audioUrl) };
      }
      if (!canPlay()) return;

      await setAudioModeAsync({
        playsInSilentMode: true,
        allowsRecording: false,
        shouldPlayInBackground: false,
      });
      if (!canPlay()) return;

      if (track) {
        // A replaced track must only start in response to this tap.
        if (player.playing) player.pause();
        player.replace(track);
        setHasTrack(true);
      } else if (ended) {
        await player.seekTo(0);
        if (!canPlay()) return;
      }

      player.play();
    } catch {
      if (canPlay()) {
        setRequested(false);
        setFailed(true);
      }
    } finally {
      if (revision.current === request) {
        pendingPlay.current = false;
        setLoading(false);
      }
    }
  }

  return {
    duration,
    elapsed,
    playing: requested && status.playing,
    loading: loading || (requested && !error && (buffering || !status.isLoaded)),
    ended,
    failed,
    pause,
    toggle,
    unavailable,
  };
}

// A decorative envelope. The highlighted portion follows the player's clock.
const barHeights = [
  4, 9, 15, 11, 6, 9, 14, 11, 17, 22, 12, 9, 13, 9, 21, 12,
  10, 15, 11, 19, 9, 7, 11, 8, 6, 12, 10, 18, 22, 10, 15, 9,
  12, 20, 14, 8, 16, 11, 19, 15, 9, 15, 7, 11, 5, 20,
];

export function SongPreview(props: SongPreviewProps) {
  const { token, origin, source, audioUrl } = props;
  return <ExcerptPlayer key={JSON.stringify([token, origin, source, audioUrl])} {...props} />;
}

function ExcerptPlayer(props: SongPreviewProps) {
  const { disabled, duration: expectedDuration = 0, onDurationChange, ref } = props;
  const { elapsed, playing, loading, ended, failed, pause, toggle, unavailable, duration: audioDuration } = useSongPreview(props);
  useImperativeHandle(ref, () => ({ pause }), [pause]);
  useEffect(() => {
    if (audioDuration > 0) onDurationChange?.(audioDuration);
  }, [audioDuration, onDurationChange]);

  const duration = Number.isFinite(expectedDuration) && expectedDuration > 0 ? expectedDuration : audioDuration;
  const remaining = ended ? 0 : Math.ceil(Math.max(0, duration - elapsed));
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
        accessibilityState={{ busy: loading, disabled: disabled || unavailable }}
        accessibilityValue={duration > 0 ? {
          text: `Mai ai ${formatTimeForVoice(remaining)}`,
        } : undefined}
        disabled={disabled || unavailable}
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
              style={[styles.bar, { height }, (ended || progress > index / barHeights.length) && styles.playedBar]}
            />
          ))}
        </View>
        <Text style={styles.time}>{duration > 0 ? formatSeconds(remaining) : "—"}</Text>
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
