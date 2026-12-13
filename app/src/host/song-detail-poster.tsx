import { useRef, useState } from "react";
import { Image } from "expo-image";
import { Platform, Pressable, Share, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { getApiOrigin } from "@/api/server";
import { getCurrentSource, type DataSource } from "@/api/source";
import type { CampaignListItem } from "@/api/types";
import { Icon, type IconName } from "@/components/Icon";
import { posterGreen, SongPreview, type SongPreviewHandle } from "@/components/SongPreview";
import { PLACEHOLDER_ORIGIN } from "@/config";
import { parseKitLink } from "@/fan/kit-link";
import { kitOpenFixture } from "@/fixtures";
import { CampaignPoster } from "@/host/campaign-card";
import { formatCampaignEndDate } from "@/lib/format";

export const posterInk = "#0c0c0d";
const white = "#fafaf7";
const muted = "#b9b9ba";

function PosterAction({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.circle, pressed && styles.pressed]}
    >
      <Icon name={icon} color={white} size={19} weight="medium" />
    </Pressable>
  );
}

function ArtworkCredit({ top, left }: { top: number; left: number }) {
  return <Text pointerEvents="none" style={[styles.credit, { top, left }]}>Imagine generată cu AI</Text>;
}

function PosterArtwork({ url, attempt, height, creditTop, creditLeft }: {
  url: string | null;
  attempt: number;
  height: number;
  creditTop: number;
  creditLeft: number;
}) {
  return (
    <View pointerEvents="none" style={[styles.artwork, { height }]}>
      <CampaignPoster
        key={`${attempt}:${url}`}
        url={url}
        style={styles.artworkFill}
        placeholder={
          <>
            <Image
              accessible={false}
              source={require("../../assets/festival/hero-festival.webp")}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              contentPosition={{ left: "49%", top: "52%" }}
            />
            {url && <ArtworkCredit top={creditTop} left={creditLeft} />}
          </>
        }
      />
      <Svg accessible={false} style={StyleSheet.absoluteFill} height="100%" width="100%">
        <Defs>
          <LinearGradient id="festivalPosterFade" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor="#110804" stopOpacity={0.57} />
            <Stop offset="23%" stopColor="#110804" stopOpacity={0} />
            <Stop offset="35%" stopColor="#070801" stopOpacity={0} />
            <Stop offset="60%" stopColor="#070801" stopOpacity={0.63} />
            <Stop offset="100%" stopColor={posterInk} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#festivalPosterFade)" />
      </Svg>
    </View>
  );
}

function campaignOverline(campaign: CampaignListItem, fixtures: boolean) {
  if (!campaign.entry_open) return "CONCURS   /   ÎNSCRIERI ÎNCHISE";
  if (!campaign.ends_at || !Number.isFinite(Date.parse(campaign.ends_at))) return "CONCURS";
  const date = fixtures
    ? new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "short" }).format(new Date(campaign.ends_at))
    : formatCampaignEndDate(campaign.ends_at);
  return `CONCURS   /   PÂNĂ PE ${date.toLocaleUpperCase("ro-RO")}`;
}

