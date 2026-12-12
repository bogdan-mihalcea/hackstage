import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import type { CampaignListItem } from "@/api/types";
import { Icon } from "@/components/Icon";
import { artists, festival, stages, type FestivalDay, type Stage } from "@/host/brand";
import { CampaignPoster, CampaignTag } from "@/host/campaign-card";
import { hostColors as colors, hostFonts as fonts } from "@/host/theme";
import { CampaignState, Chip, HostScreen, hostText } from "@/host/ui";
import { useCampaigns } from "@/host/use-campaigns";

const segments = ["Line-up", "Găsește", "Line-up-ul meu"];
const stageIds = Object.keys(stages) as Stage[];

const searchKey = (name: string) => name.toLocaleLowerCase("ro-RO").normalize("NFD").replace(/\p{M}/gu, "");

function CampaignArtist({ campaign, attempt }: { campaign: CampaignListItem; attempt: number }) {
  const { openCampaign } = useCampaigns();
  const { kit } = campaign;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${kit.artist}. Concurs: ${campaign.title}. ${campaign.entry_open ? "Fă-ți clipul." : "Înscrierile s-au încheiat."}`}
      onPress={() => openCampaign(campaign)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.art}>
        <CampaignPoster key={`${attempt}:${kit.poster_url}`} url={kit.poster_url} style={styles.campaignPoster} />
        <View style={styles.campaignTag}><CampaignTag>CONCURS</CampaignTag></View>
      </View>
      <View style={styles.caption}>
        <Text style={styles.artistName}>{kit.artist.toLocaleUpperCase("ro-RO")}</Text>
        <Text style={styles.artistMeta}>{campaign.entry_open ? "FĂ-ȚI CLIPUL ↗" : "CONCURS ÎNCHEIAT"}</Text>
      </View>
    </Pressable>
  );
}

function FestivalArtist({ name, stage, day, favorite, onFavorite }: {
  name: string;
  stage: Stage;
  day: FestivalDay;
  favorite: boolean;
  onFavorite: () => void;
}) {
  const initials = name.split(" ").slice(0, 2).map((part) => part[0]).join("");

  return (
    <View style={styles.card}>
      <View style={styles.art}>
        <View style={styles.artistCircle} />
        <View style={styles.artistRing} />
        <Text accessibilityElementsHidden importantForAccessibility="no" style={styles.initials}>{initials}</Text>
        <View style={styles.artistTop}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Favorit: ${name}`}
            accessibilityState={{ selected: favorite }}
            onPress={onFavorite}
            style={({ pressed }) => [styles.heart, pressed && styles.pressed]}
          >
            <Icon name={favorite ? "heart.fill" : "heart"} size={18} color={favorite ? colors.green : colors.white} />
          </Pressable>
          <Text style={styles.dateTag}>{festival.days[day].toLocaleUpperCase("ro-RO")}</Text>
        </View>
      </View>
      <View style={styles.caption}>
        <Text style={styles.artistName}>{name.toLocaleUpperCase("ro-RO")}</Text>
        <Text style={styles.artistMeta}>{stages[stage].name} · {festival.days[day]}</Text>
      </View>
    </View>
  );
}

