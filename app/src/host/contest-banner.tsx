import { useCallback, useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from "react-native";
import { Directions, GestureDetector, GestureHandlerRootView, useFlingGesture } from "react-native-gesture-handler";
import Animated, { Easing, withTiming, type EntryAnimationsValues, type ExitAnimationsValues } from "react-native-reanimated";

import type { CampaignListItem } from "@/api/types";
import { Icon } from "@/components/Icon";
import { hostColors as colors, hostFonts as fonts, hostGutter } from "@/host/theme";
import { hostText } from "@/host/ui";
import { useCampaigns } from "@/host/use-campaigns";
import { haptics } from "@/lib/haptics";

const shownCampaigns = new Set<number>();
const topInset = 4;
const easeOut = Easing.bezier(0.23, 1, 0.32, 1);

function slideIn({ targetHeight }: EntryAnimationsValues) {
  "worklet";
  return {
    initialValues: { transform: [{ translateY: -targetHeight - topInset }] },
    animations: { transform: [{ translateY: withTiming(0, { duration: 340, easing: easeOut }) }] },
  };
}

function slideOut({ currentHeight }: ExitAnimationsValues) {
  "worklet";
  return {
    initialValues: { transform: [{ translateY: 0 }] },
    animations: { transform: [{ translateY: withTiming(-currentHeight - topInset, { duration: 250, easing: easeOut }) }] },
  };
}

export function HomeContestBanner({ reduceMotion }: { reduceMotion: boolean }) {
  const { hasAccess, refreshing, result } = useCampaigns();
  if (!hasAccess || refreshing || result.kind !== "ready") return null;

  const campaign = result.campaigns.find(({ entry_open }) => entry_open);
  return campaign ? <ContestBanner key={campaign.id} campaign={campaign} reduceMotion={reduceMotion} /> : null;
}

function ContestBanner({ campaign, reduceMotion }: { campaign: CampaignListItem; reduceMotion: boolean }) {
  const router = useRouter();
  const [visible, setVisible] = useState(false);
  const { id, kit: { title, artist }, reward } = campaign;
  const label = `Concurs nou. ${title}, ${artist}. Premiu: ${reward}.`;
  const dismiss = useCallback(() => setVisible(false), []);
  const swipeUp = useFlingGesture({ direction: Directions.UP, runOnJS: true, onActivate: dismiss });

  useEffect(() => {
    if (shownCampaigns.has(id)) return;
    const timer = setTimeout(() => {
      if (shownCampaigns.has(id)) return;
      shownCampaigns.add(id);
      setVisible(true);
      haptics.tap();
      AccessibilityInfo.announceForAccessibility(label);
    }, 3_000);
    return () => clearTimeout(timer);
  }, [id, label]);

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(dismiss, 7_000);
    return () => clearTimeout(timer);
  }, [visible, dismiss]);

  return (
    <GestureHandlerRootView
      pointerEvents={visible ? "box-none" : "none"}
      accessibilityElementsHidden={!visible}
      importantForAccessibility={visible ? "auto" : "no-hide-descendants"}
      style={styles.overlay}
    >
      {visible && (
        <Animated.View entering={reduceMotion ? undefined : slideIn} exiting={reduceMotion ? undefined : slideOut}>
          <GestureDetector gesture={swipeUp}>
            <Pressable
              accessible
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityHint="Deschide pagina piesei."
              onAccessibilityEscape={dismiss}
              onPress={() => {
                dismiss();
                router.push({ pathname: "/melodii/[id]", params: { id: String(id) } });
              }}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            >
              <View style={styles.dot} />
              <View style={styles.copy}>
                <Text accessibilityLanguage="en" style={styles.tag}>NEW CONTEST</Text>
                <Text numberOfLines={2} style={styles.song}>{title} · {artist}</Text>
                <Text numberOfLines={2} style={styles.reward}>Premiu: {reward}</Text>
              </View>
              <Icon name="arrow.right" size={17} color={colors.green} weight="semibold" />
            </Pressable>
          </GestureDetector>
        </Animated.View>
      )}
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    // Leave the Home ticker and the 44 pt history/settings controls tappable.
    top: 84,
    zIndex: 1,
    overflow: "hidden",
    paddingTop: topInset,
    paddingHorizontal: hostGutter,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 44,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.green,
    backgroundColor: colors.background,
  },
  pressed: { backgroundColor: colors.panel },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.green },
  copy: { flex: 1, gap: 3 },
  tag: { ...hostText.overline, color: colors.white, fontSize: 9 },
  song: { ...hostText.body, fontFamily: fonts.displayBold, fontSize: 12 },
  reward: { ...hostText.meta, color: colors.green },
});
