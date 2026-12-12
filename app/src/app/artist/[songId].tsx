import { useLocalSearchParams } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { Screen } from "@/components/Screen";
import { useRequireAccess } from "@/hooks/use-require-access";
import { theme } from "@/theme";

export default function ArtistSongPlaceholderScreen() {
  const { songId } = useLocalSearchParams<{ songId: string }>();
  const hasAccess = useRequireAccess();

  if (!hasAccess) {
    return (
      <Screen contentStyle={styles.screen}>
        <Text style={styles.placeholder}>Verific codul de acces…</Text>
      </Screen>
    );
  }

  return (
    <Screen contentStyle={styles.screen}>
      <View style={styles.content}>
        <Text style={styles.title}>Lotul piesei</Text>
        <Text style={styles.songId}>ID piesă: {songId}</Text>
        <Text style={styles.placeholder}>Lotul apare aici.</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    justifyContent: "center",
  },
  content: {
    alignItems: "center",
    gap: theme.spacing.md,
  },
  title: {
    color: theme.colors.text,
    fontFamily: theme.fonts.title,
    fontSize: 28,
    fontWeight: "800",
  },
  songId: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 15,
  },
  placeholder: {
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: 16,
  },
});
