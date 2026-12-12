import { StyleSheet, View } from "react-native";
import QRCode from "react-native-qrcode-svg";

import { theme } from "@/theme";

interface KitQrProps {
  value: string;
  size?: number;
  accessibilityLabel?: string;
}

export function KitQr({ value, size = 280, accessibilityLabel = "Cod QR pentru invitația fanilor." }: KitQrProps) {
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="image"
      style={styles.panel}
    >
      <QRCode
        backgroundColor={theme.colors.text}
        color={theme.colors.background}
        ecl="M"
        quietZone={18}
        size={size}
        value={value}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    alignSelf: "center",
    backgroundColor: theme.colors.text,
    borderRadius: theme.radii.md,
    padding: theme.spacing.md,
  },
});
