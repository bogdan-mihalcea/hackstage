import { StyleSheet, Text, View } from "react-native";

import { Screen } from "@/components/Screen";
import { useRequireAccess } from "@/hooks/use-require-access";
import { theme } from "@/theme";

export default function FanPlaceholderScreen() {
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
        <Text style={styles.title}>Scanează un kit</Text>
        <Text style={styles.placeholder}>Scanarea apare aici.</Text>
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
    color: theme.colors.pink,
    fontFamily: theme.fonts.title,
    fontSize: 28,
    fontWeight: "800",
  },
  placeholder: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 16,
  },
});
