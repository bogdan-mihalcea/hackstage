import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from "react-native";

import type { CampaignListItem } from "@/api/types";
import { Icon } from "@/components/Icon";
import { artists, festivalSongs, stages, type FestivalSong, type Stage } from "@/host/brand";
import { CampaignPoster } from "@/host/campaign-card";
import { festivalCrowd, posterColors, posterText } from "@/host/home-art";
import { hostColors as colors, hostGutter } from "@/host/theme";
import { useCampaigns } from "@/host/use-campaigns";

type Cover = FestivalSong["cover"] | "campaign";

type Song = {
  key: string;
  title: string;
  artist: string;
  stage?: Stage;
  cover: Cover;
  campaign?: CampaignListItem;
};

const fictionalSongs: Song[] = festivalSongs.map((song) => ({ ...song, key: `festival:${song.id}` }));

export function useHostSongs() {
  const { result } = useCampaigns();
  const campaigns: Song[] = result.kind === "ready" ? result.campaigns.map((campaign) => ({
    key: `campaign:${campaign.id}`,
    title: campaign.kit.title,
    artist: campaign.kit.artist,
    stage: artists.find(({ name }) => name === campaign.kit.artist)?.stage,
    cover: "campaign",
    campaign,
  })) : [];

  return {
    songs: [...campaigns, ...fictionalSongs],
    loading: result.kind === "loading",
    attempt: result.kind === "ready" ? result.attempt : 0,
  };
}

const discoveryCovers = [
  require("@/assets/festival/fan-1.webp"),
  require("@/assets/festival/fan-2.webp"),
  require("@/assets/festival/fan-3.webp"),
  require("@/assets/festival/clip-mesaj.webp"),
  require("@/assets/festival/fan-4.webp"),
] as const;

export function SongCover({ cover, poster, attempt, style, discovery = false }: {
  cover: Cover;
  poster?: string | null;
  attempt: number;
  style: ViewStyle;
  discovery?: boolean;
}) {
  const art = cover === "campaign" && !discovery ? (
    <View style={styles.art}>
      <View style={styles.disc} />
      <View style={styles.band} />
      <View style={styles.dot} />
    </View>
  ) : (
    <Image
      accessible={false}
      source={cover === "campaign" ? festivalCrowd : discoveryCovers[cover]}
      contentFit="cover"
      style={StyleSheet.absoluteFill}
    />
  );

  return (
    <CampaignPoster key={`${attempt}:${poster}`} url={poster ?? null} placeholder={art} style={style} />
  );
}

export function SongItem({ song, attempt, row = false }: { song: Song; attempt: number; row?: boolean }) {
  const router = useRouter();
  const { title, artist, stage, cover, campaign } = song;
  const stageName = stage ? stages[stage].name : "Scenă neanunțată";
  const identity = `${title}, ${artist}${row ? `, ${stageName}` : ""}.`;
  const label = campaign
    ? `${identity} Concurs, premiu: ${campaign.reward}. Deschide pagina piesei.`
    : `${identity} ${row ? "În curând" : "Melodie nouă"}.`;
  const groupStyle = row ? styles.row : styles.card;
  const contents = (
    <>
      <View>
        <SongCover discovery cover={cover} poster={campaign?.kit.poster_url} attempt={attempt} style={row ? styles.thumb : styles.cover} />
        {!row && campaign && <Text style={styles.coverTag}>CONCURS</Text>}
      </View>
      <View style={row ? styles.rowCopy : styles.cardCopy}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.meta}>{row ? `${artist} · ${stageName}` : artist}</Text>
        {campaign && <Text style={styles.meta}>Premiu: {campaign.reward}</Text>}
        {row && (
          <Text style={[styles.rowStatus, campaign && styles.contestStatus]}>
            {campaign ? "FĂ-ȚI CLIPUL" : "ÎN CURÂND"}
          </Text>
        )}
      </View>
      {row && campaign && <Icon name="chevron.right" size={14} color={posterColors.muted} weight="semibold" />}
    </>
  );

  if (!campaign) {
    return <View accessible accessibilityLabel={label} style={groupStyle}>{contents}</View>;
  }

  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => router.push({ pathname: "/melodii/[id]", params: { id: String(campaign.id) } })}
      style={({ pressed }) => [groupStyle, pressed && styles.pressed]}
    >
      {contents}
    </Pressable>
  );
}