export function SongDetailPoster({ campaign, attempt, source, origin, onBack, onOpen }: {
  campaign: CampaignListItem;
  attempt: number;
  source: DataSource;
  origin: string;
  onBack: () => void;
  onOpen: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const posterWidth = Math.min(width, 460);
  const gutters = {
    paddingLeft: Math.max(22, insets.left + 12),
    paddingRight: Math.max(22, insets.right + 12),
  };
  const { kit } = campaign;
  const fixtures = source === "fixtures";
  const artworkUrl = fixtures ? null : kit.poster_url;
  const creditTop = insets.top + 61;
  const preview = useRef<SongPreviewHandle>(null);
  const [shareError, setShareError] = useState(false);
  const [duration, setDuration] = useState(0);
  const captureRange = (fixtures ? kitOpenFixture.limits.max_seconds : duration) >= 8 ? "3–8 s" : null;
  const fullTitle = kit.title.toLocaleUpperCase("ro-RO");
  const heading = fullTitle.replace(/\bDE /g, "DE\u00a0");
  const headingSize = posterWidth * 0.128;
  const demoPartner = campaign.partner_name.trim().toLocaleLowerCase("ro-RO") === "festival demo";
  const rewardParts = fixtures ? /^(.+) de (\d+ zile?)$/i.exec(campaign.reward) : null;

  async function shareSong() {
    preview.current?.pause();
    setShareError(false);
    if (getCurrentSource() !== source || getApiOrigin() !== origin) return;

    const title = `${kit.title} · ${kit.artist}`;
    const candidate = `${origin}/k/${encodeURIComponent(kit.token)}`;
    const url = !fixtures && origin !== PLACEHOLDER_ORIGIN && parseKitLink(candidate, [origin])
      ? candidate : undefined;
    try {
      await Share.share(Platform.OS === "ios"
        ? { message: title, url }
        : { message: url ? `${title}\n${url}` : title, title });
    } catch {
      setShareError(true);
    }
  }

  return (
    <View style={styles.poster}>
      <PosterArtwork
        url={artworkUrl}
        attempt={attempt}
        height={Math.max(posterWidth * 1.1 + insets.top, height - insets.bottom - (fixtures ? 275 : 235))}
        creditTop={creditTop}
        creditLeft={gutters.paddingLeft}
      />
      <View style={[styles.header, gutters, { paddingTop: insets.top + 8 }]}>
        <PosterAction icon="chevron.left" label="Înapoi" onPress={() => {
          preview.current?.pause();
          onBack();
        }} />
        <Text style={styles.stamp}>
          {demoPartner ? <>FESTIVAL <Text style={styles.slash}>/</Text> DEMO</> : campaign.partner_name.toLocaleUpperCase("ro-RO")}
        </Text>
        <PosterAction icon="square.and.arrow.up" label="Distribuie piesa" onPress={shareSong} />
      </View>
      {!artworkUrl && <ArtworkCredit top={creditTop} left={gutters.paddingLeft} />}
      {shareError && <Text accessibilityRole="alert" style={styles.shareError}>Nu am putut deschide opțiunile de distribuire.</Text>}

      <View style={{ flexGrow: 1, minHeight: posterWidth * 0.48 }} />
      <View style={[styles.identity, gutters]}>
        <Text style={styles.overline}>{campaignOverline(campaign, fixtures)}</Text>
        <Text
          accessibilityRole="header"
          accessibilityLabel={kit.title}
          style={[styles.title, { fontSize: headingSize, lineHeight: headingSize * 0.98 }]}
        >
          {heading}
        </Text>
        <Text style={styles.artist}>{kit.artist}</Text>
        <SongPreview
          ref={preview}
          token={kit.token}
          source={source}
          origin={origin}
          audioUrl={fixtures ? kitOpenFixture.audio_url : `${origin}/api/k/${encodeURIComponent(kit.token)}/audio`}
          duration={fixtures ? kitOpenFixture.duration : undefined}
          onDurationChange={fixtures ? undefined : setDuration}
        />
      </View>

      <View style={gutters}>
        <View style={styles.contest}>
          <View accessible accessibilityLabel={`Premiu: ${campaign.reward}`} style={styles.reward}>
            <View style={styles.ticket}><Icon name="ticket" color={posterGreen} size={23} weight="semibold" /></View>
            <Text style={styles.prize}>{rewardParts?.[1] ?? campaign.reward}</Text>
            {rewardParts && <Text style={styles.prizeDetail}>{rewardParts[2]}</Text>}
          </View>
          <Text style={styles.description}>
            {fixtures
              ? "Cum arată drumul tău pe piesa asta?"
              : "Piesa și versurile ei, peste o filmare de-a ta."}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Fă-ți clipul"
            accessibilityHint={captureRange ? "Deschide invitația. Filmarea durează între 3 și 8 secunde." : "Deschide invitația."}
            onPress={() => {
              preview.current?.pause();
              onOpen();
            }}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <Icon name="video" size={19} color="#0b0d0a" weight="semibold" />
            <Text style={styles.actionLabel}>Fă-ți clipul</Text>
            {captureRange && <Text style={styles.actionDetail}>{captureRange}</Text>}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  poster: { flexGrow: 1 },
  artwork: { position: "absolute", top: 0, left: 0, right: 0 },
  artworkFill: { ...StyleSheet.absoluteFill, borderRadius: 0, borderWidth: 0, backgroundColor: posterInk },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  circle: {
    width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: "#ffffff48",
    backgroundColor: "#15151663", alignItems: "center", justifyContent: "center",
  },
  pressed: { opacity: 0.72 },
  stamp: { flex: 1, color: white, textAlign: "center", fontSize: 11, fontWeight: "900", letterSpacing: 1.5 },
  slash: { color: posterGreen },
  credit: {
    position: "absolute", color: white, backgroundColor: "#0c0c0dbe",
    fontSize: 10, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 4, overflow: "hidden",
  },
  shareError: { color: white, fontSize: 13, alignSelf: "center", margin: 8, padding: 6, backgroundColor: posterInk },
  identity: { paddingBottom: 8 },
  overline: {
    color: posterGreen, fontFamily: "Menlo", fontWeight: "700",
    fontSize: 11, letterSpacing: 0.55, marginBottom: 9,
  },
  title: { color: white, fontWeight: "900", letterSpacing: -2.6, marginBottom: 6 },
  artist: { color: white, fontSize: 19, fontWeight: "600", letterSpacing: -0.35, marginBottom: 5 },
  contest: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "#ffffff55", paddingTop: 16 },
  reward: { flexDirection: "row", alignItems: "center", gap: 10 },
  ticket: { transform: [{ rotate: "-12deg" }] },
  prize: { color: white, flex: 1, fontSize: 18, fontWeight: "700", letterSpacing: -0.45 },
  prizeDetail: { color: muted, fontSize: 14 },
  description: { color: muted, fontSize: 16, lineHeight: 21, marginTop: 9 },
  action: {
    flexDirection: "row", alignItems: "center", gap: 10, minHeight: 58,
    marginTop: 17, paddingHorizontal: 19, paddingVertical: 10,
    backgroundColor: posterGreen, borderRadius: 12, borderCurve: "continuous",
  },
  actionLabel: { flex: 1, color: "#0b0d0a", fontSize: 19, fontWeight: "800", letterSpacing: -0.35 },
  actionDetail: { color: "#0b0d0a", fontFamily: "Menlo", fontWeight: "700", fontSize: 13 },
});
