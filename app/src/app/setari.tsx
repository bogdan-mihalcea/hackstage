import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Stack, useIsFocused, useNavigation, useRouter } from "expo-router";
import { CommonActions } from "expo-router/react-navigation";
import { AccessibilityInfo, Alert, Platform, StyleSheet } from "react-native";

import { api } from "@/api";
import { clearAccess, getAccess } from "@/api/access";
import { ApiRequestError } from "@/api/http";
import { getServer, subscribe as subscribeServer } from "@/api/server";
import { getSource, setSource, subscribe, type DataSource } from "@/api/source";
import { DemoSettingsList } from "@/components/DemoSettingsList";
import { Screen } from "@/components/Screen";
import { resetDemoState } from "@/fan/demo-reset";

type PingState =
  | { kind: "loading" }
  | { kind: "no-access" }
  | { kind: "success"; time: string; server: ReturnType<typeof getServer> | null }
  | { kind: "error"; message: string };

function displayTime(value: string): string {
  // The server sends UTC; show the phone's local time.
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;

  const pad = (part: number) => String(part).padStart(2, "0");
  return `${pad(parsed.getHours())}:${pad(parsed.getMinutes())}:${pad(parsed.getSeconds())}`;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) return error.message;
  return "Ceva nu a mers. Încearcă din nou.";
}

function connectionLabel(state: PingState, server: ReturnType<typeof getServer> | null): string {
  switch (state.kind) {
    case "no-access":
      return "Acces necesar pentru server";
    case "error":
      return state.message;
    case "loading":
      return "Verific conexiunea…";
    case "success":
      if (state.server !== server) return "Verific conexiunea…";
      return server === null ? "Conexiune locală" : `Conectat · ${server.label} · ${displayTime(state.time)}`;
  }
}

export default function DemoSettingsScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const server = useSyncExternalStore(subscribeServer, getServer, getServer);
  const [source, setSourceValue] = useState<DataSource | null>(null);
  const [pingState, setPingState] = useState<PingState>({ kind: "loading" });
  const [pingAttempt, setPingAttempt] = useState(0);
  const busy = useRef(false);
  const [switchingSource, setSwitchingSource] = useState(false);
  const [resetting, setResetting] = useState(false);
  const pingServer = source === "server" ? server : null;

  useEffect(() => {
    let active = true;
    const unsubscribe = subscribe((nextSource) => setSourceValue(nextSource));

    void getSource().then((nextSource) => {
      if (active) setSourceValue(nextSource);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!isFocused || source === null) return;

    let active = true;
    setPingState({ kind: "loading" });

    void (async () => {
      try {
        const access = source === "server" ? await getAccess() : undefined;
        if (!active) return;
        if (access === null) {
          setPingState({ kind: "no-access" });
          return;
        }
        const response = await api.ping(access);
        if (active) setPingState({ kind: "success", time: response.time, server: pingServer });
      } catch (error: unknown) {
        if (!active || (pingServer !== null && pingServer !== getServer())) return;
        if (error instanceof ApiRequestError && error.kind === "access") {
          void clearAccess().catch(() => undefined).then(() => {
            if (active && pingServer === getServer()) {
              router.replace({ pathname: "/acces", params: { motiv: "respins" } });
            }
          });
          return;
        }
        setPingState({ kind: "error", message: getErrorMessage(error) });
      }
    })();

    return () => {
      active = false;
    };
  }, [isFocused, pingAttempt, pingServer, router, source]);

  useEffect(() => {
    if (Platform.OS === "ios" && isFocused && pingState.kind === "error") {
      AccessibilityInfo.announceForAccessibility(pingState.message);
    }
  }, [isFocused, pingState]);

  const retryPing = useCallback(() => setPingAttempt((current) => current + 1), []);

  const toggleSource = useCallback(async () => {
    if (busy.current || source === null) return;
    const nextSource = source === "fixtures" ? "server" : "fixtures";

    busy.current = true;
    setSwitchingSource(true);
    try {
      await setSource(nextSource);
      if ((await getAccess()) === null) {
        router.dismissTo(nextSource === "fixtures" ? "/" : "/acces");
      }
    } catch (error) {
      setPingState({ kind: "error", message: getErrorMessage(error) });
    } finally {
      busy.current = false;
      setSwitchingSource(false);
    }
  }, [router, source]);

  const reset = async () => {
    if (busy.current) return;
    busy.current = true;
    setResetting(true);
    try {
      await resetDemoState();
      const stack = navigation.getState();
      if (stack) {
        navigation.dispatch(CommonActions.reset({ ...stack, index: 0, routes: [{ name: "(gazda)" }] }));
      } else {
        router.dismissTo("/");
      }
      requestAnimationFrame(() => Alert.alert("Demo resetat", "Poți începe o nouă rundă."));
    } catch {
      Alert.alert("Nu am putut reseta demo-ul", "Încearcă din nou.");
    } finally {
      busy.current = false;
      setResetting(false);
    }
  };

  const confirmReset = () => {
    if (busy.current) return;
    Alert.alert(
      "Resetezi demo-ul?",
      "Clipurile făcute pe acest telefon, contul TikTok conectat și înscrierea în concurs dispar din aplicație. Accesul la server rămâne.",
      [
        { text: "Renunță", style: "cancel" },
        { text: "Resetează", style: "destructive", onPress: () => void reset() },
      ],
    );
  };

  return (
    <Screen contentStyle={styles.screen}>
      <Stack.Screen options={{ headerTransparent: false }} />
      <DemoSettingsList
        connectionStatus={connectionLabel(pingState, pingServer)}
        connectionError={pingState.kind === "error"}
        source={source}
        switchingSource={switchingSource}
        resetting={resetting}
        onRetry={retryPing}
        onOpenAccess={() => router.push("/acces")}
        onToggleSource={() => void toggleSource()}
        onConfirmReset={confirmReset}
        onOpenArtist={() => router.push("/artist")}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
});
