import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import type { DataSource } from "@/api/source";
import { Button } from "@/components/Button";
import { theme } from "@/theme";

export interface DemoSettingsListProps {
  connectionStatus: string;
  connectionError: boolean;
  source: DataSource | null;
  switchingSource: boolean;
  resetting: boolean;
  onRetry: () => void;
  onOpenAccess: () => void;
  onToggleSource: () => void;
  onConfirmReset: () => void;
  onOpenArtist: () => void;
}

export function DemoSettingsList({
  connectionStatus,
  connectionError,
  source,
  switchingSource,
  resetting,
  onRetry,
  onOpenAccess,
  onToggleSource,
  onConfirmReset,
  onOpenArtist,
}: DemoSettingsListProps) {
  return (
    <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="never">
      <View style={styles.settings}>
        {connectionError ? (
          <View style={styles.errorRow}>
            <Text accessibilityRole="alert" style={styles.errorText}>{connectionStatus}</Text>
            <Button label="Încearcă din nou" disabled={resetting} onPress={onRetry} />
          </View>
        ) : (
          <Text style={styles.status}>{connectionStatus}</Text>
        )}
        <Button color="artist" label="Server și acces" disabled={resetting} onPress={onOpenAccess} />
        {source !== null && (
          <Button
            label={source === "fixtures" ? "Folosește serverul" : "Folosește datele de probă"}
            variant="toned"
            disabled={resetting || switchingSource}
            onPress={onToggleSource}
          />
        )}
        <Button
          label={resetting ? "Resetez demo-ul…" : "Resetează demo-ul"}
          variant="toned"
          disabled={resetting || switchingSource}
          onPress={onConfirmReset}
        />
      </View>
      <View style={styles.reserve}>
        <Pressable
          accessibilityRole="button"
          disabled={resetting}
          onPress={onOpenArtist}
          style={({ pressed }) => [styles.reserveRow, pressed && styles.pressed]}
        >
          <Text style={styles.reserveLabel}>Ecranele artistului (rezervă)</Text>
        </Pressable>
        <Text style={styles.status}>Partea artistului se folosește din studioul web.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    justifyContent: "space-between",
    gap: theme.spacing.lg,
    padding: theme.spacing.md,
  },
  settings: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.studioBorder,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
  },
  reserve: {
    borderTopColor: theme.colors.border,
    borderTopWidth: 1,
    paddingTop: theme.spacing.xs,
  },
  reserveRow: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    paddingVertical: theme.spacing.sm,
  },
  reserveLabel: {
    ...theme.type.label,
    color: theme.colors.artist,
    textAlign: "center",
  },
  pressed: {
    opacity: 0.75,
  },
  status: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 13,
    textAlign: "center",
  },
  errorRow: {
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  errorText: {
    color: theme.colors.danger,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    textAlign: "center",
  },
});
