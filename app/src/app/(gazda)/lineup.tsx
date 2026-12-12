import { useState } from "react";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import type { CampaignListItem } from "@/api/types";
import { Icon } from "@/components/Icon";
import { artists, festival, festivalSetTimes, stages, type FestivalDay, type Stage } from "@/host/brand";
import { CampaignTag } from "@/host/campaign-card";
import { FestivalChip, FestivalChipRail, festivalInk } from "@/host/festival-controls";
import { LineupArt } from "@/host/lineup-art";
import { SongCover } from "@/host/songs";
import { hostColors as colors, hostFonts as fonts } from "@/host/theme";
import { CampaignState, HostScreen, hostText } from "@/host/ui";
import { useCampaigns } from "@/host/use-campaigns";

const segments = ["LINE-UP", "FIND", "MY LINE-UP"] as const;
const stageIds = Object.keys(stages) as Stage[];
const roster = artists.map((artist, index) => ({ ...artist, index }));
type Artist = (typeof roster)[number];

const searchKey = (name: string) => name.toLocaleLowerCase("ro-RO").normalize("NFD").replace(/\p{M}/gu, "");
const dateFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Bucharest" });

function dateLabel(day: FestivalDay) {
  const date = new Date(Date.parse(festival.startsAt) + day * 86_400_000);
  return dateFormat.format(date).replace(/^(\w+),? /, "$1, ").toUpperCase();
}

function stageDay({ stage, day }: Artist) {
  return `${stages[stage].name} · DAY ${day + 1}`;
}

function Caption({ name, meta }: { name: string; meta: string }) {
  return (
    <View style={styles.caption}>
      <View style={styles.captionCopy}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.68} style={styles.artistName}>{name.toLocaleUpperCase("ro-RO")}</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.artistMeta}>{meta}</Text>
      </View>
      <Text style={styles.country}>RO</Text>
    </View>
  );
}

function CampaignArtist({ campaign, attempt }: { campaign: CampaignListItem; attempt: number }) {
  const router = useRouter();
  const { kit } = campaign;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${kit.artist}. Concurs: ${campaign.title}. Deschide pagina piesei.`}
      onPress={() => router.push({ pathname: "/melodii/[id]", params: { id: String(campaign.id) } })}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.art}>
        <SongCover cover="campaign" poster={kit.poster_url} attempt={attempt} style={StyleSheet.absoluteFill} />
        <View style={styles.campaignTag}><CampaignTag>CONCURS</CampaignTag></View>
      </View>
      <Caption name={kit.artist} meta={kit.title} />
    </Pressable>
  );
}

function ArtistCard({ artist, favorite, onFavorite, wide }: {
  artist: Artist;
  favorite: boolean;
  onFavorite: () => void;
  wide: boolean;
}) {
  return (
    <View style={[styles.card, wide && styles.wide]}>
      <View style={[styles.art, wide && styles.wideArt]}>
        <LineupArt name={artist.name} index={artist.index} large={wide} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Favorit: ${artist.name}`}
          accessibilityState={{ selected: favorite }}
          onPress={onFavorite}
          style={({ pressed }) => [styles.heart, pressed && styles.pressed]}
        >
          <Icon name={favorite ? "heart.fill" : "heart"} size={17} color={favorite ? colors.green : colors.white} />
        </Pressable>
        <Text style={styles.dateTag}>{dateLabel(artist.day)}</Text>
      </View>
      <Caption name={artist.name} meta={stageDay(artist)} />
    </View>
  );
}

