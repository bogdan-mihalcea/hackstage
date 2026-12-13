import { useEffect, useState, type ReactNode } from "react";
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from "expo-glass-effect";
import { AccessibilityInfo, ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";

import { Icon, type IconName } from "@/components/Icon";
import { filmingColors } from "@/fan/filming-ui";

const supportsGlass = isGlassEffectAPIAvailable() && isLiquidGlassAvailable();

export function CaptureGlassButton({
  icon, label, onPress, disabled = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const [reduceTransparency, setReduceTransparency] = useState(true);

  useEffect(() => {
    if (!supportsGlass) return;
    let active = true;
    const subscription = AccessibilityInfo.addEventListener("reduceTransparencyChanged", setReduceTransparency);
    void AccessibilityInfo.isReduceTransparencyEnabled()
      .then((enabled) => { if (active) setReduceTransparency(enabled); })
      .catch(() => undefined);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  const glass = supportsGlass && !reduceTransparency;

  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.control,
        glass && styles.glassControl,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {glass && (
        <GlassView
          colorScheme="dark"
          glassEffectStyle="regular"
          pointerEvents="none"
          style={styles.glass}
          tintColor="#242426B3"
        />
      )}
      <Icon name={icon} size={19} color={filmingColors.text} weight="semibold" />
    </Pressable>
  );
}

export function CaptureStatus({ icon, title, message, children, alert = false }: {
  icon?: IconName;
  title: string;
  message?: string;
  children?: ReactNode;
  alert?: boolean;
}) {
  return (
    <View style={styles.status}>
      {icon
        ? <Icon name={icon} size={44} color={filmingColors.muted} weight="regular" />
        : <ActivityIndicator color={filmingColors.muted} />}
      <View style={styles.statusCopy}>
        <Text accessibilityRole={icon ? "header" : undefined} style={icon ? styles.title : styles.message}>{title}</Text>
        {message ? <Text accessibilityRole={alert ? "alert" : undefined} style={styles.message}>{message}</Text> : null}
      </View>
      {children && <View style={styles.statusAction}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  control: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 24,
    backgroundColor: "#242426",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "#4B4B4D",
  },
  glassControl: {
    backgroundColor: "rgba(0, 0, 0, 0.62)",
    borderColor: "transparent",
  },
  glass: {
    ...StyleSheet.absoluteFill,
    borderRadius: 24,
  },
  pressed: { transform: [{ scale: 0.94 }] },
  disabled: { opacity: 0.6 },
  status: {
    width: "100%",
    maxWidth: 320,
    alignSelf: "center",
    alignItems: "center",
    gap: 16,
  },
  statusCopy: { gap: 8 },
  title: {
    color: filmingColors.text,
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.5,
    textAlign: "center",
  },
  message: {
    color: filmingColors.muted,
    fontSize: 16,
    textAlign: "center",
  },
  statusAction: { width: "100%", maxWidth: 256 },
});
