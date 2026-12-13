import { useCallback, useEffect, useRef, useState, type Ref } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { useFocusEffect, useLocalSearchParams, useNavigation, useRouter } from "expo-router";

import { api } from "@/api";
import { clearAccess } from "@/api/access";
import { ApiRequestError } from "@/api/http";
import { getApiOrigin } from "@/api/server";
import { getCurrentSource, type DataSource } from "@/api/source";
import type { KitEntry, KitOpenResponse } from "@/api/types";
import { getFanKey } from "@/api/fan-key";
import { ClipPlayer } from "@/components/ClipPlayer";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/Screen";
import { SongPreview, type SongPreviewHandle } from "@/components/SongPreview";
import { StateView } from "@/components/StateView";
import { PLACEHOLDER_ORIGIN } from "@/config";
import { FilmingAction, filmingColors, filmingStyles } from "@/fan/filming-ui";
import { CAPTURE_MODE, rememberKit, resolveFilmingPath } from "@/fan/kit-session";
import { useRequireAccess } from "@/hooks/use-require-access";
import { fanFilmingHint, fanFilmingPrompt } from "@/lib/fan-copy";
import { formatCampaignEndDate, formatCampaignEndDateForVoice, formatCampaignTimeLeft } from "@/lib/format";
import { theme } from "@/theme";

type KitState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; kit: KitOpenResponse; previewContext: PreviewContext };

type PreviewContext = { token: string; origin: string; source: DataSource };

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
    if (status === 404) return "Invitația nu mai e disponibilă.";
    if (status !== undefined && status >= 400 && status < 500 && status !== 408) {
      return error.message;
    }
  }
  return "Nu am putut deschide invitația. Încearcă din nou.";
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
  const songPreview = useRef<SongPreviewHandle>(null);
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
        const previewContext = { token, origin: getApiOrigin(), source: getCurrentSource() };
        const openedKit = await api.openKit(token, entry, fanKey);
        if (!mounted.current || currentRequest.current !== requestKey) return;
        rememberKit({ token, entry, kit: openedKit });
        setKitState({ kind: "ready", kit: openedKit, previewContext });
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
    songPreview.current?.pause();
    try {
      // After a restart, recover the previous upload before starting another recording.
      const pathname = await resolveFilmingPath(token);
      if (!mounted.current || !navigation.isFocused()) return;
      songPreview.current?.pause();
      router.push({ pathname, params: { token } });
    } catch {
      if (mounted.current && navigation.isFocused()) Alert.alert("Nu pot deschide filmarea", "Încearcă din nou.");
    } finally {
      opening.current = false;
    }
  };

  if (!hasAccess) {
    return (
      <Screen contentStyle={filmingStyles.screen} headerInset>
        <StateView kind="loading" label="Verific accesul…" loadingColor={filmingColors.accent} />
      </Screen>
    );
  }

  return (
    <Screen contentStyle={filmingStyles.screen}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        style={styles.scrollView}
      >
        {kitState.kind === "loading" ? (
          <StateView kind="loading" label="Deschid invitația…" loadingColor={filmingColors.accent} />
        ) : kitState.kind === "error" ? (
          <StateView
            kind="error"
            message={kitState.message}
            onRetry={retry}
            retryAccessibilityLabel="Deschide din nou invitația."
          />
        ) : (
          <InvitationContent
            kit={kitState.kit}
            songPreview={songPreview}
            previewContext={kitState.previewContext.token === token ? kitState.previewContext : null}
          />
        )}
      </ScrollView>
      {kitState.kind === "ready" ? (
        <View style={filmingStyles.footer}>
          <FilmingAction
            accessibilityLabel={CAPTURE_MODE === "camera"
              ? "Deschide camera ca să filmezi pe piesă."
              : "Continuă la alegerea unei filmări."}
            detail={`${formatSeconds(kitState.kit.limits.min_seconds)}–${formatSeconds(kitState.kit.limits.max_seconds)} s`}
            icon={CAPTURE_MODE === "camera" ? "video" : "photo.on.rectangle"}
            label={CAPTURE_MODE === "camera" ? "Filmează cu piesa" : "Alege o filmare"}
            onPress={() => void startFilming()}
          />
        </View>
      ) : null}
    </Screen>
  );
}

