import { useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { hostColors as colors } from "@/host/theme";
import { HostButton, HostScreen, hostText } from "@/host/ui";

export default function AnnouncementScreen() {
  const router = useRouter();

  return (
    <HostScreen scroll={false} withTabBar={false} contentStyle={styles.content}>
      <View style={styles.card}>
        <Icon name="doc.text" size={28} color={colors.green} weight="light" />
        <Text accessibilityRole="header" style={styles.title}>
          ANNOUNCEMENT{"\n"}NOT FOUND
        </Text>
        <HostButton
          label="GO BACK"
          icon="arrow.left"
          onPress={() => router.canGoBack() ? router.back() : router.replace("/")}
          style={styles.back}
        />
      </View>
    </HostScreen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: "center", alignItems: "center" },
  card: {
    width: "100%", maxWidth: 312, alignItems: "flex-start", gap: 18, padding: 24,
    backgroundColor: colors.panel, borderRadius: 22, borderWidth: 1, borderColor: colors.greenBorder,
  },
  title: { ...hostText.section, fontSize: 21, lineHeight: 28 },
  back: { borderRadius: 11 },
});
