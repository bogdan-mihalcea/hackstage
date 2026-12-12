import { StyleSheet, Text, View } from "react-native";

import { Screen } from "@/components/Screen";
import { theme } from "@/theme";

export default function FanPlaceholderScreen() {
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
