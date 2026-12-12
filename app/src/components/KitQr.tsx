import { StyleSheet, View } from "react-native";
import QRCode from "react-native-qrcode-svg";

interface KitQrProps {
  value: string;
  size?: number;
}

export function KitQr({ value, size = 280 }: KitQrProps) {
  return (
    <View
      accessible
      accessibilityLabel="Cod QR al kitului de fan"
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
