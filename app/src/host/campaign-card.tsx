import { useEffect, useState, type ReactNode } from "react";
import { Image, type ImageSource } from "expo-image";
import { StyleSheet, Text, View, type ViewStyle } from "react-native";

import { mediaHeaders } from "@/api/http";
import type { CampaignListItem } from "@/api/types";
import { Icon } from "@/components/Icon";
import { hostColors as colors, hostFonts as fonts } from "@/host/theme";
import { HostButton, hostText } from "@/host/ui";
import { useCampaigns } from "@/host/use-campaigns";
import { formatCampaignEndDate } from "@/lib/format";

export function CampaignPoster({ url, style, placeholder }: {
  url: string | null;
  style: ViewStyle;
  placeholder?: ReactNode;
}) {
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
    <View style={[styles.poster, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {placeholder ?? (
        <>
          <View style={styles.posterRing} />
          <Icon name="play.rectangle.fill" color={colors.green} size={28} />
        </>
      )}
      {source && (
        <Image
          accessible={false}
          contentFit="cover"
          onError={() => setSource(null)}
          source={source}
          style={StyleSheet.absoluteFill}
        />
      )}
    </View>
  );
}

export function CampaignTag({ children }: { children: string }) {
  return <Text style={styles.tag}>{children}</Text>;
}

export function CampaignCard({ campaign, attempt, featured = false }: {
  campaign: CampaignListItem;
  attempt: number;
  featured?: boolean;
}) {
  const { openCampaign } = useCampaigns();
  const { kit } = campaign;

  return (
    <View style={styles.card}>
      <View style={styles.cardDetails}>
        <CampaignPoster key={`${attempt}:${kit.poster_url}`} url={kit.poster_url} style={styles.cardPoster} />
        <View style={styles.cardCopy}>
          <CampaignTag>{featured ? "CONCURS" : "PREMIU"}</CampaignTag>
          <Text accessibilityRole="header" style={styles.cardTitle}>{campaign.title}</Text>
          {!featured && <Text style={hostText.meta}>{kit.artist} · {kit.title}</Text>}
          <Text style={hostText.body}>Premiu: {campaign.reward}</Text>
          {campaign.ends_at && <Text style={hostText.meta}>Până pe {formatCampaignEndDate(campaign.ends_at)}</Text>}
        </View>
      </View>
      {campaign.entry_open ? (
        <HostButton
          accessibilityLabel={`Fă-ți clipul pentru campania ${campaign.title}.`}
          label="Fă-ți clipul"
          icon="arrow.up.right"
          onPress={() => openCampaign(campaign)}
          variant="outline"
        />
      ) : (
        <Text style={hostText.meta}>Înscrierile s-au încheiat.</Text>
      )}
      {!featured && <Text style={styles.credit}>Clipurile se fac cu Seed</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  poster: {
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.raised,
  },
  posterRing: {
    position: "absolute",
    width: "145%",
    aspectRatio: 1,
    borderRadius: 120,
    borderWidth: 12,
    borderColor: colors.greenBorder,
    transform: [{ translateY: 28 }],
  },
  tag: {
    alignSelf: "flex-start",
    overflow: "hidden",
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 4,
    color: colors.darkInk,
    backgroundColor: colors.green,
    fontFamily: fonts.displayBold,
    fontSize: 9,
    letterSpacing: 0.6,
  },
  card: {
    backgroundColor: colors.panel,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    padding: 12,
    gap: 12,
  },
  cardDetails: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  cardPoster: { width: 82, aspectRatio: 9 / 16, borderRadius: 12 },
  cardCopy: { flex: 1, gap: 6 },
  cardTitle: { ...hostText.section, fontSize: 18 },
  credit: { ...hostText.meta, textAlign: "center" },
});
