import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useIsFocused, useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { api } from "@/api";
import { clearAccess } from "@/api/access";
import { ApiRequestError } from "@/api/http";
import { getServer, subscribe as subscribeServer } from "@/api/server";
import { getSource, setSource, subscribe, type DataSource } from "@/api/source";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { useRequireAccess } from "@/hooks/use-require-access";
import { theme } from "@/theme";

type PingState =
  | { kind: "loading" }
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
  const isFocused = useIsFocused();
  const hasAccess = useRequireAccess();
  const server = useSyncExternalStore(subscribeServer, getServer, getServer);
  const [source, setSourceValue] = useState<DataSource | null>(null);
  const [pingState, setPingState] = useState<PingState>({ kind: "loading" });
  const [pingAttempt, setPingAttempt] = useState(0);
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
    if (!isFocused || !hasAccess || source === null) return;

    let active = true;
    setPingState({ kind: "loading" });

    void api
      .ping()
      .then((response) => {
        if (active) setPingState({ kind: "success", time: response.time, server: pingServer });
      })
      .catch((error: unknown) => {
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
      });

    return () => {
      active = false;
    };
  }, [hasAccess, isFocused, pingAttempt, pingServer, router, source]);

  const retryPing = useCallback(() => setPingAttempt((current) => current + 1), []);

  const toggleSource = useCallback(async () => {
    if (source === null) return;
    const nextSource = source === "fixtures" ? "server" : "fixtures";

    try {
      await setSource(nextSource);
    } catch (error) {
      setPingState({ kind: "error", message: getErrorMessage(error) });
    }
  }, [source]);

  if (!hasAccess) {
    return (
      <Screen headerInset>
        <Text style={styles.status}>Verific accesul…</Text>
      </Screen>
    );
  }

  return (
    <Screen headerInset contentStyle={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} contentInsetAdjustmentBehavior="never">
        <View style={styles.settings}>
          {pingState.kind === "loading" || (pingState.kind === "success" && pingState.server !== pingServer) ? (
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
                onPress={retryPing}
              />
            </View>
          ) : source === "fixtures" ? (
            <Text style={styles.status}>Date de probă</Text>
          ) : (
            <Text style={styles.status}>Conectat · {server.label} · {displayTime(pingState.time)}</Text>
          )}

          <Button label="Server și acces" onPress={() => router.push("/acces")} />
          {__DEV__ && source !== null ? (
            <Button
              accessibilityLabel={source === "fixtures" ? "Folosește datele de pe server." : "Folosește datele de probă."}
              label={source === "fixtures" ? "Folosește serverul" : "Folosește datele de probă"}
              color="neutral"
              variant="toned"
              onPress={() => void toggleSource()}
            />
          ) : null}
        </View>

        <View style={styles.reserve}>
          <Pressable
            accessibilityLabel="Deschide ecranele artistului, păstrate ca rezervă."
            accessibilityRole="button"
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
    gap: theme.spacing.sm,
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
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 15,
    fontWeight: "600",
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
