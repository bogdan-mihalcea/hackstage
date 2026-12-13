import { Pressable, StyleSheet, Text } from "react-native";

import { Icon, type IconName } from "@/components/Icon";

export const filmingColors = {
  background: "#0c0c0d",
  text: "#fff",
  muted: "#b9b9bd",
  accent: "#42ff30",
  ink: "#0c0c0d",
  border: "#38383a",
  scrim: "rgba(12, 12, 13, 0.84)",
} as const;

export const filmingStyles = StyleSheet.create({
  screen: {
    backgroundColor: filmingColors.background,
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  title: {
    color: filmingColors.text,
    fontSize: 32,
    fontWeight: "900",
    letterSpacing: -1.1,
  },
  body: {
    color: filmingColors.muted,
    fontSize: 15,
    lineHeight: 21,
  },
  disclosure: {
    color: filmingColors.text,
    fontSize: 12,
    fontWeight: "500",
  },
  footer: {
    gap: 4,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: filmingColors.border,
    backgroundColor: filmingColors.background,
  },
});

export function FilmingAction({
  label,
  accessibilityLabel,
  onPress,
  icon,
  detail,
  disabled = false,
  secondary = false,
}: {
  label: string;
  accessibilityLabel: string;
  onPress: () => void;
  icon?: IconName;
  detail?: string;
  disabled?: boolean;
  secondary?: boolean;
}) {
  const color = secondary ? filmingColors.text : filmingColors.ink;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action,
        secondary && styles.secondary,
        (pressed || disabled) && styles.dimmed,
      ]}
    >
      {icon ? <Icon name={icon} color={color} size={19} /> : null}
      <Text style={[styles.label, detail && styles.labelWithDetail, { color }]}>{label}</Text>
      {detail ? <Text style={[styles.detail, { color }]}>{detail}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  action: {
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    backgroundColor: filmingColors.accent,
    borderRadius: 13,
    borderCurve: "continuous",
  },
  secondary: {
    minHeight: 44,
    backgroundColor: "transparent",
  },
  dimmed: {
    opacity: 0.55,
  },
  label: {
    flexShrink: 1,
    fontSize: 16,
    fontWeight: "700",
  },
  labelWithDetail: {
    flexGrow: 1,
  },
  detail: {
    flexShrink: 1,
    fontSize: 12,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
});
