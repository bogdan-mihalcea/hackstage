import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useIsFocused, useNavigation, useRouter } from "expo-router";
import { CommonActions } from "expo-router/react-navigation";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { api } from "@/api";
import { clearAccess, getAccess } from "@/api/access";
import { ApiRequestError } from "@/api/http";
import { getServer, subscribe as subscribeServer } from "@/api/server";
import { getSource, setSource, subscribe, type DataSource } from "@/api/source";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { resetDemoState } from "@/fan/demo-reset";
import { theme } from "@/theme";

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

export default function DemoSettingsScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const isFocused = useIsFocused();
  const server = useSyncExternalStore(subscribeServer, getServer, getServer);
  const [source, setSourceValue] = useState<DataSource | null>(null);
  const [pingState, setPingState] = useState<PingState>({ kind: "loading" });
  const [pingAttempt, setPingAttempt] = useState(0);
  const busy = useRef(false);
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

  const retryPing = useCallback(() => setPingAttempt((current) => current + 1), []);

  const toggleSource = useCallback(async () => {
    if (busy.current || source === null) return;
    const nextSource = source === "fixtures" ? "server" : "fixtures";

    busy.current = true;
    try {
      await setSource(nextSource);
      if ((await getAccess()) === null) {
        router.dismissTo(nextSource === "fixtures" ? "/" : "/acces");
      }
    } catch (error) {
      setPingState({ kind: "error", message: getErrorMessage(error) });
    } finally {
      busy.current = false;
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
    <Screen headerInset contentStyle={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="never">
        <View style={styles.settings}>
          {pingState.kind === "no-access" ? (
            <Text style={styles.status}>Acces necesar pentru server</Text>
          ) : pingState.kind === "loading" || (pingState.kind === "success" && pingState.server !== pingServer) ? (
            <Text style={styles.status}>Verific conexiunea…</Text>
          ) : pingState.kind === "error" ? (
            <View style={styles.errorRow}>
              <Text accessibilityRole="alert" style={styles.errorText}>
                {pingState.message}
              </Text>
              <Button
                accessibilityLabel="Încearcă din nou conectarea la server."
                label="Încearcă din nou"
                color="neutral"
                disabled={resetting}
                onPress={retryPing}
              />
            </View>
          ) : source === "fixtures" ? (
            <Text style={styles.status}>Conexiune locală</Text>
          ) : (
            <Text style={styles.status}>Conectat · {server.label} · {displayTime(pingState.time)}</Text>
          )}

          <Button color="artist" label="Server și acces" disabled={resetting} onPress={() => router.push("/acces")} />
          {source !== null ? (
            <Button
              accessibilityLabel={source === "fixtures" ? "Folosește datele de pe server." : "Folosește datele de probă."}
              label={source === "fixtures" ? "Folosește serverul" : "Folosește datele de probă"}
              color="neutral"
              variant="toned"
              disabled={resetting}
              onPress={() => void toggleSource()}
            />
          ) : null}
          <Button
            label={resetting ? "Resetez demo-ul…" : "Resetează demo-ul"}
            color="neutral"
            variant="toned"
            disabled={resetting}
            onPress={confirmReset}
          />
        </View>

        <View style={styles.reserve}>
          <Pressable
            accessibilityLabel="Deschide ecranele artistului, păstrate ca rezervă."
            accessibilityRole="button"
            disabled={resetting}
            onPress={() => router.push("/artist")}
            style={({ pressed }) => [styles.reserveRow, pressed && styles.pressed]}
          >
            <Text style={styles.reserveLabel}>Ecranele artistului (rezervă)</Text>
          </Pressable>
          <Text style={styles.status}>Partea artistului se folosește din studioul web.</Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  content: {
    flexGrow: 1,
    justifyContent: "space-between",
    gap: theme.spacing.lg,
    padding: theme.spacing.md,
  },
  settings: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.studioBorder,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    gap: theme.spacing.sm,
    padding: theme.spacing.md,
  },
  reserve: {
    borderTopColor: theme.colors.border,
    borderTopWidth: 1,
    paddingTop: theme.spacing.xs,
  },
  reserveRow: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    paddingVertical: theme.spacing.sm,
  },
  reserveLabel: {
    ...theme.type.label,
    color: theme.colors.artist,
    textAlign: "center",
  },
  pressed: {
    opacity: 0.75,
  },
  status: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 13,
    textAlign: "center",
  },
  errorRow: {
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  errorText: {
    color: theme.colors.danger,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    textAlign: "center",
  },
});
