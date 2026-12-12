import { Pressable, StyleSheet, Text, View } from "react-native";

import { SERVERS, type ServerId } from "@/config";
import { theme } from "@/theme";

export interface ServerPickerProps {
  selection: ServerId;
  inactive: boolean;
  onSelect: (id: ServerId) => void;
}

export function ServerPicker({ selection, inactive, onSelect }: ServerPickerProps) {
  return (
    <View accessibilityLabel="Server" accessibilityRole="radiogroup" style={styles.segments}>
      {SERVERS.map(({ id, label }) => {
        const selected = id === selection;
        return (
          <Pressable
            key={id}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled: inactive }}
            disabled={inactive}
            onPress={() => onSelect(id)}
            style={({ pressed }) => [
              styles.segment,
              selected && styles.selectedSegment,
              pressed && styles.pressedSegment,
            ]}
          >
            <Text style={[styles.label, selected && styles.selectedLabel]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  segments: {
    flexDirection: "row",
    gap: theme.spacing.xs,
    padding: theme.spacing.xs,
    borderRadius: theme.radii.pill,
    borderWidth: 1,
    borderColor: theme.colors.studioBorder,
    backgroundColor: theme.colors.surface,
  },
  segment: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.pill,
  },
  selectedSegment: {
    backgroundColor: theme.colors.raised,
  },
  pressedSegment: {
    opacity: 0.75,
  },
  label: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 15,
    textAlign: "center",
  },
  selectedLabel: {
    color: theme.colors.artist,
  },
});
