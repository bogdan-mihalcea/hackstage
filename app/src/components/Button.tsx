import { Pressable, StyleSheet, Text } from "react-native";

import { Icon, type IconName } from "@/components/Icon";
import { theme } from "@/theme";

export type ButtonColor = "lime" | "violet" | "pink" | "neutral";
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
}

const buttonColors: Record<ButtonColor, string> = {
  lime: theme.colors.lime,
  violet: theme.colors.violet,
  pink: theme.colors.pink,
  neutral: theme.colors.muted,
};

const tonedBackgrounds: Record<ButtonColor, string> = {
  lime: "#C8F73A1A",
  violet: "#B39DFF1A",
  pink: "#FF7AB81A",
  neutral: "#B8ADD61A",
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
}: ButtonProps) {
  const accent = buttonColors[color];
  const labelColor = variant === "filled" ? theme.colors.background : accent;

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
        variant === "filled"
          ? { backgroundColor: accent, borderColor: accent }
          : { backgroundColor: variant === "outline" ? "transparent" : tonedBackgrounds[color], borderColor: accent },
        pressed && !disabled && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {icon ? <Icon name={icon} color={labelColor} size={18} /> : null}
      <Text style={[styles.label, { color: labelColor }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    borderWidth: 1,
    borderRadius: theme.radii.pill,
  },
  buttonWithIcon: {
    flexDirection: "row",
    gap: theme.spacing.sm,
  },
  label: {
    fontFamily: theme.fonts.body,
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  pressed: {
    opacity: 0.78,
  },
  disabled: {
    opacity: 0.5,
  },
});