function FindArtist({ artist, onSkip, onFavorite }: { artist: Artist; onSkip: () => void; onFavorite: () => void }) {
  return (
    <>
      <View style={styles.findCard}>
        <View style={styles.findArt}><LineupArt name={artist.name} index={artist.index} large /></View>
        <View style={styles.findCaption}>
          <Text accessibilityRole="header" style={styles.findName}>{artist.name.toLocaleUpperCase("ro-RO")}</Text>
          <Text style={styles.findStage}>{stageDay(artist)}</Text>
          <View style={styles.findDetails}>
            <Text style={styles.findDetail}>{dateLabel(artist.day)} · {festivalSetTimes[artist.name]}</Text>
            <Text style={styles.findDetail}>RO</Text>
          </View>
        </View>
      </View>
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" accessibilityLabel="Următorul artist" onPress={onSkip}
          style={({ pressed }) => [styles.action, styles.skip, pressed && styles.pressed]}>
          <Icon name="xmark" size={20} color={festivalInk.skip} weight="bold" />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={`Adaugă la favoriți: ${artist.name}`} onPress={onFavorite}
          style={({ pressed }) => [styles.action, styles.like, pressed && styles.pressed]}>
          <Icon name="heart.fill" size={22} color={colors.green} />
        </Pressable>
      </View>
      <View accessible accessibilityRole="button" accessibilityState={{ disabled: true }} accessibilityLabel="Previzualizare audio indisponibilă" style={styles.audio}>
        <Icon name="play.fill" size={15} color={colors.muted} />
        <View style={styles.waveform}>
          {[9, 14, 8, 18, 12, 21, 12, 8, 17, 12, 23, 16, 8, 16, 20, 10, 14, 9, 17, 12, 8, 18, 12, 7].map((height, index) => (
            <View key={index} style={[styles.wave, { height }]} />
          ))}
        </View>
        <Text style={styles.audioLabel}>PREVIEW</Text>
      </View>
    </>
  );
}

