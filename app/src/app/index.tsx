import { useCallback, useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { api } from "@/api";
import { clearAccess } from "@/api/access";
import { ApiRequestError } from "@/api/http";
import { getSource, setSource, subscribe, type DataSource } from "@/api/source";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { useRequireAccess } from "@/hooks/use-require-access";
import { theme } from "@/theme";

type PingState =
  | { kind: "loading" }
  | { kind: "success"; time: string }
  | { kind: "error"; message: string };

function displayTime(value: string): string {
  const timePart = value.match(/(?:T|\s)(\d{2}:\d{2}:\d{2})/);
  if (timePart) return timePart[1];

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;

  return parsed.toLocaleTimeString("ro-RO", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Serverul a răspuns cu o eroare.";
}

export default function RoleScreen() {
  const router = useRouter();
  const hasAccess = useRequireAccess();
  const [source, setSourceValue] = useState<DataSource | null>(null);
  const [pingState, setPingState] = useState<PingState>({ kind: "loading" });
  const [pingAttempt, setPingAttempt] = useState(0);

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
    if (!hasAccess || source === null) return;

    let active = true;
    setPingState({ kind: "loading" });

    void api
      .ping()
      .then((response) => {
        if (active) setPingState({ kind: "success", time: response.time });
      })
      .catch((error: unknown) => {
        if (!active) return;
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
  }, [hasAccess, pingAttempt, router, source]);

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

  const changeAccessCode = useCallback(async () => {
    try {
      await clearAccess();
      router.replace("/acces");
    } catch (error) {
      setPingState({ kind: "error", message: getErrorMessage(error) });
    }
  }, [router]);

  if (!hasAccess) {
    return (
      <Screen contentStyle={styles.screen}>
        <Text style={styles.status}>Verific codul de acces…</Text>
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
            label="Sunt artist"
            color="lime"
            variant="filled"
            onPress={() => router.push("/artist")}
          />
          <Button
            label="Am un kit"
            color="pink"
            variant="toned"
            onPress={() => router.push("/fan")}
          />
        </View>

        <Text style={styles.disclosure}>
          Fără cont · Fiecare clip e marcat «Montaj asistat de AI»
        </Text>
      </View>

      <View style={styles.footer}>
        {__DEV__ && source !== null ? (
          <View style={styles.devActions}>
            <Button
              label={`Date de probă / Server · ${source === "fixtures" ? "Date de probă" : "Server"}`}
              color="neutral"
              variant="toned"
              onPress={() => void toggleSource()}
            />
            <Button
              label="Schimbă codul de acces"
              color="neutral"
              variant="toned"
              onPress={() => void changeAccessCode()}
            />
          </View>
        ) : null}

        {pingState.kind === "loading" ? (
          <Text style={styles.status}>Verific serverul…</Text>
        ) : pingState.kind === "error" ? (
          <View style={styles.errorRow}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {pingState.message}
            </Text>
            <Button label="Reîncearcă" color="neutral" onPress={retryPing} />
          </View>
        ) : source === "fixtures" ? (
          <Text style={styles.status}>Date de probă</Text>
        ) : (
          <Text style={styles.status}>Server: conectat · {displayTime(pingState.time)}</Text>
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
    fontWeight: "800",
    textAlign: "center",
  },
  slogan: {
    color: theme.colors.text,
    fontFamily: theme.fonts.title,
    fontSize: 23,
    fontWeight: "700",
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
  devActions: {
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
