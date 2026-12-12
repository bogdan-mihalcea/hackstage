import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from "expo-router";

import { api } from "@/api";
import { clearAccess } from "@/api/access";
import { ApiRequestError } from "@/api/http";
import type { KitEntry, KitOpenResponse } from "@/api/types";
import { getFanKey } from "@/api/fan-key";
import { Button } from "@/components/Button";
import { ClipPlayer } from "@/components/ClipPlayer";
import { FloatingActionBar } from "@/components/FloatingActionBar";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/Screen";
import { StateView } from "@/components/StateView";
import { CAPTURE_MODE, FILMING_PATH, rememberKit } from "@/fan/kit-session";
import { readPendingClip } from "@/fan/pending-clip";
import { useRequireAccess } from "@/hooks/use-require-access";
import { formatCampaignEndDate, formatCampaignEndDateForVoice, formatCampaignTimeLeft } from "@/lib/format";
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
  if (error instanceof ApiRequestError) {
    const { status } = error;
    if (status === 404) return "Kitul nu există sau nu mai e valabil.";
    if (status !== undefined && status >= 400 && status < 500 && status !== 408) {
      return error.message;
    }
  }
  return "Nu pot deschide kitul acum. Încearcă din nou.";
}

function isAccessError(error: unknown): boolean {
  return error instanceof ApiRequestError && error.kind === "access";
}

function formatSeconds(value: number): string {
  return Number.isInteger(value) ? String(value) : String(value).replace(".", ",");
}

export default function FanKitInvitationScreen() {
  const { token: tokenParam, entry: entryParam } = useLocalSearchParams<{
    token?: string;
    entry?: string;
  }>();
  const token = firstParam(tokenParam) ?? "";
  const entry = resolveEntry(firstParam(entryParam));
  const router = useRouter();
  const navigation = useNavigation();
  const opening = useRef(false);
  const hasAccess = useRequireAccess();
  const [kitState, setKitState] = useState<KitState>({ kind: "loading" });
  const [actionBarHeight, setActionBarHeight] = useState(0);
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

  const startFilming = async () => {
    if (opening.current) return;
    opening.current = true;
    try {
      // After a restart, recover the previous upload before starting another recording.
      const pending = CAPTURE_MODE === "camera" && await readPendingClip(token);
      if (!mounted.current || !navigation.isFocused()) return;
      router.push({
        pathname: pending ? "/fan/kit/[token]/filmare" : FILMING_PATH,
        params: { token },
      });
    } catch {
      if (mounted.current && navigation.isFocused()) Alert.alert("Nu pot deschide filmarea", "Încearcă din nou.");
    } finally {
      opening.current = false;
    }
  };

  if (!hasAccess) {
    return (
      <Screen contentStyle={styles.loadingScreen} headerInset>
        <StateView kind="loading" label="Verific accesul…" />
      </Screen>
    );
  }

  return (
    <Screen contentStyle={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          kitState.kind === "ready" && { paddingBottom: actionBarHeight + theme.spacing.lg },
        ]}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        style={styles.scrollView}
      >
        {kitState.kind === "loading" ? (
          <StateView kind="loading" label="Deschid invitația…" />
        ) : kitState.kind === "error" ? (
          <StateView
            kind="error"
            message={kitState.message}
            onRetry={retry}
            retryAccessibilityLabel="Încearcă din nou deschiderea invitației."
          />
        ) : (
          <InvitationContent kit={kitState.kit} />
        )}
      </ScrollView>
      {kitState.kind === "ready" ? (
        <FloatingActionBar onHeightChange={setActionBarHeight}>
          <Button
            accessibilityLabel={CAPTURE_MODE === "camera"
              ? "Deschide camera și filmează în timp ce asculți piesa."
              : "Ascultă fragmentul și alege o filmare din Poze."}
            color="pink"
            label={CAPTURE_MODE === "camera" ? "Filmează cu piesa" : "Alege o filmare"}
            onPress={() => void startFilming()}
            variant="filled"
          />
        </FloatingActionBar>
      ) : null}
    </Screen>
  );
}

