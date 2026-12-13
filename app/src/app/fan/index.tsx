import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  AccessibilityInfo,
  Alert,
  AppState,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useCameraPermissions } from "expo-camera";
import { isDevice } from "expo-device";
import { Stack, useFocusEffect, useIsFocused, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { getCurrentSource, subscribe } from "@/api/source";
import type { KitEntry } from "@/api/types";
import { Button } from "@/components/Button";
import { useRequireAccess } from "@/hooks/use-require-access";
import { allowedKitOrigins, parseKitLink } from "@/fan/kit-link";
import { QrCamera, QrScannerStatus } from "@/fan/qr-scanner-view";
import { haptics } from "@/lib/haptics";
import { theme } from "@/theme";

const INVALID_MESSAGE = "Codul nu e de la Seed. Scanează codul primit de la artist.";
const INVALID_LINK_MESSAGE = "Linkul nu e valid. Verifică dacă l-ai copiat integral.";
const INVALID_MESSAGE_MS = 3_000;

export default function FanScannerScreen() {
  const router = useRouter();
  const hasAccess = useRequireAccess();
  const isFocused = useIsFocused();
  const source = useSyncExternalStore(subscribe, getCurrentSource, getCurrentSource);
  const [permission, requestPermission, refreshPermission] = useCameraPermissions({ get: false });
  const [permissionChecked, setPermissionChecked] = useState(false);
  const [requestPending, setRequestPending] = useState(false);
  const [cameraUnavailable, setCameraUnavailable] = useState(false);
  const [isForeground, setIsForeground] = useState(AppState.currentState === "active");
  const [isScanning, setIsScanning] = useState(true);
  const [scanError, setScanError] = useState<string | null>(null);
  const [pastedLink, setPastedLink] = useState("");
  const scanned = useRef(true);
  const invalidScans = useRef(new Map<string, number>());
  const errorTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const canCheckPermission = hasAccess && isDevice && isFocused && isForeground;

  useFocusEffect(
    useCallback(() => {
      setIsScanning(true);
      setCameraUnavailable(false);
      scanned.current = false;
      invalidScans.current.clear();
      setScanError(null);

      return () => {
        scanned.current = true;
        setPermissionChecked(false);
        if (errorTimeout.current !== null) clearTimeout(errorTimeout.current);
      };
    }, []),
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      setIsForeground(state === "active");
      if (state !== "active") setPermissionChecked(false);
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!canCheckPermission) return;
    let active = true;
    // Recheck Settings changes before mounting the camera again.
    void refreshPermission().then(
      () => {
        if (active) setPermissionChecked(true);
      },
      () => {
        if (active) setCameraUnavailable(true);
      },
    );
    return () => {
      active = false;
    };
  }, [canCheckPermission, refreshPermission]);

  const askForCamera = async () => {
    if (requestPending || AppState.currentState !== "active") return;
    setRequestPending(true);
    try {
      await requestPermission();
    } catch {
      setCameraUnavailable(true);
    } finally {
      setRequestPending(false);
    }
  };

  const showInvalidCode = useCallback((value: string, message = INVALID_MESSAGE) => {
    const now = Date.now();
    for (const [scannedValue, scannedAt] of invalidScans.current) {
      if (now - scannedAt >= INVALID_MESSAGE_MS) invalidScans.current.delete(scannedValue);
    }
    if (invalidScans.current.has(value)) return;

    invalidScans.current.set(value, now);
    setScanError(message);
    if (errorTimeout.current !== null) clearTimeout(errorTimeout.current);
    errorTimeout.current = setTimeout(() => setScanError(null), INVALID_MESSAGE_MS);
  }, []);

  useEffect(() => {
    if (scanError && isFocused && isForeground) {
      AccessibilityInfo.announceForAccessibility(scanError);
    }
  }, [isFocused, isForeground, scanError]);

  const openKit = useCallback(
    (kitLink: { token: string; entry: KitEntry }) => {
      if (scanned.current || AppState.currentState !== "active") return;
      scanned.current = true;
      setIsScanning(false);
      setScanError(null);
      if (errorTimeout.current !== null) clearTimeout(errorTimeout.current);
      Keyboard.dismiss();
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
      if (scanned.current || AppState.currentState !== "active") return;
      const kitLink = parseKitLink(value, allowedKitOrigins(source));
      if (kitLink) openKit(kitLink);
      else showInvalidCode(value);
    },
    [openKit, showInvalidCode, source],
  );

  const openPastedLink = useCallback(() => {
    if (!__DEV__ || scanned.current || AppState.currentState !== "active") return;
    const value = pastedLink.trim();
    if (!value) return;
    const kitLink = parseKitLink(value, allowedKitOrigins(source));
    if (kitLink) openKit(kitLink);
    else showInvalidCode(value, INVALID_LINK_MESSAGE);
  }, [openKit, pastedLink, showInvalidCode, source]);

  const canGoBack = router.canGoBack();
  const showCamera = canCheckPermission && permissionChecked && permission?.granted && !cameraUnavailable;

  let content = null;
  if (!hasAccess) {
    content = <QrScannerStatus loadingMessage="Verific accesul…" />;
  } else if (!isDevice || cameraUnavailable) {
    content = (
      <QrScannerStatus
        icon="camera.fill"
        title="Camera nu e disponibilă"
        message="Poți deschide o piesă din festival."
        action={{ label: "Alege o piesă", onPress: () => router.push("/melodii") }}
      />
    );
  } else if (!permissionChecked || !permission) {
    content = <QrScannerStatus loadingMessage="Verific accesul la cameră…" />;
  } else if (!permission.granted && !permission.canAskAgain) {
    content = (
      <QrScannerStatus
        icon="lock.fill"
        title="Accesul la cameră e oprit"
        message="Activează camera pentru Seed în Configurări ca să poți scana codul QR."
        action={{
          label: "Deschide Configurări",
          onPress: () => void Linking.openSettings().catch(() => {
            Alert.alert("Configurări indisponibile", "Deschide Configurări și activează camera pentru Seed.");
          }),
        }}
      />
    );
  } else if (!permission.granted) {
    content = (
      <QrScannerStatus
        icon="qrcode.viewfinder"
        title="Acces la cameră"
        message="Seed folosește camera ca să scanezi codul QR."
        action={{
          label: "Continuă",
          hint: "Deschide cererea de acces la cameră.",
          disabled: requestPending,
          onPress: () => void askForCamera(),
        }}
      />
    );
  } else if (showCamera) {
    content = (
      <QrCamera
        active={isScanning}
        onScan={handleScan}
        onMountError={() => setCameraUnavailable(true)}
        scanError={scanError}
      />
    );
  }

  return (
    <KeyboardAvoidingView behavior={__DEV__ ? "padding" : undefined} style={styles.screen}>
      <Stack.Screen options={{
        headerTransparent: true,
        headerShadowVisible: false,
        headerBackButtonDisplayMode: "minimal",
        headerBackVisible: canGoBack,
        headerTitleStyle: { fontFamily: "System", fontWeight: "600", color: theme.colors.text },
      }} />
      {!canGoBack && (
        <Stack.Toolbar placement="left">
          <Stack.Toolbar.Button
            accessibilityLabel="Înapoi la ecranul de start"
            icon="chevron.left"
            onPress={() => router.replace("/")}
          />
        </Stack.Toolbar>
      )}
      {content}
      {__DEV__ && hasAccess && (
        <SafeAreaView edges={["bottom", "left", "right"]} style={styles.devPanel}>
          {!showCamera && scanError && <Text style={styles.scanError}>{scanError}</Text>}
          <View style={styles.devRow}>
            <TextInput
              accessibilityLabel="Lipește aici linkul invitației Seed"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              onChangeText={setPastedLink}
              onSubmitEditing={openPastedLink}
              placeholder="Lipește linkul invitației"
              placeholderTextColor={theme.colors.muted}
              returnKeyType="go"
              style={styles.devInput}
              value={pastedLink}
            />
            <Button
              accessibilityLabel="Deschide invitația din linkul introdus"
              disabled={pastedLink.trim().length === 0}
              label="Deschide"
              onPress={openPastedLink}
            />
          </View>
        </SafeAreaView>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.colors.background },
  devPanel: {
    backgroundColor: theme.colors.surface,
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  devRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  devInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.sm,
    color: theme.colors.text,
    fontSize: 14,
  },
  scanError: { color: theme.colors.text, fontSize: 15, textAlign: "center" },
});
