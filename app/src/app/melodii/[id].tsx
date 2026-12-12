import { useLocalSearchParams, useRouter } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

import { CampaignTag } from "@/host/campaign-card";
import { festivalInk } from "@/host/festival-controls";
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
    <HostScreen withTabBar={false} contentStyle={styles.content}>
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
            <Text style={styles.reward}>Premiu: {campaign.reward}</Text>
            <Text style={styles.description}>Filmezi un obiect care îți amintește de piesă, iar clipul iese montat pe refren.</Text>
            <HostButton label="FĂ-ȚI CLIPUL PE PIESA ASTA" onPress={() => openCampaign(campaign)} />
            <Text style={styles.credit}>Clipurile se fac cu Seed</Text>
          </View>
        </>
      ) : (
        <>
          <SongBackButton fallback="/melodii" />
          <Text accessibilityRole="alert" style={hostText.body}>Piesa nu mai are o campanie deschisă.</Text>
          <HostButton label="NEW MUSIC" onPress={() => router.dismissTo("/melodii")} />
        </>
      )}
    </HostScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 19, paddingTop: 10, gap: 15 },
  hero: { width: "100%", aspectRatio: 1.14, borderRadius: 13, borderWidth: 1, borderColor: festivalInk.cardEdge },
  heroBack: { position: "absolute", top: 12, left: 12 },
  heroTag: { position: "absolute", top: 24, right: 12 },
  identity: { gap: 5 },
  title: { ...hostText.heading, fontSize: 29 },
  artist: { ...hostText.meta, fontSize: 17 },
  contest: {
    backgroundColor: festivalInk.caption, borderWidth: 1, borderColor: festivalInk.cardEdge,
    borderRadius: 13, padding: 14, gap: 9,
  },
  reward: { ...hostText.body, color: colors.green, fontWeight: "700" },
  description: { ...hostText.body, lineHeight: 21 },
  credit: { ...hostText.meta, textAlign: "center", fontSize: 12 },
  loading: { gap: 10 },
  skeletonHero: { aspectRatio: 1.14, borderRadius: 13, backgroundColor: festivalInk.panel },
  skeletonLine: { width: "35%", height: 14, borderRadius: 7, backgroundColor: colors.raised },
  skeletonTitle: { width: "75%", height: 30, marginTop: 8 },
});