export function HomeSongs() {
  const router = useRouter();
  const { songs, loading, attempt } = useHostSongs();

  return (
    <View style={styles.rail}>
      <View style={styles.railHeader}>
        <Text accessibilityRole="header" style={styles.railTitle}>NEW MUSIC</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Vezi toate melodiile noi"
          onPress={() => router.push("/melodii")}
          style={({ pressed }) => [styles.seeAll, pressed && styles.pressed]}
        >
          <Text style={posterText.label}>SEE ALL →</Text>
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.railContent}>
        {loading && (
          <View accessible accessibilityRole="progressbar" accessibilityLabel="Se încarcă melodiile cu concurs." style={styles.card}>
            <View style={[styles.cover, styles.skeleton]} />
            <View style={styles.skeletonLine} />
          </View>
        )}
        {songs.map((song) => <SongItem key={song.key} song={song} attempt={attempt} />)}
      </ScrollView>
      <Text style={styles.artCredit}>Coperte demonstrative generate cu AI</Text>
    </View>
  );
}

export function SongBackButton({ fallback }: { fallback: "/" | "/melodii" }) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Înapoi"
      onPress={() => router.canGoBack() ? router.back() : router.replace(fallback)}
      style={({ pressed }) => [styles.back, pressed && styles.pressed]}
    >
      <Icon name="chevron.left" size={18} color={colors.white} weight="semibold" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  rail: { gap: 8, marginBottom: 36 },
  railHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: hostGutter },
  railTitle: { ...posterText.title, flex: 1, fontSize: 27 },
  seeAll: { minHeight: 44, minWidth: 44, flexShrink: 1, justifyContent: "center" },
  railContent: { paddingHorizontal: hostGutter, gap: 12 },
  card: { width: 148, gap: 8 },
  cover: { width: 148, aspectRatio: 1, borderRadius: 11 },
  coverTag: {
    ...posterText.label, color: posterColors.green,
    position: "absolute", top: 8, left: 8, maxWidth: "90%",
    backgroundColor: posterColors.ink, overflow: "hidden", borderRadius: 4,
    paddingHorizontal: 6, paddingVertical: 3,
  },
  cardCopy: { gap: 4 },
  title: { color: posterColors.paper, fontWeight: "800", fontSize: 16, letterSpacing: -0.3 },
  meta: { color: posterColors.muted, fontSize: 13 },
  artCredit: { ...posterText.credit, marginHorizontal: hostGutter },
  row: {
    flexDirection: "row", alignItems: "center", gap: 12, minHeight: 82,
    paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: posterColors.edge,
  },
  thumb: { width: 62, height: 62, borderRadius: 9 },
  rowCopy: { flex: 1, minWidth: 0, gap: 3 },
  rowStatus: { ...posterText.label, color: posterColors.muted, marginTop: 1 },
  contestStatus: { color: posterColors.green },
  pressed: { opacity: 0.72 },
  skeleton: { backgroundColor: posterColors.panel },
  skeletonLine: { width: "72%", height: 12, borderRadius: 6, backgroundColor: colors.raised },
  art: { ...StyleSheet.absoluteFill, overflow: "hidden", backgroundColor: colors.panel },
  disc: {
    position: "absolute", top: "16%", right: "-16%", width: "84%", aspectRatio: 1,
    borderRadius: "50%", backgroundColor: colors.magenta,
  },
  band: {
    position: "absolute", left: "-36%", top: "54%", width: "170%", height: "14%",
    backgroundColor: colors.green, transform: [{ rotate: "-28deg" }],
  },
  dot: {
    position: "absolute", top: "13%", left: "12%", width: "13%", aspectRatio: 1,
    borderRadius: "50%", backgroundColor: colors.green,
  },
  back: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.border,
    justifyContent: "center", alignItems: "center", alignSelf: "flex-start",
  },
});
