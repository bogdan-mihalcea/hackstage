import { useRef, useState } from "react";
import { Link, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Swipeable, { type SwipeableMethods } from "react-native-gesture-handler/ReanimatedSwipeable";

import { fanClipColors } from "@/components/FanClipAppearance";
import { Icon } from "@/components/Icon";
import type { ClipHistoryItem } from "@/fan/clip-history";
import { HistoryFixturePoster, HistoryPoster, type HistoryPosterSession } from "@/fan/history-poster";
import { theme } from "@/theme";

const dateFormat = new Intl.DateTimeFormat("ro-RO", { dateStyle: "medium", timeStyle: "short" });
const aiLabel = "Montaj asistat de AI";

interface HistoryRowProps {
  clip: ClipHistoryItem;
  fixture: boolean;
  posterSession?: HistoryPosterSession;
  zoomEnabled: boolean;
  canNavigate: () => boolean;
}

export function HistoryRow({ clip, fixture, posterSession, zoomEnabled, canNavigate }: HistoryRowProps) {
  const router = useRouter();
  const swipeable = useRef<SwipeableMethods>(null);
  const [actionsVisible, setActionsVisible] = useState(false);
  const { id, token, title, artist, readyAt } = clip;
  const date = dateFormat.format(readyAt);
  const href = { pathname: "/fan/clip/[id]", params: { id: String(id), token, istoric: "1" } } as const;
  const open = () => {
    if (!canNavigate()) return;
    swipeable.current?.reset();
    setActionsVisible(false);
    router.push(href);
  };
  const refilm = () => {
    if (!canNavigate()) return;
    swipeable.current?.reset();
    setActionsVisible(false);
    // The invitation reopens the kit and resumes any pending footage before offering the camera.
    router.push({ pathname: "/fan/kit/[token]", params: { token, entry: "link" } });
  };
  const thumbnail = (
    <View collapsable={false} pointerEvents="none" style={styles.thumbnail}>
      <Icon name="film" size={22} color={fanClipColors.muted} />
      {fixture ? <HistoryFixturePoster /> : posterSession ? (
        <HistoryPoster key={posterSession.id} clipId={id} session={posterSession} />
      ) : null}
    </View>
  );

  return (
    <Swipeable
      ref={swipeable}
      containerStyle={styles.swipeable}
      onSwipeableOpen={() => setActionsVisible(true)}
      onSwipeableWillClose={() => setActionsVisible(false)}
      overshootRight={false}
      renderRightActions={() => (
        <View
          accessibilityElementsHidden={!actionsVisible}
          importantForAccessibility={actionsVisible ? "auto" : "no-hide-descendants"}
          style={styles.actions}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Deschide clipul"
            onPress={open}
            style={({ pressed }) => [styles.action, styles.openAction, pressed && styles.pressed]}
          >
            <Icon name="play.fill" size={17} />
            <Text maxFontSizeMultiplier={1.5} style={styles.actionLabel}>Deschide</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Filmează din nou pe aceeași piesă"
            onPress={refilm}
            style={({ pressed }) => [styles.action, styles.refilmAction, pressed && styles.pressed]}
          >
            <Icon name="video.fill" size={18} color={fanClipColors.onAccent} />
            <Text maxFontSizeMultiplier={1.5} style={[styles.actionLabel, styles.refilmLabel]}>Refilmează</Text>
          </Pressable>
        </View>
      )}
    >
      <Link
        href={href}
        asChild
        push
        onPress={(event) => { if (!canNavigate()) event.preventDefault(); }}
      >
        <Link.Trigger>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${title}, ${artist}, ${date}. ${aiLabel}.`}
            accessibilityHint="Deschide clipul"
            accessibilityActions={[{ name: "refilm", label: "Filmează din nou" }]}
            onAccessibilityAction={({ nativeEvent }) => {
              if (nativeEvent.actionName === "refilm") refilm();
            }}
            style={styles.row}
          >
            {zoomEnabled ? <Link.AppleZoom>{thumbnail}</Link.AppleZoom> : thumbnail}
            <View style={styles.details}>
              <Text numberOfLines={2} style={styles.title}>{title}</Text>
              <Text style={styles.artist}>{artist} · {date}</Text>
              <Text style={styles.aiLabel}>{aiLabel}</Text>
            </View>
            <Icon name="chevron.right" size={13} color={fanClipColors.muted} />
          </Pressable>
        </Link.Trigger>
        <Link.Menu>
          <Link.MenuAction title="Deschide clipul" icon="play.fill" onPress={open} />
          <Link.MenuAction title="Filmează din nou" icon="video.fill" onPress={refilm} />
        </Link.Menu>
      </Link>
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  swipeable: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: fanClipColors.divider },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingRight: theme.spacing.xs,
    backgroundColor: fanClipColors.background,
  },
  thumbnail: {
    width: 62,
    aspectRatio: 9 / 16,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.sm,
    overflow: "hidden",
    backgroundColor: fanClipColors.raised,
  },
  pressed: { opacity: 0.7 },
  details: { flex: 1, gap: theme.spacing.xs },
  title: { color: fanClipColors.text, fontSize: 17, fontWeight: "700", letterSpacing: -0.3 },
  artist: { color: fanClipColors.muted, fontSize: 14 },
  aiLabel: {
    color: fanClipColors.muted,
    fontSize: 12,
    fontWeight: "500",
  },
  actions: { flexDirection: "row" },
  action: {
    width: 96,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.xs,
    gap: theme.spacing.xs,
  },
  openAction: { backgroundColor: fanClipColors.raised },
  refilmAction: { backgroundColor: fanClipColors.accent },
  actionLabel: { color: fanClipColors.text, fontWeight: "600", textAlign: "center" },
  refilmLabel: { color: fanClipColors.onAccent },
});