function InvitationContent({ kit }: { kit: KitOpenResponse }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const { campaign } = kit;
  const minSeconds = formatSeconds(kit.limits.min_seconds);
  const maxSeconds = formatSeconds(kit.limits.max_seconds);
  const durationInstruction = CAPTURE_MODE === "camera"
    ? `Ține telefonul vertical. Filmează între ${minSeconds} și ${maxSeconds} s. Clipul ține cât filmarea ta.`
    : `Alege o filmare verticală de ${minSeconds}–${maxSeconds} s. Clipul ține cât filmarea, cel mult ${maxSeconds} s.`;
  const audioInstruction = CAPTURE_MODE === "camera"
    ? "Cât filmezi, auzi piesa și vezi versurile. În clip se aude înregistrarea din studio."
    : "Ascultă fragmentul, apoi alege filmarea. În clip se aude înregistrarea din studio.";

  return (
    <View style={styles.invitationContent}>
      <View style={styles.headingBlock}>
        <Text style={styles.kitMeta}>
          {kit.title} · {kit.artist}
        </Text>
        <Text style={styles.prompt}>{kit.fan_prompt}</Text>
        <View style={styles.chips}>
          {campaign ? <FactChip prize>Premiu: {campaign.reward}</FactChip> : null}
          {campaign?.ends_at ? <DeadlineChip endsAt={campaign.ends_at} /> : null}
          <FactChip>Filmare de {minSeconds}–{maxSeconds} s</FactChip>
          <FactChip>Doar un obiect. Fără oameni în cadru.</FactChip>
        </View>
        {campaign ? (
          <View style={styles.campaignDetails}>
            <Text style={styles.campaignText}>
              {campaign.partner_name} · {campaign.title} · {campaign.rules}
            </Text>
            {!campaign.entry_open ? (
              <Text style={styles.campaignClosed}>Înscrierile s-au închis.</Text>
            ) : null}
          </View>
        ) : null}
      </View>

      <View style={styles.previewBlock}>
        <ClipPlayer
          videoUrl={kit.clip.video_url}
          posterUrl={kit.clip.poster_url}
          maxFrameHeight={null}
        />
        <View style={styles.aiTag}>
          <Text style={styles.aiTagText}>{kit.ai_label}</Text>
        </View>
        <Text style={styles.previewNote}>
          Ascultă fragmentul.{"\n"}În clipul tău, versurile apar peste filmarea ta.
        </Text>
      </View>

      <View style={styles.instructionList}>
        <InstructionRow icon="timer">{durationInstruction}</InstructionRow>
        <InstructionRow icon="waveform">{audioInstruction}</InstructionRow>
      </View>

      <View style={styles.demoNote}>
        <Text style={styles.demoNoteTitle}>Ce se întâmplă cu filmarea</Text>
        <Text style={styles.demoNoteText}>Filmarea rămâne pe serverul echipei. Nu o trimitem la AI.</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: moreOpen }}
          onPress={() => setMoreOpen((value) => !value)}
          style={({ pressed }) => [styles.disclosure, pressed && styles.pressed]}
        >
          <Text style={styles.disclosureText}>{moreOpen ? "Mai puține" : "Mai multe"}</Text>
          <Icon name={moreOpen ? "chevron.up" : "chevron.down"} size={18} color={theme.colors.pink} />
        </Pressable>
        {moreOpen ? (
          <View style={styles.expandedNote}>
            <Text style={styles.demoNoteText}>La finalul evenimentului, ștergem de pe server filmarea și clipul de test.</Text>
            <Text style={styles.demoNoteText}>Pentru salvare, Seed cere doar permisiunea de a adăuga clipul în Poze.</Text>
            <Text style={styles.demoNoteText}>Acordul privește doar afișarea clipului pe ecranul demo. E opțional, iar căsuța e debifată la început.</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function DeadlineChip({ endsAt }: { endsAt: string }) {
  const [now, setNow] = useState(Date.now);
  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
      const interval = setInterval(() => setNow(Date.now()), 60_000);
      return () => clearInterval(interval);
    }, []),
  );
  const timeLeft = formatCampaignTimeLeft(endsAt, now);
  const spokenDeadline = `Până pe ${formatCampaignEndDateForVoice(endsAt)}`;
  return (
    <FactChip accessibilityLabel={timeLeft ? `${timeLeft}. ${spokenDeadline}` : spokenDeadline}>
      {timeLeft ?? `Până pe ${formatCampaignEndDate(endsAt)}`}
    </FactChip>
  );
}

function FactChip({ children, prize = false, accessibilityLabel }: {
  children: ReactNode;
  prize?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <View style={[styles.chip, prize && styles.prizeChip]}>
      <Text accessibilityLabel={accessibilityLabel} style={[styles.chipText, prize && styles.prizeText]}>{children}</Text>
    </View>
  );
}

function InstructionRow({ icon, children }: { icon: "timer" | "waveform"; children: string }) {
  return (
    <View style={styles.instructionRow}>
      <Icon name={icon} size={20} color={theme.colors.pink} />
      <Text style={styles.instruction}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingScreen: {
    paddingBottom: 0,
  },
  screen: {
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.sm,
    paddingBottom: theme.spacing.lg,
    gap: theme.spacing.lg,
  },
  invitationContent: {
    gap: theme.spacing.lg,
  },
  headingBlock: {
    gap: theme.spacing.md,
  },
  prompt: {
    color: theme.colors.text,
    fontFamily: theme.fonts.title,
    fontSize: 28,
    lineHeight: 34,
  },
  kitMeta: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 14,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: theme.spacing.sm,
  },
  chip: {
    maxWidth: "100%",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radii.pill,
    backgroundColor: theme.colors.surface,
  },
  prizeChip: {
    backgroundColor: theme.colors.pink,
    borderColor: theme.colors.pink,
  },
  chipText: {
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: 13,
    fontWeight: "700",
  },
  prizeText: {
    color: theme.colors.background,
  },
  campaignDetails: {
    gap: theme.spacing.xs,
  },
  campaignText: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  campaignClosed: {
    color: theme.colors.pink,
    fontFamily: theme.fonts.body,
    fontSize: 13,
    fontWeight: "700",
  },
  previewBlock: {
    alignItems: "center",
    gap: theme.spacing.sm,
  },
  instructionList: {
    gap: theme.spacing.md,
  },
  instructionRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: theme.spacing.md,
  },
  instruction: {
    flex: 1,
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: 15,
    lineHeight: 22,
  },
  demoNote: {
    gap: theme.spacing.sm,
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
  demoNoteTitle: {
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    fontWeight: "800",
  },
  aiTag: {
    alignSelf: "center",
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
    textAlign: "center",
  },
  disclosure: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: theme.spacing.sm,
  },
  disclosureText: {
    color: theme.colors.pink,
    fontFamily: theme.fonts.body,
    fontSize: 14,
    fontWeight: "700",
  },
  expandedNote: {
    gap: theme.spacing.sm,
  },
  pressed: {
    opacity: 0.75,
  },
});
