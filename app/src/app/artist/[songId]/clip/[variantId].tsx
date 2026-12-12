import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Screen } from "@/components/Screen";
import { useRequireAccess } from "@/hooks/use-require-access";
import { formatInterval, formatLabel } from "@/lib/format";
import type { VariantFormat } from "@/api/types";
import { theme } from "@/theme";

export default function ArtistClipPlaceholderScreen() {
  const { position: positionParam, start: startParam, end: endParam, format: formatParam } = useLocalSearchParams<{
    position: string;
    start: string;
    end: string;
    format: VariantFormat;
  }>();
  const router = useRouter();
  const hasAccess = useRequireAccess();
  const position = Number(positionParam);
  const start = Number(startParam);
  const end = Number(endParam);
  const validParams = Number.isFinite(position) && Number.isFinite(start) && Number.isFinite(end) && formatParam;

  return (
    <Screen contentStyle={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Înapoi la lot"
          onPress={() => router.back()}
          style={({ pressed }) => [styles.backControl, pressed && styles.pressed]}
        >
          <Text style={styles.backArrow}>‹</Text>
          <Text style={styles.backLabel}>Înapoi la lot</Text>
        </Pressable>

        {!hasAccess ? (
          <Text style={styles.bodyText}>Verific codul de acces…</Text>
        ) : validParams ? (
          <>
            <Text style={styles.title}>
              Fragmentul {position} · {formatInterval(start, end)}
            </Text>
            <View style={styles.formatBadge}>
              <Text style={styles.formatLabel}>{formatLabel(formatParam)}</Text>
            </View>
            <Text style={styles.bodyText}>Clipul și corectura apar aici.</Text>
          </>
        ) : (
          <Text style={styles.bodyText}>Fragmentul nu este disponibil.</Text>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  content: {
    flexGrow: 1,
    gap: theme.spacing.md,
  },
  backControl: {
    minHeight: 44,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 8,
  },
  backArrow: {
    color: theme.colors.text,
    fontSize: 30,
    lineHeight: 34,
  },
  backLabel: {
    color: theme.colors.muted,
    fontSize: 14,
    fontWeight: "600",
  },
  title: {
    color: theme.colors.text,
    fontFamily: theme.fonts.title,
    fontSize: 27,
    fontWeight: "800",
  },
  formatBadge: {
    minHeight: 38,
    alignSelf: "flex-start",
    justifyContent: "center",
    borderRadius: theme.radii.pill,
    paddingHorizontal: theme.spacing.md,
    backgroundColor: "#B39DFF24",
    borderWidth: 1,
    borderColor: "#B39DFF70",
  },
  formatLabel: {
    color: theme.colors.violet,
    fontSize: 14,
    fontWeight: "700",
  },
  bodyText: {
    color: theme.colors.muted,
    fontSize: 16,
    lineHeight: 23,
  },
  errorText: {
    color: theme.colors.danger,
    fontSize: 14,
  },
  pressed: {
    opacity: 0.78,
  },
});
