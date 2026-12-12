import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";

import { hostColors as colors, hostFonts as fonts } from "@/host/theme";

export const festivalInk = {
  panel: "#14121B",
  edge: "#393442",
  cardEdge: "#36533D",
  caption: "#191622",
  skip: "#FF6479",
} as const;

export function FestivalChip({ label, selected, onPress, segment = false }: {
  label: string;
  selected: boolean;
  onPress: () => void;
  segment?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={segment ? "tab" : "button"}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, segment && styles.segment, selected && styles.selected, pressed && styles.pressed]}
    >
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.label, selected && styles.selectedLabel]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function FestivalChipRail({ children }: { children: ReactNode }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.rail}>
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  rail: { gap: 7 },
  chip: {
    minHeight: 31,
    minWidth: 44,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: festivalInk.edge,
    backgroundColor: festivalInk.panel,
  },
  segment: { flex: 1, minHeight: 36, borderRadius: 10, paddingHorizontal: 3 },
  selected: { backgroundColor: colors.green, borderColor: colors.green },
  label: { fontFamily: fonts.displayBold, color: colors.white, fontSize: 10, letterSpacing: 0.1 },
  selectedLabel: { color: colors.darkInk },
  pressed: { opacity: 0.72 },
});
