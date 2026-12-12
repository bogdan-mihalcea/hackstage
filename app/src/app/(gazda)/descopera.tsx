import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { stages, stands } from "@/host/brand";
import { CampaignCard } from "@/host/campaign-card";
import { hostColors as colors, hostFonts as fonts } from "@/host/theme";
import { CampaignState, Chip, HostScreen, hostText } from "@/host/ui";
import { useCampaigns } from "@/host/use-campaigns";

const filters = ["Toate", "Scene", "Activări", "Mâncare și băutură"] as const;
type Filter = (typeof filters)[number];
type Place = { name: string; shape: "bars" | "rings" | "square" };

function PlaceCard({ name, shape, stand = false }: Place & { stand?: boolean }) {
  return (
    <View accessible accessibilityLabel={name} style={styles.place}>
      <View style={styles.placeArt}>
        <View style={[styles.shape, styles[shape], stand && styles.stand]}>
          {shape === "rings" && <View style={[styles.smallRing, stand && styles.stand]} />}
          {shape === "bars" && <View style={styles.barInset} />}
        </View>
      </View>
      <Text style={styles.placeName}>{name.toLocaleUpperCase("ro-RO")}</Text>
    </View>
  );
}

export default function DiscoverScreen() {
  const [filter, setFilter] = useState<Filter>("Toate");
  const { result } = useCampaigns();

  return (
    <HostScreen refreshable>
      <Text accessibilityRole="header" style={hostText.heading}>DESCOPERĂ</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {filters.map((label) => (
          <Chip key={label} label={label} selected={filter === label} onPress={() => setFilter(label)} />
        ))}
      </ScrollView>
      {(filter === "Toate" || filter === "Activări") && (
        <View style={styles.section}>
          <Text accessibilityRole="header" style={hostText.section}>ACTIVĂRI</Text>
          <CampaignState />
          {result.kind === "ready" && result.campaigns.map((campaign) => (
            <CampaignCard key={campaign.id} campaign={campaign} attempt={result.attempt} />
          ))}
        </View>
      )}
      {(filter === "Toate" || filter === "Scene") && (
        <View style={styles.section}>
          <Text accessibilityRole="header" style={hostText.section}>SCENE</Text>
          <View style={styles.grid}>
            {Object.values(stages).map((stage) => <PlaceCard key={stage.name} {...stage} />)}
          </View>
        </View>
      )}
      {(filter === "Toate" || filter === "Mâncare și băutură") && (
        <View style={styles.section}>
          <Text accessibilityRole="header" style={hostText.section}>MÂNCARE ȘI BĂUTURĂ</Text>
          <View style={styles.grid}>
            {stands.map((stand) => <PlaceCard key={stand.name} {...stand} stand />)}
          </View>
        </View>
      )}
    </HostScreen>
  );
}

const styles = StyleSheet.create({
  chips: { gap: 6 },
  section: { gap: 10 },
  grid: { flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", rowGap: 10 },
  place: {
    width: "48.5%",
    aspectRatio: 1,
    backgroundColor: colors.panel,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    padding: 8,
    gap: 4,
  },
  placeArt: { flex: 1, alignItems: "center", justifyContent: "center" },
  placeName: {
    color: colors.white,
    fontFamily: fonts.display,
    fontSize: 15,
    textAlign: "center",
    backgroundColor: colors.raised,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 4,
    overflow: "hidden",
  },
  shape: { width: 59, height: 59, borderColor: colors.green, justifyContent: "center", alignItems: "center" },
  bars: { width: 68, height: 44, borderTopWidth: 7, borderBottomWidth: 7, transform: [{ skewY: "-12deg" }] },
  barInset: { width: "100%", height: 7, backgroundColor: colors.white },
  rings: { borderWidth: 6, borderRadius: 30 },
  smallRing: { width: 23, height: 23, borderWidth: 5, borderColor: colors.green, borderRadius: 12 },
  square: { width: 46, height: 46, borderWidth: 7, transform: [{ rotate: "45deg" }] },
  stand: { borderColor: colors.magenta },
});
