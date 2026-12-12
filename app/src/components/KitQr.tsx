import { StyleSheet, View } from "react-native";
import QRCode from "react-native-qrcode-svg";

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
        backgroundColor="#FFFFFF"
        color="#130B26"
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
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
  },
});