function InvitationContent({ kit, songPreview, previewContext }: {
  kit: KitOpenResponse;
  songPreview: Ref<SongPreviewHandle>;
  previewContext: PreviewContext | null;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const { campaign } = kit;
  const isSample = getCurrentSource() === "fixtures";
  const showFixtureArtwork = isSample
    && [kit.clip.video_url, kit.clip.poster_url].every((url) => !url || url.startsWith(`${PLACEHOLDER_ORIGIN}/`));
  const samplePreview = showFixtureArtwork && previewContext?.source === "fixtures" ? previewContext : null;
  const minSeconds = formatSeconds(kit.limits.min_seconds);
  const maxSeconds = formatSeconds(kit.limits.max_seconds);
  const durationInstruction = CAPTURE_MODE === "camera"
    ? `Ține telefonul vertical și filmează ${minSeconds}–${maxSeconds} s.`
    : `Alege o filmare verticală de ${minSeconds}–${maxSeconds} s.`;
  const audioInstruction = CAPTURE_MODE === "camera"
    ? "Piesa pornește odată cu filmarea, cu versurile pe ecran."
    : "După ce alegi filmarea, o poți vedea pe muzică.";
  const prompt = fanFilmingPrompt(kit);
  const songHeading = (
    <View style={styles.songHeading}>
      <Text accessibilityRole="header" style={[filmingStyles.title, styles.songTitle]}>{kit.title}</Text>
      <Text style={styles.artist}>{kit.artist}</Text>
      {samplePreview && (
        <SongPreview
          ref={songPreview}
          {...samplePreview}
          audioUrl={kit.audio_url}
          duration={kit.duration}
        />
      )}
    </View>
  );

  return (
    <View style={styles.invitationContent}>
      {showFixtureArtwork ? (
        <View style={styles.poster}>
          <Image
            accessible={false}
            accessibilityElementsHidden
            contentFit="cover"
            contentPosition="top"
            source={require("../../../../assets/festival/clip-festival.webp")}
            style={StyleSheet.absoluteFill}
          />
          <View pointerEvents="none" style={styles.posterShade} />
          <Text style={[filmingStyles.disclosure, styles.posterLabel]}>Imagine de probă generată cu AI</Text>
          {songHeading}
        </View>
      ) : songHeading}

      <View style={styles.brief}>
        <Text accessibilityRole="header" style={styles.prompt}>{prompt}</Text>
        <Text style={filmingStyles.body}>{fanFilmingHint(prompt)}</Text>
      </View>

      {campaign ? (
        <View style={styles.campaignDetails}>
          <View style={styles.campaignHeader}>
            <Icon name="ticket" size={20} color={filmingColors.text} />
            <Text accessibilityLabel={`Premiu: ${campaign.reward}`} style={styles.prize}>{campaign.reward}</Text>
            {campaign.ends_at ? <CampaignDeadline endsAt={campaign.ends_at} /> : null}
          </View>
          <Text style={filmingStyles.body}>{campaign.partner_name} · {campaign.title} · {campaign.rules}</Text>
          {!campaign.entry_open ? <Text style={styles.campaignClosed}>Înscrierile s-au închis.</Text> : null}
        </View>
      ) : null}

      {!showFixtureArtwork ? (
        <View style={styles.previewBlock}>
          <Text style={filmingStyles.disclosure}>{kit.ai_label}</Text>
          <ClipPlayer
            accentColor={filmingColors.text}
            aiLabel={kit.ai_label}
            videoUrl={kit.clip.video_url}
            posterUrl={kit.clip.poster_url}
            maxFrameHeight={null}
          />
          <Text style={filmingStyles.body}>În clip, Seed adaugă versurile și piesa din studio peste filmarea ta.</Text>
        </View>
      ) : null}

      <View style={styles.instructionList}>
        <InstructionRow icon="timer">{durationInstruction}</InstructionRow>
        <InstructionRow icon="waveform">{audioInstruction}</InstructionRow>
      </View>

      <View style={styles.demoNote}>
        <Text style={styles.demoNoteTitle}>Ce se întâmplă cu filmarea</Text>
        <Text style={styles.demoNoteText}>{isSample
          ? "Filmarea rămâne pe telefon. La final vezi un clip de probă."
          : "Filmarea ajunge pe serverul echipei pentru montaj. Nu o trimitem la AI."}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: moreOpen }}
          onPress={() => setMoreOpen((value) => !value)}
          style={({ pressed }) => [styles.disclosure, pressed && styles.pressed]}
        >
          <Text style={styles.disclosureText}>{moreOpen ? "Ascunde detaliile" : "Mai multe detalii"}</Text>
          <Icon name={moreOpen ? "chevron.up" : "chevron.down"} size={18} color={filmingColors.text} />
        </Pressable>
        {moreOpen ? (
          <View style={styles.expandedNote}>
            {!isSample ? (
              <Text style={styles.demoNoteText}>La finalul evenimentului, ștergem filmarea și clipul de test de pe server.</Text>
            ) : null}
            <Text style={styles.demoNoteText}>Ca să salvezi clipul, Seed cere doar permisiunea de a-l adăuga în Poze.</Text>
            <Text style={styles.demoNoteText}>{isSample
              ? "Poți testa acordul pentru afișare pe ecranul demo. Căsuța e debifată la început."
              : "Acordul pentru afișarea clipului pe ecranul demo e opțional. Căsuța e debifată la început."}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function CampaignDeadline({ endsAt }: { endsAt: string }) {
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
    <Text accessibilityLabel={timeLeft ? `${timeLeft}. ${spokenDeadline}` : spokenDeadline} style={styles.deadline}>
      {timeLeft ?? `Până pe ${formatCampaignEndDate(endsAt)}`}
    </Text>
  );
}

function InstructionRow({ icon, children }: { icon: "timer" | "waveform"; children: string }) {
  return (
    <View style={styles.instructionRow}>
      <Icon name={icon} size={20} color={filmingColors.muted} />
      <Text style={styles.instruction}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: theme.spacing.md,
    paddingTop: 12,
    paddingBottom: theme.spacing.lg,
  },
  invitationContent: {
    gap: 20,
  },
  poster: {
    minHeight: 306,
    justifyContent: "space-between",
    gap: 34,
    padding: theme.spacing.md,
    borderRadius: 22,
    borderCurve: "continuous",
    overflow: "hidden",
    backgroundColor: filmingColors.background,
  },
  posterShade: {
    ...StyleSheet.absoluteFill,
    experimental_backgroundImage: `linear-gradient(to bottom, transparent 22%, rgba(12, 12, 13, 0.35) 49%, ${filmingColors.background} 100%)`,
  },
  posterLabel: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 5,
    backgroundColor: filmingColors.scrim,
    overflow: "hidden",
  },
  songHeading: {
    gap: 3,
  },
  songTitle: {
    fontSize: 41,
    letterSpacing: -1.6,
    textTransform: "uppercase",
  },
  artist: {
    color: filmingColors.text,
    fontSize: 17,
    fontWeight: "600",
  },
  brief: {
    gap: 6,
  },
  prompt: {
    color: filmingColors.text,
    fontSize: 25,
    fontWeight: "800",
    letterSpacing: -0.5,
  },
  campaignDetails: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: filmingColors.border,
    paddingTop: 12,
    gap: 8,
  },
  campaignHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: 8,
  },
  prize: {
    flexGrow: 1,
    flexShrink: 1,
    color: filmingColors.text,
    fontSize: 16,
    fontWeight: "700",
  },
  deadline: {
    alignSelf: "center",
    flexShrink: 1,
    color: filmingColors.muted,
    fontSize: 13,
    fontVariant: ["tabular-nums"],
  },
  campaignClosed: {
    color: filmingColors.text,
    fontSize: 14,
    fontWeight: "600",
  },
  previewBlock: {
    gap: theme.spacing.sm,
  },
  instructionList: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: filmingColors.border,
    paddingTop: theme.spacing.md,
    gap: theme.spacing.md,
  },
  instructionRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: theme.spacing.md,
  },
  instruction: {
    ...filmingStyles.body,
    flex: 1,
  },
  demoNote: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: filmingColors.border,
    paddingTop: theme.spacing.md,
    gap: theme.spacing.xs,
  },
  demoNoteText: {
    ...filmingStyles.body,
  },
  demoNoteTitle: {
    color: filmingColors.text,
    fontSize: 16,
    fontWeight: "700",
  },
  disclosure: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  disclosureText: {
    color: filmingColors.text,
    fontSize: 14,
    fontWeight: "600",
  },
  expandedNote: {
    gap: theme.spacing.sm,
  },
  pressed: {
    opacity: 0.75,
  },
});
