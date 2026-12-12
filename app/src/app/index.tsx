import { useCallback, useEffect, useState } from "react";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import { Image, type ImageSource } from "expo-image";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { api } from "@/api";
import { clearAccess, getAccess } from "@/api/access";
import { ApiRequestError, mediaHeaders } from "@/api/http";
import { getServer, subscribe as subscribeServer } from "@/api/server";
import { subscribe as subscribeSource } from "@/api/source";
import type { CampaignListItem } from "@/api/types";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { StateView } from "@/components/StateView";
import { formatCampaignEndDate } from "@/lib/format";
import { theme } from "@/theme";

type CampaignResult =
  | { kind: "ready"; attempt: number; campaigns: CampaignListItem[] }
  | { kind: "error"; attempt: number; message: string };

function CampaignPoster({ url }: { url: string | null }) {
  const [source, setSource] = useState<ImageSource | null>(null);

  useEffect(() => {
    if (!url) return;
    let active = true;

    void mediaHeaders(url)
      .then((headers) => {
        if (active) setSource({ uri: url, headers });
      })
      .catch(() => undefined);

    return () => { active = false; };
  }, [url]);

  return (
    <View style={styles.poster}>
      {source ? (
        <Image
          accessible={false}
          contentFit="cover"
          onError={() => setSource(null)}
          source={source}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
    </View>
  );
}

function CampaignCard({ campaign, attempt }: { campaign: CampaignListItem; attempt: number }) {
  const router = useRouter();
  const { kit } = campaign;

  return (
    <View style={styles.card}>
      <View style={styles.cardDetails}>
        <CampaignPoster key={`${attempt}:${kit.poster_url}`} url={kit.poster_url} />
        <View style={styles.cardCopy}>
          <Text style={styles.meta}>{kit.artist} · {kit.title}</Text>
          <Text accessibilityRole="header" style={styles.cardTitle}>{campaign.title}</Text>
          <Text style={styles.reward}>Premiu: {campaign.reward}</Text>
          {campaign.ends_at ? (
            <Text style={styles.meta}>Până pe {formatCampaignEndDate(campaign.ends_at)}</Text>
          ) : null}
        </View>
      </View>
      {campaign.entry_open ? (
        <Button
          accessibilityLabel={`Fă-ți clipul pentru campania ${campaign.title}.`}
          color="pink"
          label="Fă-ți clipul"
          onPress={() => router.push({
            pathname: "/fan/kit/[token]",
            params: { token: kit.token, entry: "buton" },
          })}
          variant="filled"
        />
      ) : (
        <Text style={styles.meta}>Înscrierile s-au încheiat.</Text>
      )}
    </View>
  );
}

export default function PartnerHomeScreen() {
  const router = useRouter();
  const [hasAccess, setHasAccess] = useState(false);
  const [result, setResult] = useState<CampaignResult | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    function reload() {
      setResult(null);
      setAttempt((value) => value + 1);
    }

    const unsubscribeServer = subscribeServer(reload);
    const unsubscribeSource = subscribeSource(reload);
    return () => {
      unsubscribeServer();
      unsubscribeSource();
    };
  }, []);

  useFocusEffect(useCallback(() => {
    let active = true;
    const server = getServer();
    const isCurrent = () => active && server === getServer();

    async function loadCampaigns() {
      try {
        const access = await getAccess();
        if (!isCurrent()) return;
        if (access === null) {
          setHasAccess(false);
          setResult(null);
          router.replace("/acces");
          return;
        }

        setHasAccess(true);
        const { campaigns } = await api.campaigns();
        if (isCurrent()) setResult({ kind: "ready", attempt, campaigns });
      } catch (error: unknown) {
        if (!isCurrent()) return;
        if (error instanceof ApiRequestError && error.kind === "access") {
          setHasAccess(false);
          setResult(null);
          await clearAccess().catch(() => undefined);
          if (isCurrent()) router.replace({ pathname: "/acces", params: { motiv: "respins" } });
          return;
        }
        const message = error instanceof ApiRequestError ? error.message : "Ceva nu a mers. Încearcă din nou.";
        setResult({ kind: "error", attempt, message });
      }
    }

    void loadCampaigns();
    return () => { active = false; };
  }, [attempt, router]));

  const refresh = () => setAttempt((value) => value + 1);
  const partnerName = result?.kind === "ready" ? result.campaigns[0]?.partner_name : undefined;

  if (!hasAccess) {
    return (
      <Screen headerInset>
        <StateView kind="loading" label="Verific accesul…" />
      </Screen>
    );
  }

  return (
    <Screen contentStyle={styles.screen} edges={["right", "left"]}>
      <Stack.Title>{partnerName ?? "Festival"}</Stack.Title>
      <Stack.Toolbar placement="right">
        <Stack.Toolbar.Button
          accessibilityLabel="Setări demo"
          icon="gearshape"
          onPress={() => router.push("/setari")}
        />
      </Stack.Toolbar>
      <ScrollView
        contentContainerStyle={styles.content}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={(
          <RefreshControl
            onRefresh={refresh}
            refreshing={result !== null && result.attempt !== attempt}
            tintColor={theme.colors.violet}
          />
        )}
      >
        <Text style={styles.simulation}>Simulare · aplicația unui partener</Text>
        <Text accessibilityRole="header" style={styles.title}>Campanii cu premii</Text>

        {result === null ? (
          <StateView kind="loading" label="Încarc campaniile…" />
        ) : result.kind === "error" ? (
          <StateView
            kind="error"
            message={result.message}
            onRetry={() => {
              setResult(null);
              refresh();
            }}
          />
        ) : result.campaigns.length === 0 ? (
          <View style={styles.empty}>
            <StateView kind="empty" message="Nicio campanie deschisă acum." />
            <Text style={styles.footer}>Dacă ai un cod QR, scanează-l.</Text>
          </View>
        ) : (
          result.campaigns.map((campaign) => (
            <CampaignCard key={campaign.id} campaign={campaign} attempt={result.attempt} />
          ))
        )}

        <Button
          color="pink"
          label="Scanează un cod QR"
          onPress={() => router.push("/fan")}
          variant="toned"
        />
        <Text style={styles.footer}>Clipurile se fac cu Seed, în aplicația partenerului.</Text>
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
    gap: theme.spacing.md,
    padding: theme.spacing.md,
  },
  simulation: {
    alignSelf: "flex-start",
    borderColor: theme.colors.border,
    borderRadius: theme.radii.pill,
    borderWidth: 1,
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 13,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  title: {
    color: theme.colors.text,
    fontFamily: theme.fonts.title,
    fontSize: 30,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderCurve: "continuous",
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    gap: theme.spacing.md,
    padding: theme.spacing.md,
  },
  cardDetails: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: theme.spacing.md,
  },
  poster: {
    aspectRatio: 9 / 16,
    backgroundColor: theme.colors.raised,
    borderCurve: "continuous",
    borderRadius: theme.radii.sm,
    overflow: "hidden",
    width: 72,
  },
  cardCopy: {
    flex: 1,
    gap: theme.spacing.xs,
  },
  cardTitle: {
    color: theme.colors.text,
    fontFamily: theme.fonts.titleSemi,
    fontSize: 22,
  },
  reward: {
    color: theme.colors.text,
    fontFamily: theme.fonts.body,
    fontSize: 15,
  },
  meta: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 14,
  },
  empty: {
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.md,
  },
  footer: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 13,
    textAlign: "center",
  },
});
