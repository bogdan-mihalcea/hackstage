import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { Platform, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { api } from "@/api";
import { ApiRequestError } from "@/api/http";
import { getAccess, saveAccess, type DemoAccess } from "@/api/access";
import { getServer, setServer, subscribe as subscribeServer } from "@/api/server";
import { getSource, setSource, subscribe, type DataSource } from "@/api/source";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { ServerPicker } from "@/components/ServerPicker";
import type { ServerId } from "@/config";
import { theme } from "@/theme";

const serverSwitchError = "Nu am putut schimba serverul. Încearcă din nou.";

export default function AccessScreen() {
  const server = useSyncExternalStore(subscribeServer, getServer, getServer);
  // A second access screen can change servers while this form is offscreen.
  return <AccessForm key={server.id} server={server} />;
}

function AccessForm({ server }: { server: ReturnType<typeof getServer> }) {
  const router = useRouter();
  const { motiv } = useLocalSearchParams<{ motiv?: string }>();
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [savedServerId, setSavedServerId] = useState<ServerId | null>(null);
  const [error, setError] = useState<string | null>(() =>
    motiv === "respins" ? "Acces refuzat. Verifică numele de utilizator și parola." : null,
  );
  const busy = useRef(false);
  const [operation, setOperation] = useState<"switching" | "submitting" | "source" | null>(null);
  const useSavedAccess = savedServerId === server.id && !user.trim() && !password;
  const [source, setSourceValue] = useState<DataSource | null>(null);

  useEffect(() => {
    const unsubscribe = subscribe(setSourceValue);
    void getSource().then(setSourceValue);
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (motiv === "respins") setError("Acces refuzat. Verifică numele de utilizator și parola.");
  }, [motiv]);

  useEffect(() => {
    let active = true;
    void getAccess().then((access) => {
      if (active) setSavedServerId(access ? server.id : null);
    });
    return () => { active = false; };
  }, [server]);

  const chooseServer = async (id: ServerId) => {
    if (busy.current || id === getServer().id) return;
    busy.current = true;
    setOperation("switching");
    setUser("");
    setPassword("");
    setError(null);
    try {
      await setServer(id);
    } catch {
      setError(serverSwitchError);
    } finally {
      busy.current = false;
      setOperation(null);
    }
  };

  const submit = async () => {
    if (busy.current || server !== getServer() || source !== "server") return;
    if (useSavedAccess) {
      router.dismissTo("/");
      return;
    }
    const access: DemoAccess = { user: user.trim(), password };
    if (!access.user || !access.password) {
      setError("Completează numele de utilizator și parola.");
      return;
    }

    busy.current = true;
    setOperation("submitting");
    setError(null);
    try {
      await api.ping(access);
      if (server !== getServer()) return;
      await saveAccess(access);
      router.dismissTo("/");
    } catch (submitError: unknown) {
      setError(submitError instanceof ApiRequestError
        ? submitError.message
        : "Nu am putut păstra datele pe telefon. Încearcă din nou.");
    } finally {
      busy.current = false;
      setOperation(null);
    }
  };

  const toggleSource = async () => {
    if (busy.current || source === null) return;
    busy.current = true;
    setOperation("source");
    setError(null);
    try {
      const nextSource = await setSource(source === "fixtures" ? "server" : "fixtures");
      if (nextSource === "fixtures") router.dismissTo("/");
    } catch {
      setError("Nu am putut schimba sursa datelor. Încearcă din nou.");
    } finally {
      busy.current = false;
      setOperation(null);
    }
  };

  return (
    <Screen contentStyle={styles.screen}>
      <Stack.Screen options={{ title: "Acces la demo", headerTransparent: false }} />
      <ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.scrollContent}
        keyboardDismissMode={Platform.OS === "ios" ? "interactive" : "on-drag"}
        keyboardShouldPersistTaps="handled"
      >
        {source !== "fixtures" && (
          <Text style={styles.explanation}>
            Introdu datele primite în privat. Le păstrăm pe acest telefon.
          </Text>
        )}

        <View style={styles.form}>
          <View style={styles.field}>
            <Text accessibilityRole="header" style={styles.label}>Server</Text>
            <ServerPicker
              // Restore the persisted selection if SwiftUI selected a server that could not be saved.
              key={error === serverSwitchError ? "switch-failed" : "picker"}
              selection={server.id}
              inactive={operation !== null}
              onSelect={(id) => void chooseServer(id)}
            />
            <Text style={styles.hint}>Fiecare server are datele lui de acces.</Text>
          </View>

          {source !== "fixtures" && (
            <View style={styles.field}>
              <Text style={styles.label}>Nume de utilizator</Text>
              <TextInput
                accessibilityLabel="Numele de utilizator pentru demo."
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="off"
                editable={operation === null}
                onChangeText={setUser}
                placeholderTextColor={theme.colors.muted}
                returnKeyType="next"
                style={styles.input}
                textContentType="none"
                value={user}
              />
            </View>
          )}

          {source !== "fixtures" && (
            <View style={styles.field}>
              <Text style={styles.label}>Parolă</Text>
              <TextInput
                accessibilityLabel="Parola pentru demo."
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="off"
                editable={operation === null}
                onChangeText={setPassword}
                onSubmitEditing={() => void submit()}
                placeholderTextColor={theme.colors.muted}
                returnKeyType="done"
                secureTextEntry
                style={styles.input}
                textContentType="oneTimeCode"
                value={password}
              />
            </View>
          )}

          {error ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          ) : null}

          {source === "fixtures" ? (
            <Button
              label="Revino la festival"
              color="artist"
              variant="filled"
              disabled={operation !== null}
              onPress={() => router.dismissTo("/")}
            />
          ) : (
            <Button
              accessibilityLabel={operation !== null || useSavedAccess ? undefined : "Intră în demo cu datele introduse."}
              label={operation === "submitting" ? "Verific accesul…" : useSavedAccess ? "Folosește accesul salvat" : "Intră în demo"}
              color="artist"
              variant="filled"
              disabled={operation !== null || source === null}
              onPress={() => void submit()}
            />
          )}

          {source !== null ? (
            <Button
              accessibilityLabel={source === "fixtures" ? "Folosește datele de pe server." : "Folosește datele de probă."}
              label={source === "fixtures" ? "Folosește serverul" : "Folosește datele de probă"}
              color="neutral"
              variant="toned"
              disabled={operation !== null}
              onPress={() => void toggleSource()}
            />
          ) : null}
          <Button
            label="Setări demo"
            disabled={operation !== null}
            onPress={() => router.push("/setari")}
          />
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
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xl,
    gap: theme.spacing.md,
  },
  explanation: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
  },
  form: {
    gap: theme.spacing.md,
  },
  field: {
    gap: theme.spacing.xs,
  },
  label: {
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: 14,
  },
  hint: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 13,
  },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: theme.colors.studioBorder,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.md,
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: 16,
  },
  error: {
    color: theme.colors.danger,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    textAlign: "center",
  },
});
