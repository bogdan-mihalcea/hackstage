import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useIsFocused, useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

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

export default function RoleScreen() {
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
            router.replace({ pathname: "/acces", params: { motiv: "respins" } });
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
      <Screen contentStyle={styles.screen} edges={["top", "right", "bottom", "left"]}>
        <Text style={styles.status}>Verific accesul…</Text>
      </Screen>
    );
  }

  return (
    <Screen contentStyle={styles.screen}>
      <View style={styles.main}>
        <Text style={styles.title}>Seed</Text>
        <Text style={styles.slogan}>Seed‑ul nostru, feed‑ul vostru.</Text>

        <View style={styles.actions}>
          <Button
            accessibilityLabel="Vezi piesele tale și clipurile lor."
            label="Vezi piesele tale"
            color="lime"
            variant="filled"
            onPress={() => router.push("/artist")}
          />
          <Button
            accessibilityLabel="Deschide simularea aplicației unui partener, cu campaniile ei."
            label="Aplicația partenerului"
            color="pink"
            variant="toned"
            onPress={() => router.push("/gazda")}
          />
        </View>

        <Text style={styles.disclosure}>
          Demo: ecranele fanului stau într-o altă aplicație.{"\n"}Fiecare clip arată cum a fost folosit AI-ul.
        </Text>
      </View>

      <View style={styles.footer}>
        <View style={styles.settings}>
          {__DEV__ && source !== null ? (
            <Button
              accessibilityLabel={source === "fixtures" ? "Folosește datele de pe server." : "Folosește datele de probă."}
              label={source === "fixtures" ? "Folosește serverul" : "Folosește datele de probă"}
              color="neutral"
              variant="toned"
              onPress={() => void toggleSource()}
            />
          ) : null}
          <Button
            label="Server și acces"
            color="neutral"
            variant="toned"
            onPress={() => router.replace("/acces")}
          />
        </View>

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
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    justifyContent: "space-between",
  },
  main: {
    flex: 1,
    justifyContent: "center",
    gap: theme.spacing.lg,
  },
  title: {
    color: theme.colors.text,
    fontFamily: theme.fonts.title,
    fontSize: 46,
    textAlign: "center",
  },
  slogan: {
    color: theme.colors.text,
    fontFamily: theme.fonts.title,
    fontSize: 23,
    textAlign: "center",
  },
  actions: {
    gap: theme.spacing.md,
    marginTop: theme.spacing.md,
  },
  disclosure: {
    alignSelf: "center",
    maxWidth: 300,
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  footer: {
    gap: theme.spacing.md,
    paddingTop: theme.spacing.md,
  },
  settings: {
    gap: theme.spacing.sm,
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
