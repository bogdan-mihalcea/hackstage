import { useCallback, useEffect, useRef, useState } from "react";
import {
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";

import { getSource, type DataSource } from "@/api/source";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { useRequireAccess } from "@/hooks/use-require-access";
import { allowedKitOrigins, parseKitLink } from "@/fan/kit-link";
import { theme } from "@/theme";

const INVALID_MESSAGE = "Codul acesta nu e un kit Seed.";
const INVALID_MESSAGE_MS = 3_000;

function BackControl({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityLabel="Înapoi la roluri"
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.backControl, pressed && styles.pressed]}
    >
      <Text style={styles.backArrow}>‹</Text>
      <Text style={styles.backLabel}>Înapoi</Text>
    </Pressable>
  );
}

export default function FanScannerScreen() {
  const router = useRouter();
  const hasAccess = useRequireAccess();
  const [permission, requestPermission] = useCameraPermissions();
  const [source, setSource] = useState<DataSource | null>(null);
  const [cameraUnavailable, setCameraUnavailable] = useState(false);
  const [isFocused, setIsFocused] = useState(true);
  const [isScanning, setIsScanning] = useState(true);
  const [scanError, setScanError] = useState<string | null>(null);
  const [pastedLink, setPastedLink] = useState("");
  const scanned = useRef(false);
  const invalidScans = useRef(new Map<string, number>());
  const errorTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let active = true;
    void getSource().then((nextSource) => {
      if (active) setSource(nextSource);
    });
    return () => {
      active = false;
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      setIsFocused(true);
      setIsScanning(true);
      setCameraUnavailable(false);
      scanned.current = false;
      invalidScans.current.clear();
      setScanError(null);
      if (errorTimeout.current !== null) clearTimeout(errorTimeout.current);

      return () => {
        setIsFocused(false);
        setIsScanning(false);
        scanned.current = true;
        if (errorTimeout.current !== null) clearTimeout(errorTimeout.current);
      };
    }, []),
  );

  useEffect(
    () => () => {
      if (errorTimeout.current !== null) clearTimeout(errorTimeout.current);
    },
    [],
  );

  const showInvalidCode = useCallback((value: string) => {
    const now = Date.now();
    for (const [scannedValue, scannedAt] of invalidScans.current) {
      if (now - scannedAt >= INVALID_MESSAGE_MS) invalidScans.current.delete(scannedValue);
    }
    const lastSeen = invalidScans.current.get(value);
    if (lastSeen !== undefined && now - lastSeen < INVALID_MESSAGE_MS) return;

    invalidScans.current.set(value, now);
    setScanError(INVALID_MESSAGE);
    if (errorTimeout.current !== null) clearTimeout(errorTimeout.current);
    errorTimeout.current = setTimeout(() => setScanError(null), INVALID_MESSAGE_MS);
  }, []);

  const openKit = useCallback(
    (kitLink: { token: string; entry: "qr" | "buton" | "link" }) => {
      if (scanned.current) return;
      scanned.current = true;
      setIsScanning(false);
      setScanError(null);
      if (errorTimeout.current !== null) clearTimeout(errorTimeout.current);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      router.push({
        pathname: "/fan/kit/[token]",
        params: { token: kitLink.token, entry: kitLink.entry },
      } as never);
    },
    [router],
  );

  const handleScan = useCallback(
    (value: string) => {
      if (scanned.current || source === null) return;
      const kitLink = parseKitLink(value, allowedKitOrigins(source));
      if (kitLink) openKit(kitLink);
      else showInvalidCode(value);
    },
    [openKit, showInvalidCode, source],
  );

  const openPastedLink = useCallback(async () => {
    const currentSource = source ?? (await getSource());
    if (source === null) setSource(currentSource);
    const value = pastedLink.trim();
    const kitLink = parseKitLink(value, allowedKitOrigins(currentSource));
    if (kitLink) openKit(kitLink);
    else showInvalidCode(value);
  }, [openKit, pastedLink, showInvalidCode, source]);

  if (!hasAccess) {
    return (
      <Screen contentStyle={styles.screen}>
        <Text style={styles.status}>Verific codul de acces…</Text>
      </Screen>
    );
  }

  const permissionContent = !permission?.granted ? (
    permission && !permission.canAskAgain ? (
      <View style={styles.permissionContent}>
        <Text style={styles.permissionMessage}>
          Camera e oprită pentru Seed. O poți porni din Setări.
        </Text>
        <Button
          color="pink"
          label="Deschide Setările"
          onPress={() => void Linking.openSettings().catch(() => undefined)}
          variant="filled"
        />
      </View>
    ) : (
      <View style={styles.permissionContent}>
        <Text style={styles.permissionMessage}>
          Seed are nevoie de cameră ca să scaneze codul kitului.
        </Text>
        <Button
          color="pink"
          label="Permite camera"
          onPress={() => void requestPermission()}
          variant="filled"
        />
      </View>
    )
  ) : cameraUnavailable ? (
    <View style={styles.permissionContent}>
      <Text accessibilityRole="alert" style={styles.permissionMessage}>
        Camera nu e disponibilă pe acest dispozitiv.
      </Text>
    </View>
  ) : (
    <>
      <CameraView
        active={isFocused && isScanning}
        barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
        onBarcodeScanned={source === null || !isScanning ? undefined : ({ data }) => handleScan(data)}
        onMountError={() => setCameraUnavailable(true)}
        style={StyleSheet.absoluteFill}
      />
      <View pointerEvents="none" style={styles.cameraOverlay}>
        <View style={styles.scanFrame}>
          <View style={[styles.corner, styles.topLeft]} />
          <View style={[styles.corner, styles.topRight]} />
          <View style={[styles.corner, styles.bottomLeft]} />
          <View style={[styles.corner, styles.bottomRight]} />
        </View>
        <Text style={styles.scanHint}>Îndreaptă camera spre codul QR al kitului.</Text>
      </View>
    </>
  );

  return (
    <Screen contentStyle={styles.screen}>
      <BackControl onPress={() => router.replace("/")} />
      <Text style={styles.title}>Scanează un kit</Text>
      <View style={styles.cameraStage}>
        {permissionContent}
      </View>
      {scanError ? (
        <Text accessibilityRole="alert" style={styles.scanError}>
          {scanError}
        </Text>
      ) : null}
      {__DEV__ ? (
        <View style={styles.devPanel}>
          <TextInput
            accessibilityLabel="Lipește linkul kitului"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            onChangeText={setPastedLink}
            onSubmitEditing={() => void openPastedLink()}
            placeholder="Lipește linkul kitului"
            placeholderTextColor={theme.colors.muted}
            returnKeyType="go"
            style={styles.devInput}
            value={pastedLink}
          />
          <Button
            color="pink"
            disabled={pastedLink.trim().length === 0}
            label="Deschide"
            onPress={() => void openPastedLink()}
            variant="filled"
          />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
    gap: theme.spacing.sm,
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
  title: {
    color: theme.colors.pink,
    fontFamily: theme.fonts.title,
    fontSize: 28,
    fontWeight: "800",
  },
  cameraStage: {
    flex: 1,
    minHeight: 220,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
  },
  cameraOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    padding: theme.spacing.md,
    backgroundColor: "rgba(19, 11, 38, 0.16)",
  },
  scanFrame: {
    width: 230,
    maxWidth: "80%",
    aspectRatio: 1,
  },
  corner: {
    position: "absolute",
    width: 34,
    height: 34,
    borderColor: theme.colors.pink,
  },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: theme.radii.sm,
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: theme.radii.sm,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: theme.radii.sm,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: theme.radii.sm,
  },
  scanHint: {
    position: "absolute",
    bottom: theme.spacing.md,
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
  permissionContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.lg,
  },
  permissionMessage: {
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: 16,
    lineHeight: 23,
    textAlign: "center",
  },
  scanError: {
    color: theme.colors.danger,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    textAlign: "center",
  },
  devPanel: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.sm,
    paddingBottom: theme.spacing.xs,
  },
  devInput: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: 14,
  },
  status: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 16,
  },
  pressed: {
    opacity: 0.75,
  },
});
