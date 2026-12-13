import { useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Button, Host } from "@expo/ui";
import { accessibilityHint, controlSize, foregroundStyle } from "@expo/ui/swift-ui/modifiers";
import { CameraView, type BarcodeSettings } from "expo-camera";
import { deviceType, DeviceType } from "expo-device";
import { Stack } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon, type IconName } from "@/components/Icon";
import { filmingColors } from "@/fan/filming-ui";
import { theme } from "@/theme";

const QR_SETTINGS: BarcodeSettings = { barcodeTypes: ["qr"] };
const { accent } = filmingColors;

interface QrCameraProps {
  active: boolean;
  scanError: string | null;
  onScan: (value: string) => void;
  onMountError: () => void;
}

export function QrCamera({ active, scanError, onScan, onMountError }: QrCameraProps) {
  const [ready, setReady] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const headerHeight = useHeaderHeight();
  const { bottom, left, right } = useSafeAreaInsets();
  const frameSize = Math.max(0, Math.floor(Math.min(
    272,
    size.width * 0.7,
    size.height * 0.5,
    size.height - 2 * (headerHeight + 8),
  )));
  const canScan = active && ready;

  if (!active && torchOn) setTorchOn(false);

  return (
    <View
      style={styles.camera}
      onLayout={({ nativeEvent: { layout: { width, height } } }) => setSize({ width, height })}
    >
      {canScan && deviceType === DeviceType.PHONE && (
        <Stack.Toolbar placement="right">
          <Stack.Toolbar.Button
            icon={torchOn ? "flashlight.on.fill" : "flashlight.off.fill"}
            accessibilityLabel={torchOn ? "Stinge lanterna" : "Aprinde lanterna"}
            tintColor={torchOn ? accent : theme.colors.text}
            onPress={() => setTorchOn((on) => !on)}
          />
        </Stack.Toolbar>
      )}
      <CameraView
        active={active}
        facing="back"
        enableTorch={canScan && torchOn}
        barcodeScannerSettings={QR_SETTINGS}
        onBarcodeScanned={canScan ? ({ data }) => onScan(data) : undefined}
        onCameraReady={() => setReady(true)}
        onMountError={onMountError}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={StyleSheet.absoluteFill}
      />
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={styles.scrim} />
        <View style={styles.frameRow}>
          <View style={styles.scrim} />
          <View style={{ width: frameSize, height: frameSize }}>
            {ready && frameSize >= 56 && (
              <>
                <View style={[styles.corner, styles.topLeft]} />
                <View style={[styles.corner, styles.topRight]} />
                <View style={[styles.corner, styles.bottomLeft]} />
                <View style={[styles.corner, styles.bottomRight]} />
              </>
            )}
          </View>
          <View style={styles.scrim} />
        </View>
        <View style={[
          styles.scrim,
          styles.hintArea,
          { paddingLeft: 24 + left, paddingRight: 24 + right, paddingBottom: bottom },
        ]}>
          <Text style={styles.hint}>
            {scanError ?? (ready ? "Ține codul QR în chenar." : "Pornesc camera…")}
          </Text>
        </View>
      </View>
    </View>
  );
}

type QrScannerStatusProps =
  | { loadingMessage: string }
  | {
    icon: IconName;
    title: string;
    message: string;
    action: { label: string; onPress: () => void; disabled?: boolean; hint?: string };
  };

export function QrScannerStatus(props: QrScannerStatusProps) {
  const headerHeight = useHeaderHeight();
  const { bottom, left, right } = useSafeAreaInsets();

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={[
        styles.status,
        { paddingTop: headerHeight + 24, paddingLeft: left + 24, paddingRight: right + 24, paddingBottom: bottom + 24 },
      ]}
      style={styles.camera}
    >
      {"loadingMessage" in props ? (
        <>
          <ActivityIndicator color={accent} />
          <Text accessibilityRole="progressbar" style={styles.message}>{props.loadingMessage}</Text>
        </>
      ) : (
        <>
          <Icon name={props.icon} size={54} weight="medium" color={accent} />
          <Text accessibilityRole="header" style={styles.title}>{props.title}</Text>
          <Text style={styles.message}>{props.message}</Text>
          <Host colorScheme="dark" seedColor={accent} fitContents style={styles.action}>
            <Button
              label={props.action.label}
              disabled={props.action.disabled}
              onPress={props.action.onPress}
              modifiers={[
                controlSize("large"),
                foregroundStyle(filmingColors.ink),
                ...(props.action.hint ? [accessibilityHint(props.action.hint)] : []),
              ]}
            />
          </Host>
        </>
      )}
    </ScrollView>
  );
}

const CORNER_STROKE = 3;
const styles = StyleSheet.create({
  camera: { flex: 1 },
  scrim: { flex: 1, backgroundColor: "#00000099" },
  frameRow: { flexDirection: "row" },
  corner: {
    position: "absolute",
    width: 26,
    height: 26,
    borderColor: accent,
    borderCurve: "continuous",
  },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: CORNER_STROKE,
    borderLeftWidth: CORNER_STROKE,
    borderTopLeftRadius: 12,
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_STROKE,
    borderRightWidth: CORNER_STROKE,
    borderTopRightRadius: 12,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_STROKE,
    borderLeftWidth: CORNER_STROKE,
    borderBottomLeftRadius: 12,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_STROKE,
    borderRightWidth: CORNER_STROKE,
    borderBottomRightRadius: 12,
  },
  hintArea: { alignItems: "center", paddingTop: 16 },
  hint: {
    maxWidth: 340,
    color: theme.colors.text,
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  status: { flexGrow: 1, justifyContent: "center", alignItems: "center", gap: 14 },
  title: {
    maxWidth: 390,
    textAlign: "center",
    color: theme.colors.text,
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  message: { maxWidth: 320, textAlign: "center", color: filmingColors.muted, fontSize: 16 },
  action: { marginTop: 8, maxWidth: "100%" },
});
