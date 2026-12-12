import { useState, type ReactNode } from "react";
import { useRouter } from "expo-router";
import { LayoutAnimation, Pressable, StyleSheet, Text, View } from "react-native";

import type { CampaignListItem } from "@/api/types";
import {
  extraFestivalAnnouncement,
  festivalAnnouncements,
  festivalFaq,
  type FestivalAnnouncement,
} from "@/host/brand";
import { CampaignPoster, CampaignTag } from "@/host/campaign-card";
import { AnnouncementArt, ContestArt, artFrame } from "@/host/home-art";
import { HomeSongs } from "@/host/songs";
import { hostColors as colors, hostFonts as fonts, hostGutter } from "@/host/theme";
import { CampaignState, HostButton, hostText } from "@/host/ui";
import { useCampaigns } from "@/host/use-campaigns";
import { formatCampaignEndDate } from "@/lib/format";

function Announcement({ art, date, emoji, headline, summary, action, onPress, summaryLines }: {
  art?: ReactNode;
  date?: string;
  emoji: string;
  headline: string;
  summary: string;
  action: string;
  onPress: () => void;
  summaryLines?: number;
}) {
  const label = [date && `${date}.`, `${headline}.`, summary.replace(" · ", ". "), `${action}.`]
    .filter(Boolean)
    .join(" ");

  return (
    <Pressable
      accessible
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.story, pressed && styles.pressed]}
    >
      {art}
      <View style={styles.storyCopy}>
        {date && <Text style={styles.date}>{date.toLocaleUpperCase("ro-RO")}</Text>}
        <Text style={styles.headline}>{emoji} {headline.toLocaleUpperCase("ro-RO")}</Text>
        <Text numberOfLines={summaryLines} style={styles.summary}>{summary}</Text>
        <Text style={styles.storyLink}>
          {action.toLocaleUpperCase("ro-RO")} <Text style={styles.arrow}>→</Text>
        </Text>
      </View>
    </Pressable>
  );
}

function CampaignAnnouncement({ campaign, attempt, onPress }: {
  campaign: CampaignListItem;
  attempt: number;
  onPress: () => void;
}) {
  const { kit, ends_at, reward } = campaign;

  return (
    <Announcement
      art={
        <View>
          <CampaignPoster
            key={`${attempt}:${kit.poster_url}`}
            url={kit.poster_url}
            style={artFrame}
            placeholder={<ContestArt />}
          />
          <View style={styles.contestTag}>
            <CampaignTag>CONCURS</CampaignTag>
          </View>
        </View>
      }
      date={ends_at ? `Până pe ${formatCampaignEndDate(ends_at)}` : undefined}
      emoji="🎬"
      headline={`Fă-ți clipul pe «${kit.title}»`}
      summary={`${kit.artist} · Premiu: ${reward}. Filmezi un obiect, Seed montează clipul pe piesă.`}
      action="Fă-ți clipul"
      onPress={onPress}
    />
  );
}

function FestivalStory({ story }: { story: FestivalAnnouncement }) {
  const router = useRouter();

  return (
    <Announcement
      art={story.art && <AnnouncementArt art={story.art} />}
      date={story.date}
      emoji={story.emoji}
      headline={story.headline}
      summary={story.summary}
      summaryLines={2}
      action="See more"
      onPress={() => router.push("/anunt")}
    />
  );
}

