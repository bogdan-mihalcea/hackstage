import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from "react-native";

import type { CampaignListItem } from "@/api/types";
import { Icon } from "@/components/Icon";
import { artists, festivalSongs, stages, type FestivalSong, type Stage } from "@/host/brand";
import { CampaignPoster, CampaignTag } from "@/host/campaign-card";
import { hostColors as colors, hostFonts as fonts, hostGutter } from "@/host/theme";
import { hostText } from "@/host/ui";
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

const covers = {
  0: { backgroundColor: colors.darkInk, disc: colors.green, accent: colors.magenta, angle: -36, right: -14 },
  1: { backgroundColor: colors.magenta, disc: colors.darkInk, accent: colors.green, angle: 28, right: 21 },
  2: { backgroundColor: colors.raised, disc: colors.magenta, accent: colors.paleGreen, angle: -12, right: 33 },
  3: { backgroundColor: colors.darkInk, disc: colors.magenta, accent: colors.green, angle: 57, right: 2 },
  4: { backgroundColor: colors.green, disc: colors.darkInk, accent: colors.magenta, angle: 14, right: -22 },
  campaign: { backgroundColor: colors.panel, disc: colors.magenta, accent: colors.green, angle: -28, right: -16 },
} as const;

export function SongCover({ cover, poster, attempt, style }: {
  cover: Cover;
  poster?: string | null;
  attempt: number;
  style: ViewStyle;
}) {
  const { backgroundColor, disc, accent, angle, right } = covers[cover];
  const art = (
    <View style={[styles.art, { backgroundColor }]}>
      <View style={[styles.disc, { backgroundColor: disc, right: `${right}%` }]} />
      <View style={[styles.band, { backgroundColor: accent, transform: [{ rotate: `${angle}deg` }] }]} />
      <View style={[styles.dot, { backgroundColor: accent }]} />
    </View>
  );

  return (
    <CampaignPoster key={`${attempt}:${poster}`} url={poster ?? null} placeholder={art} style={style} />
  );
}

function OutlineTag({ children }: { children: string }) {
  return (
    <View style={styles.outlineTag}>
      <Text style={styles.outlineLabel}>{children}</Text>
    </View>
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
        <SongCover cover={cover} poster={campaign?.kit.poster_url} attempt={attempt} style={row ? styles.thumb : styles.cover} />
        {!row && (
          <View style={styles.coverTag}>
            {campaign ? <CampaignTag>CONCURS</CampaignTag> : <OutlineTag>NOU</OutlineTag>}
          </View>
        )}
      </View>
      <View style={row ? styles.rowCopy : styles.cardCopy}>
        <Text style={styles.title} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75}>
          {title.toLocaleUpperCase("ro-RO")}
        </Text>
        <Text style={hostText.meta}>{row ? `${artist} · ${stageName}` : artist}</Text>
        {!row && campaign && <Text style={styles.reward}>Premiu: {campaign.reward}</Text>}
      </View>
      {row && <View>{campaign ? <CampaignTag>FĂ-ȚI CLIPUL</CampaignTag> : <OutlineTag>ÎN CURÂND</OutlineTag>}</View>}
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
          <Text style={hostText.overline}>SEE ALL →</Text>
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
  rail: { gap: 6, marginBottom: 36 },
  railHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: hostGutter },
  railTitle: { ...hostText.section, flex: 1, fontSize: 17 },
  seeAll: { minHeight: 44, minWidth: 44, justifyContent: "center" },
  railContent: { paddingHorizontal: hostGutter, gap: 12 },
  card: { width: 142, gap: 8 },
  cover: { width: 142, aspectRatio: 1, borderRadius: 14, borderWidth: 1, borderColor: colors.greenBorder },
  coverTag: { position: "absolute", top: 8, left: 8 },
  cardCopy: { gap: 4 },
  title: { color: colors.white, fontFamily: fonts.display, fontSize: 13 },
  reward: { ...hostText.meta, color: colors.green, fontSize: 12 },
  outlineTag: {
    alignSelf: "flex-start", borderWidth: 1, borderColor: colors.greenBorder, borderRadius: 20,
    backgroundColor: colors.panel, paddingHorizontal: 8, paddingVertical: 4,
  },
  outlineLabel: { ...hostText.overline, fontSize: 9 },
  row: {
    flexDirection: "row", alignItems: "center", gap: 10, minHeight: 72,
    paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
  },
  thumb: { width: 54, height: 54, borderRadius: 9 },
  rowCopy: { flex: 1, gap: 4 },
  pressed: { opacity: 0.72 },
  skeleton: { backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.border },
  skeletonLine: { width: "72%", height: 12, borderRadius: 6, backgroundColor: colors.raised },
  art: { ...StyleSheet.absoluteFill, overflow: "hidden" },
  disc: { position: "absolute", top: "16%", width: "84%", aspectRatio: 1, borderRadius: "50%" },
  band: { position: "absolute", left: "-36%", top: "54%", width: "170%", height: "14%" },
  dot: { position: "absolute", top: "13%", left: "12%", width: "13%", aspectRatio: 1, borderRadius: "50%" },
  back: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.border,
    justifyContent: "center", alignItems: "center", alignSelf: "flex-start",
  },
});
