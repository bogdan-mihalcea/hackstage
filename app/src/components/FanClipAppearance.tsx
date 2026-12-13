import { Pressable, StyleSheet, Text } from "react-native";
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from "expo-glass-effect";

import { Icon, type IconName } from "@/components/Icon";

export const fanClipColors = {
  background: "#0C0C0D",
  surface: "#171718",
  raised: "#222223",
  divider: "#303031",
  text: "#FAFAF7",
  muted: "#BCBCBC",
  accent: "#42FF30",
  onAccent: "#0B0D0A",
  media: "#151515",
  glass: "#15151588",
} as const;

export const fanClipGutter = 20;

const supportsGlass = isGlassEffectAPIAvailable() && isLiquidGlassAvailable();

export function FanClipDisclosure({ label }: { label: string }) {
  return <Text maxFontSizeMultiplier={2} style={styles.disclosure}>{label}</Text>;
}

export function FanClipAction({
  label, onPress, accessibilityLabel, disabled = false, primary = false, icon, maxFontSizeMultiplier,
}: {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  disabled?: boolean;
  primary?: boolean;
  icon?: IconName;
  maxFontSizeMultiplier?: number;
}) {
  const activePrimary = primary && !disabled;
  const color = disabled ? fanClipColors.muted : activePrimary ? fanClipColors.onAccent : fanClipColors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.action, activePrimary && styles.primaryAction, pressed && styles.pressed]}
    >
      {icon ? <Icon name={icon} size={18} color={color} weight="semibold" /> : null}
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.actionText, { color }]}>{label}</Text>
    </Pressable>
  );
}

export function FanClipShareButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Deschide opțiunile de partajare a clipului."
      onPress={onPress}
      style={[styles.share, !supportsGlass && styles.shareFallback]}
    >
      {({ pressed }) => (
        <>
          {supportsGlass ? (
            <GlassView
              colorScheme="dark"
              glassEffectStyle="regular"
              pointerEvents="none"
              style={styles.shareGlass}
              tintColor={fanClipColors.glass}
            />
          ) : null}
          <Icon name="square.and.arrow.up" color={pressed ? fanClipColors.muted : fanClipColors.text} size={19} />
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  disclosure: {
    alignSelf: "flex-start",
    flexShrink: 1,
    color: fanClipColors.text,
    backgroundColor: "#000000B8",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 5,
    fontSize: 12,
    fontWeight: "500",
  },
  action: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: fanClipColors.raised,
  },
  primaryAction: { backgroundColor: fanClipColors.accent },
  actionText: { flexShrink: 1, fontSize: 16, fontWeight: "700", textAlign: "center" },
  share: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  shareGlass: { ...StyleSheet.absoluteFill, borderRadius: 26 },
  shareFallback: { backgroundColor: fanClipColors.surface, borderWidth: 1, borderColor: fanClipColors.divider },
  pressed: { opacity: 0.78 },
});