function FestivalFaq({ reduceMotion }: { reduceMotion: boolean }) {
  const [expandedQuestion, setExpandedQuestion] = useState<string | null>(null);

  return (
    <View style={styles.faq}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>FAQ</Text>
      <View style={styles.faqRows}>
        {festivalFaq.map(({ question, answer }) => {
          const expanded = question === expandedQuestion;

          return (
            <View key={question} style={styles.faqRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={question}
                accessibilityState={{ expanded }}
                onPress={() => {
                  if (!reduceMotion) LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
                  setExpandedQuestion((current) => current === question ? null : question);
                }}
                style={({ pressed }) => [styles.faqTrigger, pressed && styles.pressed]}
              >
                <Text style={styles.question}>{question}</Text>
                <Text accessible={false} style={styles.indicator}>{expanded ? "−" : "+"}</Text>
              </Pressable>
              {expanded && <Text style={styles.answer}>{answer}</Text>}
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function HomeFeed({ reduceMotion }: { reduceMotion: boolean }) {
  const { result, openCampaign } = useCampaigns();
  const [showMore, setShowMore] = useState(false);
  const stories = showMore ? [...festivalAnnouncements, extraFestivalAnnouncement] : festivalAnnouncements;

  return (
    <View style={styles.sheet}>
      <HomeSongs />
      <View style={styles.feed}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>ANNOUNCEMENTS</Text>
        <CampaignState />
        {result.kind === "ready" && result.campaigns.map((campaign) => (
          <View key={campaign.id}>
            <CampaignAnnouncement
              campaign={campaign}
              attempt={result.attempt}
              onPress={() => openCampaign(campaign)}
            />
            <View style={styles.divider} />
          </View>
        ))}
        {stories.map((story, index) => (
          <View key={story.id}>
            <FestivalStory story={story} />
            {index < stories.length - 1 && <View style={styles.divider} />}
          </View>
        ))}
        <HostButton
          label="LOAD MORE"
          disabled={showMore}
          variant={showMore ? "outline" : "filled"}
          onPress={() => setShowMore(true)}
          style={styles.loadMore}
          labelStyle={styles.loadMoreLabel}
        />
      </View>
      <FestivalFaq reduceMotion={reduceMotion} />
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28,
    marginTop: -22, paddingTop: 26, borderTopWidth: 1, borderTopColor: colors.greenBorder,
  },
  feed: { paddingHorizontal: hostGutter, gap: 22 },
  sectionTitle: { ...hostText.heading, fontSize: 25, textAlign: "center", marginBottom: 10 },
  story: { gap: 14 },
  storyCopy: { gap: 10, paddingHorizontal: 2 },
  date: { ...hostText.overline, fontSize: 10, letterSpacing: 1.4 },
  headline: { ...hostText.section, fontSize: 18, lineHeight: 24, letterSpacing: -0.45 },
  summary: { ...hostText.meta, fontSize: 14, lineHeight: 20 },
  storyLink: {
    color: colors.white, fontFamily: fonts.displayBold, fontSize: 10, letterSpacing: 1.25, marginTop: 4,
  },
  arrow: { color: colors.green, fontSize: 16 },
  contestTag: { position: "absolute", top: 12, left: 12 },
  pressed: { opacity: 0.72 },
  divider: { height: 1, backgroundColor: colors.border, marginTop: 22, marginHorizontal: 23 },
  loadMore: { minHeight: 49, borderRadius: 11, marginTop: 20 },
  loadMoreLabel: { fontFamily: fonts.display, fontSize: 15, letterSpacing: 1.2 },
  faq: {
    borderTopLeftRadius: 20, borderTopRightRadius: 20, borderTopWidth: 1, borderTopColor: colors.green,
    backgroundColor: colors.background, marginTop: 26, paddingTop: 46, paddingHorizontal: hostGutter, gap: 17,
  },
  faqRows: { gap: 12 },
  faqRow: { borderWidth: 1, borderColor: colors.border, borderRadius: 13, backgroundColor: colors.panel },
  faqTrigger: {
    minHeight: 51, flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 15, paddingVertical: 11, gap: 12,
  },
  question: { ...hostText.body, flex: 1, fontFamily: fonts.label, fontSize: 15 },
  indicator: { color: colors.green, fontFamily: fonts.display, fontSize: 17 },
  answer: { ...hostText.meta, fontSize: 15, lineHeight: 21, paddingHorizontal: 15, paddingBottom: 15 },
});
