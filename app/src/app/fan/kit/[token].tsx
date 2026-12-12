import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";

import { api } from "@/api";
import { clearAccess } from "@/api/access";
import { ApiRequestError } from "@/api/http";
import type { KitEntry, KitOpenResponse } from "@/api/types";
import { getFanKey } from "@/api/fan-key";
import { Button } from "@/components/Button";
import { ClipPlayer } from "@/components/ClipPlayer";
import { Screen } from "@/components/Screen";
import { CAPTURE_MODE, rememberKit } from "@/fan/kit-session";
import { useRequireAccess } from "@/hooks/use-require-access";
import { theme } from "@/theme";

type KitState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; kit: KitOpenResponse };

const entryValues: KitEntry[] = ["qr", "buton", "link"];

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function resolveEntry(value: string | undefined): KitEntry {
  return entryValues.includes(value as KitEntry) ? (value as KitEntry) : "link";
}

function displayError(error: unknown): string {
  if (error instanceof Error) return error.message;
  return "Serverul a răspuns cu o eroare.";
}

function isAccessError(error: unknown): boolean {
  return error instanceof ApiRequestError && error.kind === "access";
}

function formatSeconds(value: number): string {
  return Number.isInteger(value) ? String(value) : String(value).replace(".", ",");
}

function BackControl({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityLabel="Înapoi"
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.backControl, pressed && styles.pressed]}
    >
      <Text style={styles.backArrow}>‹</Text>
      <Text style={styles.backLabel}>Înapoi</Text>
    </Pressable>
  );
}

