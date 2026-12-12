import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { api } from "@/api";
import { ApiRequestError } from "@/api/http";
import { getAccess, saveAccess, type DemoAccess } from "@/api/access";
import { getServer, setServer, subscribe as subscribeServer } from "@/api/server";
import { getSource, setSource, subscribe, type DataSource } from "@/api/source";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { SERVERS, type ServerId } from "@/config";
import { theme } from "@/theme";

export default function AccessScreen() {
  const router = useRouter();
  const { motiv } = useLocalSearchParams<{ motiv?: string }>();
  const server = useSyncExternalStore(subscribeServer, getServer, getServer);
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
      setError("Nu am putut schimba serverul. Încearcă din nou.");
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
      <KeyboardAvoidingView
        style={styles.keyboardAvoidingView}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={styles.scrollContent}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.title}>Acces la demo</Text>
          {source !== "fixtures" && (
            <Text style={styles.explanation}>
              Introdu datele primite în privat. Le păstrăm pe acest telefon.
            </Text>
          )}

          <View style={styles.form}>
            <View style={styles.field}>
              <Text style={styles.label}>Server</Text>
              <View accessibilityLabel="Server" accessibilityRole="radiogroup" style={styles.segments}>
                {SERVERS.map(({ id, label }) => {
                  const selected = id === server.id;
                  return (
                    <Pressable
                      key={id}
                      accessibilityRole="radio"
                      accessibilityState={{ selected, disabled: operation !== null }}
                      disabled={operation !== null}
                      onPress={() => void chooseServer(id)}
                      style={({ pressed }) => [
                        styles.segment,
                        selected && styles.selectedSegment,
                        pressed && styles.pressedSegment,
                      ]}
                    >
                      <Text style={[styles.segmentLabel, selected && styles.selectedSegmentLabel]}>{label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={styles.hint}>Fiecare server are datele lui de acces.</Text>
            </View>

            {source !== "fixtures" && <View style={styles.field}>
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
            </View>}

            {source !== "fixtures" && <View style={styles.field}>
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
            </View>}

            {error ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
            ) : null}

            {source === "fixtures" ? (
              <Button
                label="Revino la festival"
                color="lime"
                variant="filled"
                disabled={operation !== null}
                onPress={() => router.dismissTo("/")}
              />
            ) : (
              <Button
                accessibilityLabel={operation !== null || useSavedAccess ? undefined : "Intră în demo cu datele introduse."}
                label={operation === "submitting" ? "Verific accesul…" : useSavedAccess ? "Folosește accesul salvat" : "Intră în demo"}
                color="lime"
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
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xl,
    gap: theme.spacing.md,
  },
  title: {
    color: theme.colors.text,
    fontFamily: theme.fonts.title,
    fontSize: 28,
    lineHeight: 34,
    textAlign: "center",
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
    marginTop: theme.spacing.lg,
  },
  field: {
    gap: theme.spacing.xs,
  },
  label: {
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    fontWeight: "600",
  },
  segments: {
    flexDirection: "row",
    gap: theme.spacing.xs,
    padding: theme.spacing.xs,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  segment: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.sm,
  },
  selectedSegment: {
    backgroundColor: theme.colors.raised,
  },
  pressedSegment: {
    opacity: 0.75,
  },
  segmentLabel: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 15,
    textAlign: "center",
  },
  selectedSegmentLabel: {
    color: theme.colors.text,
    fontWeight: "600",
  },
  hint: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 13,
  },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: theme.colors.border,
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
