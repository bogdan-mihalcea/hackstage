import { useLocalSearchParams, useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { CampaignTag } from "@/host/campaign-card";
import { SongBackButton, SongCover } from "@/host/songs";
import { hostColors as colors } from "@/host/theme";
import { HostButton, HostScreen, hostText } from "@/host/ui";
import { useCampaigns } from "@/host/use-campaigns";
import { formatCampaignEndDate } from "@/lib/format";

export default function SongScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { result, openCampaign } = useCampaigns();
  const campaign = result.kind === "ready" && result.campaigns.find((item) => String(item.id) === id);

  return (
    <HostScreen withTabBar={false}>
      {result.kind === "loading" ? (
        <View style={styles.loading}>
          <View accessible accessibilityRole="progressbar" accessibilityLabel="Se încarcă piesa." style={styles.skeletonHero} />
          <View style={styles.heroBack}><SongBackButton fallback="/melodii" /></View>
          <View style={[styles.skeletonLine, styles.skeletonTitle]} />
          <View style={styles.skeletonLine} />
        </View>
      ) : campaign && result.kind === "ready" ? (
        <>
          <View>
            <SongCover cover="campaign" poster={campaign.kit.poster_url} attempt={result.attempt} style={styles.hero} />
            <View style={styles.heroBack}><SongBackButton fallback="/melodii" /></View>
            <View style={styles.heroTag}><CampaignTag>CONCURS</CampaignTag></View>
          </View>
          <View style={styles.identity}>
            <Text accessibilityRole="header" style={styles.title}>{campaign.kit.title.toLocaleUpperCase("ro-RO")}</Text>
            <Text style={styles.artist}>{campaign.kit.artist}</Text>
          </View>
          <View style={styles.contest}>
            <Text style={hostText.overline}>
              {campaign.ends_at
                ? `CONCURS · PÂNĂ PE ${formatCampaignEndDate(campaign.ends_at).toLocaleUpperCase("ro-RO")}`
                : "CONCURS"}
            </Text>
            <Text style={styles.description}>
              Premiu: {campaign.reward}. Filmezi un obiect care îți amintește de piesă, iar clipul iese montat pe refren.
            </Text>
            <HostButton label="FĂ-ȚI CLIPUL PE PIESA ASTA" onPress={() => openCampaign(campaign)} />
            <Text style={styles.credit}>Clipurile se fac cu Seed</Text>
          </View>
        </>
      ) : (
        <>
          <SongBackButton fallback="/melodii" />
          <Text accessibilityRole="alert" style={hostText.body}>Piesa nu mai are o campanie deschisă.</Text>
          <HostButton label="Melodii noi" onPress={() => router.dismissTo("/melodii")} />
        </>
      )}
    </HostScreen>
  );
}

const styles = StyleSheet.create({
  hero: { width: "100%", height: 330, borderRadius: 18 },
  heroBack: { position: "absolute", top: 12, left: 12 },
  heroTag: { position: "absolute", top: 24, right: 12 },
  identity: { gap: 5 },
  title: { ...hostText.heading, fontSize: 28 },
  artist: { ...hostText.meta, fontSize: 17 },
  contest: { borderWidth: 1, borderColor: colors.green, borderRadius: 18, padding: 16, gap: 12 },
  description: { ...hostText.body, lineHeight: 21 },
  credit: { ...hostText.meta, textAlign: "center", fontSize: 12 },
  loading: { gap: 10 },
  skeletonHero: { height: 330, borderRadius: 18, backgroundColor: colors.panel },
  skeletonLine: { width: "35%", height: 14, borderRadius: 7, backgroundColor: colors.raised },
  skeletonTitle: { width: "75%", height: 30, marginTop: 8 },
});