export default function FanKitInvitationScreen() {
  const { token: tokenParam, entry: entryParam } = useLocalSearchParams<{
    token?: string;
    entry?: string;
  }>();
  const token = firstParam(tokenParam) ?? "";
  const entry = resolveEntry(firstParam(entryParam));
  const router = useRouter();
  const hasAccess = useRequireAccess();
  const [kitState, setKitState] = useState<KitState>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const mounted = useRef(false);
  const startedRequest = useRef<string | null>(null);
  const currentRequest = useRef<string | null>(null);
  const accessRedirected = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const redirectForAccess = useCallback(() => {
    if (accessRedirected.current) return;
    accessRedirected.current = true;
    void clearAccess()
      .catch(() => undefined)
      .then(() => router.replace({ pathname: "/acces", params: { motiv: "respins" } }));
  }, [router]);

  useEffect(() => {
    if (!hasAccess) return;

    const requestKey = `${token}\u0000${entry}\u0000${attempt}`;
    if (startedRequest.current === requestKey) return;
    startedRequest.current = requestKey;
    currentRequest.current = requestKey;
    setKitState({ kind: "loading" });

    void (async () => {
      try {
        const fanKey = await getFanKey();
        const openedKit = await api.openKit(token, entry, fanKey);
        if (!mounted.current || currentRequest.current !== requestKey) return;
        rememberKit({ token, entry, kit: openedKit });
        setKitState({ kind: "ready", kit: openedKit });
      } catch (error: unknown) {
        if (!mounted.current || currentRequest.current !== requestKey) return;
        if (isAccessError(error)) {
          redirectForAccess();
          return;
        }
        setKitState({ kind: "error", message: displayError(error) });
      }
    })();
  }, [attempt, entry, hasAccess, redirectForAccess, token]);

  const retry = useCallback(() => {
    setKitState({ kind: "loading" });
    setAttempt((value) => value + 1);
  }, []);

  if (!hasAccess) {
    return (
      <Screen contentStyle={styles.screen}>
        <Text style={styles.stateText}>Verific codul de acces…</Text>
      </Screen>
    );
  }

  return (
    <Screen contentStyle={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        style={styles.scrollView}
      >
        <BackControl onPress={() => router.back()} />
        {kitState.kind === "loading" ? (
          <View style={styles.stateBlock}>
            <Text accessibilityRole="progressbar" style={styles.stateText}>
              Deschid kitul…
            </Text>
          </View>
        ) : kitState.kind === "error" ? (
          <View style={styles.stateBlock}>
            <Text accessibilityRole="alert" style={styles.errorText}>
              {kitState.message}
            </Text>
            <Button label="Reîncearcă" color="neutral" onPress={retry} />
          </View>
        ) : (
          <InvitationContent kit={kitState.kit} />
        )}
      </ScrollView>
      {kitState.kind === "ready" ? (
        <View style={styles.bottomBar}>
          <Button
            color="pink"
            label={CAPTURE_MODE === "camera" ? "Filmează cu piesa" : "Ascultă și filmează"}
            onPress={() =>
              router.push({
                pathname: "/fan/kit/[token]/filmare",
                params: { token },
              } as never)
            }
            variant="filled"
          />
        </View>
      ) : null}
    </Screen>
  );
}

function InvitationContent({ kit }: { kit: KitOpenResponse }) {
  const instruction =
    CAPTURE_MODE === "camera"
      ? `Ține telefonul vertical. Între ${formatSeconds(kit.limits.min_seconds)} și ${formatSeconds(kit.limits.max_seconds)} s: clipul ține cât filmarea ta. Piesa se aude cât filmezi, cu versurile pe ecran; în clip o punem curat, din studio.`
      : `Ține telefonul vertical. Între ${formatSeconds(kit.limits.min_seconds)} și ${formatSeconds(kit.limits.max_seconds)} s: clipul ține cât filmarea ta. Asculți fragmentul, apoi filmezi; în clip punem piesa curat, din studio.`;

  return (
    <View style={styles.invitationContent}>
      <View style={styles.headingBlock}>
        <Text style={styles.eyebrow}>CE SĂ FILMEZI</Text>
        <Text style={styles.prompt}>{kit.fan_prompt}</Text>
        <Text style={styles.kitMeta}>
          {kit.title} · {kit.artist}
        </Text>
      </View>

      <Text style={styles.instruction}>{instruction}</Text>

      <View style={styles.demoNote}>
        <Text style={styles.demoNoteText}>
          Filmează numai un obiect, fără persoane în cadru. Filmarea rămâne pe serverul echipei; nu ajunge la AI. Ștergem filmarea și exportul de test de pe server la finalul evenimentului.
        </Text>
      </View>

      <View style={styles.previewRow}>
        <ClipPlayer
          compact
          videoUrl={kit.clip.video_url}
          posterUrl={kit.clip.poster_url}
        />
        <View style={styles.previewDetails}>
          <View style={styles.aiTag}>
            <Text style={styles.aiTagText}>{kit.ai_label}</Text>
          </View>
          <Text style={styles.previewNote}>
            Așa sună refrenul și așa apar versurile. <Text style={styles.previewBold}>Imaginea va fi filmarea ta.</Text>
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.sm,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: theme.spacing.lg,
    gap: theme.spacing.md,
  },
  backControl: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    minWidth: 84,
    paddingHorizontal: 8,
  },
  backArrow: {
    color: theme.colors.text,
    fontSize: 30,
  },
  backLabel: {
    color: theme.colors.muted,
    fontSize: 14,
    fontWeight: "600",
  },
  invitationContent: {
    gap: theme.spacing.md,
  },
  headingBlock: {
    gap: theme.spacing.xs,
  },
  eyebrow: {
    color: theme.colors.pink,
    fontFamily: theme.fonts.body,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  prompt: {
    color: theme.colors.text,
    fontFamily: theme.fonts.title,
    fontSize: 27,
    fontWeight: "800",
    lineHeight: 34,
  },
  kitMeta: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 14,
  },
  instruction: {
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: 15,
    lineHeight: 22,
  },
  demoNote: {
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.md,
    backgroundColor: theme.colors.surface,
  },
  demoNoteText: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  previewRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  previewDetails: {
    flex: 1,
    alignItems: "flex-start",
    gap: theme.spacing.sm,
  },
  aiTag: {
    alignSelf: "flex-start",
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
    borderWidth: 1,
    borderColor: theme.colors.violet,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.surface,
  },
  aiTagText: {
    color: theme.colors.violet,
    fontFamily: theme.fonts.body,
    fontSize: 11,
    fontWeight: "700",
  },
  previewNote: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  previewBold: {
    color: theme.colors.text,
    fontWeight: "800",
  },
  bottomBar: {
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.xs,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  stateBlock: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: theme.spacing.md,
    paddingHorizontal: theme.spacing.md,
  },
  stateText: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 16,
    textAlign: "center",
  },
  errorText: {
    color: theme.colors.danger,
    fontFamily: theme.fonts.body,
    fontSize: 15,
    lineHeight: 21,
    textAlign: "center",
  },
  pressed: {
    opacity: 0.75,
  },
});
