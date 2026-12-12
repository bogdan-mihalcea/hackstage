import { Children, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";

import { theme } from "@/theme";

interface FloatingActionBarProps {
  children: ReactNode;
  onHeightChange: (height: number) => void;
  status?: ReactNode;
}

export function FloatingActionBar({ children, onHeightChange, status }: FloatingActionBarProps) {
  const glass = isLiquidGlassAvailable();

  return (
    <View
      onLayout={({ nativeEvent }) => onHeightChange(nativeEvent.layout.height)}
      pointerEvents="box-none"
      style={styles.footer}
    >
      {status}
      <View style={[styles.pill, !glass && styles.fallback]}>
        {glass && (
          <GlassView
            colorScheme="dark"
            glassEffectStyle="regular"
            pointerEvents="none"
            style={styles.glass}
            tintColor="#302258DB"
          />
        )}
        {Children.map(children, (child) => child ? <View style={styles.action}>{child}</View> : null)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    // Screen already applies the bottom safe-area inset.
    position: "absolute",
    bottom: 0,
    left: 12,
    right: 12,
    paddingBottom: 6,
    gap: theme.spacing.sm,
  },
  pill: {
    flexDirection: "row",
    gap: 6,
    padding: 6,
    borderRadius: 30,
    borderWidth: 1,
    borderColor: "#FFFFFF26",
    overflow: "hidden",
  },
  glass: {
    ...StyleSheet.absoluteFill,
    borderRadius: 30,
  },
  fallback: {
    backgroundColor: "rgba(48, 34, 88, 0.86)",
  },
  action: {
    flex: 1,
    minWidth: 0,
    justifyContent: "center",
  },
});
