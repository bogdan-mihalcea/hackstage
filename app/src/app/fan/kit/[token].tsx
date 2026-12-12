import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";

import type { KitEntry } from "@/api/types";
import { Screen } from "@/components/Screen";
import { theme } from "@/theme";

const entryLabels: Record<KitEntry, string> = {
  buton: "Deschis cu butonul",
  qr: "Deschis prin scanare",
  link: "Deschis din link",
};

function entryLabel(value: string | string[] | undefined): string {
  const entry = Array.isArray(value) ? value[0] : value;
  return entry === "buton" || entry === "qr" || entry === "link"
    ? entryLabels[entry]
    : entryLabels.link;
}

function BackControl({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityLabel="Înapoi"
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.backControl, pressed && styles.pressed]}
    >
      <Text style={styles.backArrow}>‹</Text>
      <Text style={styles.backLabel}>Înapoi</Text>
    </Pressable>
  );
}

export default function FanKitPlaceholderScreen() {
  const { token, entry } = useLocalSearchParams<{ token?: string; entry?: string }>();
  const router = useRouter();

  return (
    <Screen contentStyle={styles.screen}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <BackControl onPress={() => router.back()} />
        <View style={styles.content}>
          <Text style={styles.title}>Kitul se deschide aici.</Text>
          <Text style={styles.meta}>
            Token: {Array.isArray(token) ? token[0] : token ?? ""} · {entryLabel(entry)}
          </Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
  },
  scrollContent: {
    flexGrow: 1,
  },
  backControl: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    minWidth: 84,
    paddingHorizontal: 8,
  },
  backArrow: {
    color: theme.colors.text,
    fontSize: 30,
  },
  backLabel: {
    color: theme.colors.muted,
    fontSize: 14,
    fontWeight: "600",
  },
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.md,
    paddingBottom: 44,
  },
  title: {
    color: theme.colors.text,
    fontFamily: theme.fonts.title,
    fontSize: 26,
    fontWeight: "800",
    textAlign: "center",
  },
  meta: {
    color: theme.colors.muted,
    fontSize: 12,
    textAlign: "center",
  },
  pressed: {
    opacity: 0.75,
  },
});