export default function LineupScreen() {
  const { result } = useCampaigns();
  const [segment, setSegment] = useState<(typeof segments)[number]>("LINE-UP");
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState<Stage | null>(null);
  const [day, setDay] = useState<FestivalDay | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [findIndex, setFindIndex] = useState(0);

  const mine = segment === "MY LINE-UP";
  const search = searchKey(query.trim());
  const visibleArtists = roster.filter((artist) => (
    (!mine || favorites.includes(artist.name)) &&
    (stage === null || artist.stage === stage) &&
    (day === null || artist.day === day) &&
    searchKey(artist.name).includes(search)
  ));
  const visibleCampaigns = !mine && result.kind === "ready"
    ? result.campaigns.filter(({ kit }) => {
        const artist = roster.find(({ name }) => searchKey(name) === searchKey(kit.artist));
        return searchKey(kit.artist).includes(search) &&
          (stage === null || artist?.stage === stage) && (day === null || artist?.day === day);
      })
    : [];
  const findArtist = roster[findIndex];

  function nextArtist() {
    setFindIndex((index) => (index + 1) % roster.length);
  }

  function toggleFavorite(name: string) {
    setFavorites((current) => current.includes(name) ? current.filter((value) => value !== name) : [...current, name]);
  }

  function likeFindArtist() {
    setFavorites((current) => current.includes(findArtist.name) ? current : [...current, findArtist.name]);
    nextArtist();
  }

  const segmentPicker = (
    <View accessibilityRole="tablist" style={styles.segments}>
      {segments.map((label) => (
        <FestivalChip key={label} label={label} selected={segment === label} onPress={() => setSegment(label)} segment />
      ))}
    </View>
  );

  return (
    <HostScreen contentStyle={styles.content} fixedHeader={segmentPicker}>
      {segment === "FIND" ? <FindArtist artist={findArtist} onSkip={nextArtist} onFavorite={likeFindArtist} /> : (
        <>
          <View style={styles.search}>
            <Icon name="magnifyingglass" size={16} color={colors.muted} />
            <TextInput
              accessibilityLabel="Search artists"
              autoCorrect={false}
              clearButtonMode="while-editing"
              onChangeText={setQuery}
              placeholder="SEARCH ARTISTS..."
              placeholderTextColor={colors.muted}
              returnKeyType="search"
              style={styles.input}
              value={query}
            />
          </View>
          <FestivalChipRail>
            <FestivalChip label="ALL STAGES" selected={stage === null} onPress={() => setStage(null)} />
            {stageIds.map((id) => (
              <FestivalChip key={id} label={stages[id].name} selected={stage === id} onPress={() => setStage(id)} />
            ))}
          </FestivalChipRail>
          <FestivalChipRail>
            <FestivalChip label="ALL DAYS" selected={day === null} onPress={() => setDay(null)} />
            {festival.days.map((label, index) => (
              <FestivalChip key={label} label={`DAY ${index + 1}`} selected={day === index} onPress={() => setDay(index as FestivalDay)} />
            ))}
          </FestivalChipRail>
          {!mine && <CampaignState showEmpty={false} />}
          <View style={styles.grid}>
            {result.kind === "ready" && visibleCampaigns.map((campaign) => (
              <CampaignArtist key={campaign.id} campaign={campaign} attempt={result.attempt} />
            ))}
            {visibleArtists.map((artist, index) => (
              <ArtistCard
                key={artist.name}
                artist={artist}
                favorite={favorites.includes(artist.name)}
                onFavorite={() => toggleFavorite(artist.name)}
                wide={mine && index === visibleArtists.length - 1 && index % 2 === 0}
              />
            ))}
          </View>
          {visibleArtists.length === 0 && visibleCampaigns.length === 0 && (
            <Text style={hostText.meta}>
              {mine && favorites.length === 0 ? "Marchează artiști cu ♥ ca să apară aici." : "Niciun artist pentru filtrele alese."}
            </Text>
          )}
        </>
      )}
    </HostScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 15, paddingTop: 12, gap: 8 },
  segments: { flexDirection: "row", gap: 6, paddingTop: 4, paddingHorizontal: 15 },
  search: {
    minHeight: 39, backgroundColor: festivalInk.panel, borderRadius: 11,
    borderWidth: 1, borderColor: festivalInk.edge, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12,
  },
  input: { flex: 1, minHeight: 37, color: colors.white, fontFamily: fonts.displayBold, fontSize: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10, marginTop: 2 },
  card: { width: "48.65%", backgroundColor: festivalInk.caption, borderColor: festivalInk.cardEdge, borderWidth: 1, borderRadius: 13, overflow: "hidden" },
  wide: { width: "100%" },
  art: { aspectRatio: 1.27, overflow: "hidden", backgroundColor: festivalInk.panel },
  wideArt: { aspectRatio: 1.18 },
  heart: {
    position: "absolute", width: 44, height: 44, top: 3, left: 3, borderRadius: 22,
    backgroundColor: "#15111FDB", alignItems: "center", justifyContent: "center",
  },
  dateTag: {
    position: "absolute", right: 7, top: 9, color: colors.white, fontFamily: fonts.displayBold, fontSize: 8,
    backgroundColor: "#15111FDE", borderRadius: 6, overflow: "hidden", paddingHorizontal: 7, paddingVertical: 5,
  },
  campaignTag: { position: "absolute", right: 7, top: 9 },
  caption: {
    flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 9, paddingVertical: 7,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: festivalInk.cardEdge,
  },
  captionCopy: { flex: 1, gap: 3 },
  artistName: { color: colors.white, fontFamily: fonts.display, fontSize: 13, letterSpacing: -0.5 },
  artistMeta: { color: colors.green, fontFamily: fonts.label, fontSize: 11 },
  country: { color: colors.muted, fontFamily: fonts.displayBold, fontSize: 9 },
  findCard: { borderWidth: 1, borderColor: festivalInk.cardEdge, borderRadius: 18, overflow: "hidden", backgroundColor: festivalInk.caption },
  findArt: { aspectRatio: 0.96, overflow: "hidden" },
  findCaption: { padding: 14, gap: 9, alignItems: "flex-start" },
  findName: { ...hostText.heading, fontSize: 32, letterSpacing: -1.7 },
  findStage: {
    alignSelf: "flex-start", backgroundColor: colors.green, color: colors.darkInk, overflow: "hidden", borderRadius: 6,
    fontFamily: fonts.displayBold, fontSize: 11, paddingHorizontal: 9, paddingVertical: 5,
  },
  findDetails: { flexDirection: "row", gap: 6 },
  findDetail: {
    color: colors.white, fontFamily: fonts.label, fontSize: 13, backgroundColor: festivalInk.panel, overflow: "hidden",
    borderWidth: 1, borderColor: festivalInk.edge, borderRadius: 6, paddingHorizontal: 9, paddingVertical: 4,
  },
  actions: { flexDirection: "row", justifyContent: "center", gap: 23, marginVertical: 2 },
  action: { width: 50, height: 50, borderRadius: 25, borderWidth: 1.5, alignItems: "center", justifyContent: "center", backgroundColor: festivalInk.panel },
  skip: { borderColor: festivalInk.skip },
  like: { borderColor: colors.green },
  audio: {
    minHeight: 42, paddingHorizontal: 11, borderRadius: 10, borderWidth: 1, borderColor: festivalInk.edge,
    flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: festivalInk.panel,
  },
  waveform: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 3, overflow: "hidden" },
  wave: { width: 2, borderRadius: 1, backgroundColor: "#687D70" },
  audioLabel: { color: colors.muted, fontFamily: fonts.displayBold, fontSize: 8 },
  pressed: { opacity: 0.72 },
});
