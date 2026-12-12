import { StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { hostColors as colors } from "@/host/theme";
import { HostScreen, hostText } from "@/host/ui";

export default function WalletScreen() {
  return (
    <HostScreen scroll={false} contentStyle={styles.content}>
      <View style={styles.icon}>
        <Icon name="wallet.bifold" color={colors.green} size={39} weight="light" />
      </View>
      <Text style={styles.message}>Portofelul nu face parte din demo.</Text>
    </HostScreen>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: "center", alignItems: "center" },
  icon: {
    width: 84,
    height: 84,
    borderRadius: 42,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    backgroundColor: colors.panel,
    justifyContent: "center",
    alignItems: "center",
  },
  message: { ...hostText.section, textAlign: "center", maxWidth: 280 },
});
