import { useState, type ReactNode } from "react";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path, Polygon, Rect } from "react-native-svg";

import type { CampaignListItem } from "@/api/types";
import { stages, stands } from "@/host/brand";
import { CampaignTag } from "@/host/campaign-card";
import { FestivalChip, FestivalChipRail, festivalInk } from "@/host/festival-controls";
import { SongCover } from "@/host/songs";
import { hostColors as colors, hostFonts as fonts } from "@/host/theme";
import { CampaignState, HostScreen, hostText } from "@/host/ui";
import { useCampaigns } from "@/host/use-campaigns";

const filters = ["All", "Stages", "Activations", "Food & Drink"] as const;
type Filter = (typeof filters)[number];
type Shape = "bars" | "rings" | "square";

function PlaceArt({ shape, stand }: { shape: Shape; stand: boolean }) {
  return (
    <View style={[styles.placeArt, stand && styles.standArt]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 160 110">
        <Path d="M22 18h116M22 55h116M22 92h116M40 11v88M80 11v88M120 11v88" stroke={stand ? "#594052" : "#404754"} strokeWidth={0.75} />
        {stand ? shape === "rings" ? (
          <>
            <Circle cx={80} cy={55} r={34} fill="#FFA996" />
            <Circle cx={80} cy={55} r={12} fill="#2C1726" />
            <Path d="M60 42l7-5m25 0 5 5m-38 27 7 4m28-3 5-6" fill="none" stroke="#794254" strokeWidth={4} strokeLinecap="round" />
          </>
        ) : (
          <>
            <Path d="M94 42l10-25h10M63 41h40l-6 44H70Z" fill="#DCEE9B" stroke="#DCEE9B" strokeWidth={3} strokeLinejoin="round" />
            <Path d="M70 56h26l-3 24H74Z" fill="#8DBB75" />
            <Circle cx={67} cy={37} r={9} fill="none" stroke="#FFA996" strokeWidth={3} />
          </>
        ) : shape === "bars" ? (
          <>
            <Polygon points="43,68 80,36 118,49 81,83" fill="#A987EF" />
            <Polygon points="43,68 81,83 81,94 43,79" fill="#5F45A6" />
            <Polygon points="81,83 118,49 118,60 81,94" fill="#815AC8" />
            <Path d="M55 62V34l23-18 25 8v33M70 49V33m13 7V23m11 14V27" fill="none" stroke="#F0B3FA" strokeWidth={3} strokeLinecap="round" />
            <Path d="M63 66l15 5 26-21" fill="none" stroke={colors.green} strokeWidth={3} />
          </>
        ) : shape === "rings" ? (
          <>
            <Circle cx={80} cy={56} r={37} fill="#32274F" stroke="#AD93FF" strokeWidth={2} />
            <Path d="M47 58c13-23 23 23 33 0s20 23 33 0M49 68c12-23 21 23 31 0s18 23 30 0M51 47c12-23 19 23 29 0s18 23 28 0" fill="none" stroke="#BDA9FF" strokeWidth={2.5} />
          </>
        ) : (
          <>
            <Rect x={53} y={28} width={54} height={54} rx={10} fill="#C79274" transform="rotate(-14 80 55)" />
            <Path d="M47 69l17-21 17 12 13-22 18 21M53 81l13-14 17 12 12-18 12 8" fill="none" stroke="#321C25" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
            <Circle cx={69} cy={40} r={4} fill="#F8DBAA" />
          </>
        )}
      </Svg>
    </View>
  );
}

function PlaceCaption({ name }: { name: string }) {
  return <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.78} style={styles.placeName}>{name.toLocaleUpperCase("ro-RO")}</Text>;
}

function PlaceCard({ name, shape, stand = false }: { name: string; shape: Shape; stand?: boolean }) {
  return (
    <View accessible accessibilityLabel={stand ? `${name}, Food & Drink` : name} style={styles.card}>
      <PlaceArt shape={shape} stand={stand} />
      {stand && <View style={styles.tag}><CampaignTag>FOOD</CampaignTag></View>}
      <PlaceCaption name={name} />
    </View>
  );
}

function ActivationCard({ campaign, attempt }: { campaign: CampaignListItem; attempt: number }) {
  const router = useRouter();
  const { kit } = campaign;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${kit.title}. Concurs. Deschide pagina piesei.`}
      onPress={() => router.push({ pathname: "/melodii/[id]", params: { id: String(campaign.id) } })}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.placeArt}>
        <SongCover cover="campaign" poster={kit.poster_url} attempt={attempt} style={StyleSheet.absoluteFill} />
      </View>
      <View style={styles.tag}><CampaignTag>CONCURS</CampaignTag></View>
      <PlaceCaption name={kit.title} />
    </Pressable>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.heading}>{title}</Text>
      <View style={styles.grid}>{children}</View>
    </View>
  );
}

export default function DiscoverScreen() {
  const [filter, setFilter] = useState<Filter>("All");
  const { result } = useCampaigns();

  return (
    <HostScreen refreshable contentStyle={styles.content}>
      <Text accessibilityRole="header" style={styles.title}>DISCOVER</Text>
      <FestivalChipRail>
        {filters.map((label) => <FestivalChip key={label} label={label} selected={filter === label} onPress={() => setFilter(label)} />)}
      </FestivalChipRail>
      {(filter === "All" || filter === "Stages") && (
        <Section title="STAGES">
          {Object.values(stages).map((stage) => <PlaceCard key={stage.name} {...stage} />)}
        </Section>
      )}
      {(filter === "All" || filter === "Activations") && (
        <Section title="ACTIVATIONS">
          {result.kind === "ready" && result.campaigns.length > 0 ? result.campaigns.map((campaign) => (
            <ActivationCard key={campaign.id} campaign={campaign} attempt={result.attempt} />
          )) : <View style={styles.state}><CampaignState /></View>}
        </Section>
      )}
      {(filter === "All" || filter === "Food & Drink") && (
        <Section title="FOOD & DRINK">
          {stands.map((stand) => <PlaceCard key={stand.name} {...stand} stand />)}
        </Section>
      )}
    </HostScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 19, paddingTop: 10, gap: 20 },
  title: { ...hostText.heading, fontSize: 33, color: colors.white },
  heading: { ...hostText.section, fontSize: 22 },
  section: { gap: 9, marginTop: 4 },
  grid: { flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", rowGap: 10 },
  state: { width: "100%" },
  card: {
    width: "48.5%", aspectRatio: 1, overflow: "hidden", backgroundColor: festivalInk.caption,
    borderRadius: 13, borderWidth: 1, borderColor: festivalInk.cardEdge,
  },
  placeArt: { flex: 1, backgroundColor: "#19182A", overflow: "hidden" },
  standArt: { backgroundColor: "#2C1726" },
  placeName: {
    color: colors.white, fontFamily: fonts.display, fontSize: 14, letterSpacing: -0.5,
    paddingHorizontal: 9, paddingVertical: 9, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: festivalInk.cardEdge,
  },
  tag: { position: "absolute", top: 8, right: 8 },
  pressed: { opacity: 0.72 },
});
