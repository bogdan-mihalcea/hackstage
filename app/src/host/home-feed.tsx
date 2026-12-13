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
import { CampaignPoster } from "@/host/campaign-card";
import { AnnouncementArt, ContestArt, artFrame, posterColors, posterText } from "@/host/home-art";
import { HomeSongs } from "@/host/songs";
import { hostGutter } from "@/host/theme";
import { CampaignState, HostButton } from "@/host/ui";
import { useCampaigns } from "@/host/use-campaigns";
import { formatCampaignEndDate } from "@/lib/format";

function Announcement({ art, aiArtwork, date, emoji, headline, summary, action, onPress, summaryLines }: {
  art?: ReactNode;
  aiArtwork?: boolean;
  date?: string;
  emoji: string;
  headline: string;
  summary: string;
  action: string;
  onPress: () => void;
  summaryLines?: number;
}) {
  const label = [date && `${date}.`, `${headline}.`, summary.replace(" · ", ". "), aiArtwork && "Imagine generată cu AI.", `${action}.`]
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
          <Text style={styles.contestTag}>CONCURS</Text>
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
  const kind = story.art?.kind;
  const hasArtwork = kind === "artist" || kind === "community";

  return (
    <Announcement
      art={hasArtwork && <AnnouncementArt kind={kind} />}
      aiArtwork={hasArtwork}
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
      <View>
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
          variant="outline"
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
  sheet: { backgroundColor: posterColors.ink, paddingTop: 8 },
  feed: { paddingHorizontal: hostGutter, gap: 22 },
  sectionTitle: { ...posterText.title, fontSize: 28, marginBottom: 4 },
  story: { gap: 12, minHeight: 44 },
  storyCopy: { gap: 8 },
  date: { ...posterText.label, color: posterColors.muted },
  headline: { ...posterText.title, fontSize: 22, letterSpacing: -0.6 },
  summary: { color: posterColors.muted, fontSize: 14, lineHeight: 20 },
  storyLink: { ...posterText.label, marginTop: 4 },
  arrow: { fontSize: 16 },
  contestTag: {
    ...posterText.label, color: posterColors.green,
    position: "absolute", top: 10, left: 10, maxWidth: "90%",
    backgroundColor: posterColors.ink, borderRadius: 4, overflow: "hidden",
    paddingHorizontal: 7, paddingVertical: 4,
  },
  pressed: { opacity: 0.72 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: posterColors.edge, marginTop: 22 },
  loadMore: { minHeight: 49, borderRadius: 11, marginTop: 10, backgroundColor: posterColors.panel, borderWidth: 0 },
  loadMoreLabel: { fontFamily: "System", ...posterText.label },
  faq: {
    marginTop: 36, paddingHorizontal: hostGutter, gap: 12,
  },
  faqRow: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: posterColors.edge },
  faqTrigger: {
    minHeight: 51, flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingVertical: 11, gap: 12,
  },
  question: { color: posterColors.paper, flex: 1, fontWeight: "600", fontSize: 15 },
  indicator: { color: posterColors.muted, fontWeight: "700", fontSize: 17 },
  answer: { color: posterColors.muted, fontSize: 15, lineHeight: 21, paddingBottom: 15 },
});
