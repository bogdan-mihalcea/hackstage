import type { ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";

import { posterColors } from "@/host/home-art";
import { hostColors as colors, hostFonts as fonts } from "@/host/theme";

export const festivalInk = {
  panel: "#14121B",
  edge: "#393442",
  cardEdge: "#36533D",
  caption: "#191622",
  skip: "#FF6479",
} as const;

export function FestivalChip({ label, selected, onPress, segment = false, discovery = false }: {
  label: string;
  selected: boolean;
  onPress: () => void;
  segment?: boolean;
  discovery?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole={segment ? "tab" : "button"}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip, segment && styles.segment, selected && styles.selected,
        discovery && styles.discovery, discovery && selected && styles.discoverySelected,
        pressed && styles.pressed,
      ]}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[styles.label, discovery && styles.discoveryLabel, selected && styles.selectedLabel]}
      >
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
  discovery: { minHeight: 44, borderRadius: 22, borderWidth: 0, backgroundColor: posterColors.panel },
  discoverySelected: { backgroundColor: posterColors.paper },
  discoveryLabel: { fontFamily: "System", fontSize: 13, fontWeight: "700" },
  pressed: { opacity: 0.72 },
});
