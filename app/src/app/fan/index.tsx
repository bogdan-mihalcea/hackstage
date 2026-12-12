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
import { Stack, useFocusEffect, useRouter } from "expo-router";

import { getSource, type DataSource } from "@/api/source";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { useRequireAccess } from "@/hooks/use-require-access";
import { allowedKitOrigins, parseKitLink } from "@/fan/kit-link";
import { haptics } from "@/lib/haptics";
import { theme } from "@/theme";

const INVALID_MESSAGE = "Codul nu e de la Seed. Scanează codul primit de la artist.";
const INVALID_LINK_MESSAGE = "Linkul nu e valid. Verifică dacă l-ai copiat integral.";
const INVALID_MESSAGE_MS = 3_000;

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

  const showInvalidCode = useCallback((value: string, message = INVALID_MESSAGE) => {
    const now = Date.now();
    for (const [scannedValue, scannedAt] of invalidScans.current) {
      if (now - scannedAt >= INVALID_MESSAGE_MS) invalidScans.current.delete(scannedValue);
    }
    const lastSeen = invalidScans.current.get(value);
    if (lastSeen !== undefined && now - lastSeen < INVALID_MESSAGE_MS) return;

    invalidScans.current.set(value, now);
    setScanError(message);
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
      haptics.tap();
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
    else showInvalidCode(value, INVALID_LINK_MESSAGE);
  }, [openKit, pastedLink, showInvalidCode, source]);

  if (!hasAccess) {
    return (
      <Screen contentStyle={styles.screen}>
        <Text style={styles.status}>Verific accesul…</Text>
      </Screen>
    );
  }

  const permissionContent = !permission?.granted ? (
    permission && !permission.canAskAgain ? (
      <View style={styles.permissionContent}>
        <Text style={styles.permissionMessage}>
          Seed nu are acces la cameră. Îl poți activa în Configurări.
        </Text>
        <Button
          color="fan"
          accessibilityLabel="Deschide Configurări pentru a permite accesul Seed la cameră."
          label="Deschide Configurări"
          onPress={() => void Linking.openSettings().catch(() => undefined)}
          variant="filled"
        />
      </View>
    ) : (
      <View style={styles.permissionContent}>
        <Text style={styles.permissionMessage}>
          Seed folosește camera ca să scanezi codul QR.
        </Text>
        <Button
          color="fan"
          accessibilityLabel="Continuă la cererea de acces la cameră."
          label="Continuă"
          onPress={() => void requestPermission()}
          variant="filled"
        />
      </View>
    )
  ) : cameraUnavailable ? (
    <View style={styles.permissionContent}>
      <Text accessibilityRole="alert" style={styles.permissionMessage}>
        Camera nu e disponibilă. Scanează codul de pe alt telefon cu Seed.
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
        <Text style={styles.scanHint}>Ține codul QR în chenar.</Text>
      </View>
    </>
  );

  return (
    <Screen contentStyle={styles.screen} headerInset>
      {/* Opened from the role screen, the native back button is enough; without history we offer our own. */}
      {router.canGoBack() ? null : (
        <>
          <Stack.Screen options={{ headerBackVisible: false }} />
          <Stack.Toolbar placement="left">
            <Stack.Toolbar.Button
              accessibilityLabel="Înapoi la ecranul de start."
              onPress={() => router.replace("/")}
            >
              Înapoi
            </Stack.Toolbar.Button>
          </Stack.Toolbar>
        </>
      )}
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
            accessibilityLabel="Lipește aici linkul invitației Seed."
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            onChangeText={setPastedLink}
            onSubmitEditing={() => void openPastedLink()}
            placeholder="Lipește linkul invitației"
            placeholderTextColor={theme.colors.muted}
            returnKeyType="go"
            style={styles.devInput}
            value={pastedLink}
          />
          <Button
            accessibilityLabel="Deschide invitația din linkul introdus."
            color="fan"
            disabled={pastedLink.trim().length === 0}
            label="Deschide invitația"
            onPress={() => void openPastedLink()}
          />
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
  cameraStage: {
    flex: 1,
    minHeight: 220,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  cameraOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    padding: theme.spacing.md,
    backgroundColor: "#00000029",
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
    borderColor: theme.colors.fanText,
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
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.mediaScrim,
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: 14,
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
    minWidth: 0,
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