export default function LineupScreen() {
  const { result } = useCampaigns();
  const [segment, setSegment] = useState(segments[0]);
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState<Stage | null>(null);
  const [day, setDay] = useState<number | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);

  const search = searchKey(query.trim());
  const visibleArtists = artists.filter((artist) => (
    (stage === null || artist.stage === stage) &&
    (day === null || artist.day === day) &&
    searchKey(artist.name).includes(search)
  ));
  const visibleCampaigns = result.kind === "ready" && stage === null && day === null
    ? result.campaigns.filter(({ kit }) => searchKey(kit.artist).includes(search))
    : [];

  function toggleFavorite(name: string) {
    setFavorites((current) => current.includes(name) ? current.filter((value) => value !== name) : [...current, name]);
  }

  return (
    <HostScreen contentStyle={styles.content}>
      <View style={styles.segments}>
        {segments.map((label) => (
          <Chip key={label} label={label} selected={segment === label} onPress={() => setSegment(label)} equalWidth />
        ))}
      </View>
      {segment === segments[0] ? (
        <>
          <View style={styles.search}>
            <Icon name="magnifyingglass" size={17} color={colors.muted} />
            <TextInput
              accessibilityLabel="Caută un artist"
              autoCorrect={false}
              clearButtonMode="while-editing"
              onChangeText={setQuery}
              placeholder="Caută un artist"
              placeholderTextColor={colors.muted}
              returnKeyType="search"
              style={styles.input}
              value={query}
            />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <Chip label="Toate scenele" selected={stage === null} onPress={() => setStage(null)} />
            {stageIds.map((id) => (
              <Chip key={id} label={stages[id].name} selected={stage === id} onPress={() => setStage(id)} />
            ))}
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <Chip label="Toate zilele" selected={day === null} onPress={() => setDay(null)} />
            {festival.days.map((label, index) => (
              <Chip key={label} label={label} selected={day === index} onPress={() => setDay(index)} />
            ))}
          </ScrollView>
          <CampaignState showEmpty={false} />
          <View style={styles.grid}>
            {result.kind === "ready" && visibleCampaigns.map((campaign) => (
              <CampaignArtist key={campaign.id} campaign={campaign} attempt={result.attempt} />
            ))}
            {visibleArtists.map((artist) => (
              <FestivalArtist
                key={artist.name}
                {...artist}
                favorite={favorites.includes(artist.name)}
                onFavorite={() => toggleFavorite(artist.name)}
              />
            ))}
          </View>
          {visibleArtists.length === 0 && visibleCampaigns.length === 0 && (
            <Text style={hostText.meta}>Niciun artist pentru filtrele alese.</Text>
          )}
        </>
      ) : (
        <Text style={styles.placeholder}>Nu face parte din demo.</Text>
      )}
    </HostScreen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 10 },
  segments: { flexDirection: "row", gap: 5, marginBottom: 4 },
  search: {
    minHeight: 48,
    backgroundColor: colors.panel,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    paddingHorizontal: 12,
  },
  input: { flex: 1, minHeight: 44, color: colors.white, fontFamily: fonts.label, fontSize: 16 },
  chips: { gap: 6 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 },
  card: {
    width: "48.5%",
    backgroundColor: colors.panel,
    borderColor: colors.greenBorder,
    borderWidth: 1,
    borderRadius: 17,
    overflow: "hidden",
  },
  art: { aspectRatio: 1, justifyContent: "center", alignItems: "center", overflow: "hidden", backgroundColor: colors.raised },
  artistCircle: {
    position: "absolute",
    top: "23%",
    right: "-8%",
    width: "92%",
    aspectRatio: 1,
    backgroundColor: colors.magenta,
    borderRadius: 200,
  },
  artistRing: {
    position: "absolute",
    top: "31%",
    right: "2%",
    width: "72%",
    aspectRatio: 1,
    borderWidth: 1,
    borderColor: colors.darkInk,
    borderRadius: 160,
  },
  initials: {
    position: "absolute",
    right: "15%",
    top: "37%",
    color: colors.darkInk,
    fontFamily: fonts.display,
    fontSize: 49,
    letterSpacing: -2,
  },
  artistTop: {
    position: "absolute",
    left: 5,
    right: 7,
    top: 5,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 4,
  },
  heart: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.panel, justifyContent: "center", alignItems: "center" },
  dateTag: {
    ...hostText.meta,
    fontSize: 10,
    fontFamily: fonts.display,
    backgroundColor: colors.panel,
    borderRadius: 10,
    overflow: "hidden",
    paddingHorizontal: 7,
    paddingVertical: 5,
    marginTop: 4,
    flexShrink: 1,
  },
  campaignPoster: { ...StyleSheet.absoluteFill },
  campaignTag: { position: "absolute", right: 8, top: 8 },
  caption: { paddingHorizontal: 10, paddingVertical: 11, gap: 4 },
  artistName: { color: colors.white, fontFamily: fonts.display, fontSize: 17, letterSpacing: -0.3 },
  artistMeta: { color: colors.paleGreen, fontFamily: fonts.label, fontSize: 12 },
  pressed: { opacity: 0.7 },
  placeholder: { ...hostText.meta, textAlign: "center", marginTop: 24 },
});
