import { Pressable, StyleSheet, Text } from "react-native";

import { Icon, type IconName } from "@/components/Icon";
import { theme } from "@/theme";

export type ButtonColor = "artist" | "ai" | "fan" | "neutral";
export type ButtonVariant = "filled" | "toned" | "outline";

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  color?: ButtonColor;
  disabled?: boolean;
  icon?: IconName;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  maxFontSizeMultiplier?: number;
}

const buttonColors: Record<ButtonColor, string> = {
  artist: theme.colors.artist,
  ai: theme.colors.ai,
  fan: theme.colors.fanText,
  neutral: theme.colors.muted,
};

export function Button({
  label,
  onPress,
  variant = "toned",
  color = "neutral",
  disabled = false,
  icon,
  accessibilityLabel,
  accessibilityHint,
  maxFontSizeMultiplier,
}: ButtonProps) {
  const accent = buttonColors[color];
  const fill = color === "fan" ? theme.colors.fan : accent;
  const filled = variant === "filled";
  const labelColor = disabled ? theme.colors.muted : filled ? theme.colors.onAccent : accent;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        icon && styles.buttonWithIcon,
        filled
          ? { backgroundColor: fill, borderColor: fill }
          : {
              backgroundColor: variant === "outline" ? theme.colors.background : `${accent}1A`,
              borderColor: `${accent}73`,
            },
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {icon ? <Icon name={icon} color={labelColor} size={18} /> : null}
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, { color: labelColor }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: theme.spacing.sm,
    borderWidth: 1,
    borderRadius: theme.radii.pill,
  },
  buttonWithIcon: {
    flexDirection: "row",
    gap: theme.spacing.sm,
  },
  label: {
    ...theme.type.label,
    minWidth: 0,
    flexShrink: 1,
    textAlign: "center",
  },
  pressed: {
    opacity: 0.78,
  },
  disabled: {
    backgroundColor: theme.colors.raised,
    borderColor: theme.colors.border,
  },
});
