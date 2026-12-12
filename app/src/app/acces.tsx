import { useEffect, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { api } from "@/api";
import { ApiRequestError } from "@/api/http";
import { saveAccess, type DemoAccess } from "@/api/access";
import { getSource, setSource, subscribe, type DataSource } from "@/api/source";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { theme } from "@/theme";

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) return error.message;
  return "Ceva nu a mers. Încearcă din nou.";
}

export default function AccessScreen() {
  const router = useRouter();
  const { motiv } = useLocalSearchParams<{ motiv?: string }>();
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(() =>
    motiv === "respins" ? "Acces refuzat. Verifică numele de utilizator și parola." : null,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Development only: lets the shell run on fixtures before the server is reachable.
  const [source, setSourceValue] = useState<DataSource | null>(null);

  useEffect(() => {
    const unsubscribe = subscribe(setSourceValue);
    void getSource().then(setSourceValue);
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (motiv === "respins") setError("Acces refuzat. Verifică numele de utilizator și parola.");
  }, [motiv]);

  const submit = async () => {
    if (isSubmitting) return;
    const access: DemoAccess = { user: user.trim(), password };
    if (!access.user || !access.password) {
      setError("Completează numele de utilizator și parola.");
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await api.ping(access);
      await saveAccess(access);
      router.replace("/");
    } catch (submitError: unknown) {
      setError(submitError instanceof ApiRequestError
        ? getErrorMessage(submitError)
        : "Nu am putut păstra datele pe telefon. Încearcă din nou.");
    } finally {
      setIsSubmitting(false);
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
          <Text style={styles.explanation}>
            Introdu datele primite în privat. Le păstrăm pe acest telefon.
          </Text>

          <View style={styles.form}>
            <View style={styles.field}>
              <Text style={styles.label}>Nume de utilizator</Text>
              <TextInput
                accessibilityLabel="Numele de utilizator pentru demo."
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="off"
                onChangeText={setUser}
                placeholderTextColor={theme.colors.muted}
                returnKeyType="next"
                style={styles.input}
                textContentType="none"
                value={user}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Parolă</Text>
              <TextInput
                accessibilityLabel="Parola pentru demo."
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="off"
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

            {error ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
            ) : null}

            <Button
              accessibilityLabel={isSubmitting ? undefined : "Intră în demo cu datele introduse."}
              label={isSubmitting ? "Verific accesul…" : "Intră în demo"}
              color="lime"
              variant="filled"
              disabled={isSubmitting}
              onPress={() => void submit()}
            />

            {__DEV__ && source !== null ? (
              <Button
                accessibilityLabel={source === "fixtures" ? "Folosește datele de pe server." : "Folosește datele de probă."}
                label={source === "fixtures" ? "Folosește serverul" : "Folosește datele de probă"}
                color="neutral"
                variant="toned"
                onPress={() => void setSource(source === "fixtures" ? "server" : "fixtures")}
              />
            ) : null}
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
