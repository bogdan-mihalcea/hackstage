import { useEffect, useState } from "react";
import { useIsFocused, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";

import { Icon } from "@/components/Icon";
import { festival } from "@/host/brand";
import { HomeContestBanner } from "@/host/contest-banner";
import { HeroArt, posterColors, posterText } from "@/host/home-art";
import { HomeFeed } from "@/host/home-feed";
import { HomeTicker } from "@/host/home-ticker";
import { hostGutter } from "@/host/theme";
import { HostButton, HostScreen } from "@/host/ui";
import { useReduceMotion } from "@/host/use-reduce-motion";

const startsAt = Date.parse(festival.startsAt);

function timeLabel(value: number, singular: string, plural: string) {
  if (value === 1) return singular;
  const needsDe = value % 100 >= 20 || (value >= 100 && value % 100 === 0);
  return `${value}${needsDe ? " de" : ""} ${plural}`;
}

function Countdown() {
  const focused = useIsFocused();
  const [time, setTime] = useState(Date.now);
  useEffect(() => {
    if (!focused) return;
    setTime(Date.now());
    const timer = setInterval(() => setTime(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, [focused]);

  const seconds = Math.max(0, Math.ceil((startsAt - time) / 1_000));
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor(seconds / 3_600) % 24;
  const minutes = Math.floor(seconds / 60) % 60;
  const remainder = seconds % 60;
  const parts = [
    { label: "DAYS", value: days },
    { label: "HRS", value: hours },
    { label: "MIN", value: minutes },
    { label: "SEC", value: remainder },
  ];
  const countdownLabel = `Până la festival mai sunt ${timeLabel(days, "o zi", "zile")}, ` +
    `${timeLabel(hours, "o oră", "ore")}, ${timeLabel(minutes, "un minut", "minute")} ` +
    `și ${timeLabel(remainder, "o secundă", "secunde")}.`;

  return (
    <View
      accessible
      accessibilityLabel={countdownLabel}
      accessibilityLiveRegion="none"
      style={styles.countdown}
    >
      <Text style={styles.countdownLabel}>TIME LEFT UNTIL {festival.fallbackName.toUpperCase()}</Text>
      <View style={styles.countdownRow}>
        {parts.map(({ label, value }) => (
          <View key={label} style={styles.timeBox}>
            <Text adjustsFontSizeToFit numberOfLines={1} style={styles.digits}>{String(value).padStart(2, "0")}</Text>
            <Text style={styles.unit}>{label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const focused = useIsFocused();
  const reduceMotion = useReduceMotion();
  const { width } = useWindowDimensions();
  const titleSize = Math.min(64, (width - hostGutter * 2) / 5.4);

  return (
    <HostScreen
      contentStyle={styles.content}
      fixedHeader={(
        <>
          <HomeTicker reduceMotion={reduceMotion} />
          {focused && <HomeContestBanner reduceMotion={reduceMotion} />}
        </>
      )}
      backgroundColor={posterColors.ink}
      refreshable
    >
      {focused && <StatusBar style="light" />}
      <View style={styles.hero}>
        <HeroArt />
        <View style={styles.utilities}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clipurile mele"
            onPress={() => router.push("/fan/clipuri")}
            style={({ pressed }) => [styles.clips, pressed && styles.pressed]}
          >
            <Text style={styles.clipsLabel}>MY CLIPS</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Setări demo"
            onPress={() => router.push("/setari")}
            style={({ pressed }) => [styles.gear, pressed && styles.pressed]}
          >
            <Icon name="gearshape" size={18} color={posterColors.paper} />
          </Pressable>
        </View>
        <View style={styles.identity}>
          <Text style={styles.dateText}>
            {festival.dates.toLocaleUpperCase("ro-RO")} · {festival.location.toLocaleUpperCase("ro-RO")}
          </Text>
          <Text
            accessibilityRole="header"
            accessibilityLabel={festival.fallbackName}
            numberOfLines={2}
            adjustsFontSizeToFit
            style={[styles.wordmark, { fontSize: titleSize, lineHeight: titleSize * 0.9 }]}
          >
            {festival.fallbackName.replace(" ", "\n").toUpperCase()}
          </Text>
          <Text style={styles.tagline}>{festival.tagline}</Text>
          <Text style={posterText.credit}>Simulare · aplicația unui partener · Imagine generată cu AI</Text>
        </View>
        <Countdown />
        <View style={styles.actions}>
          <HostButton
            label="WIN TICKETS"
            onPress={() => router.navigate("/(gazda)/descopera")}
            style={styles.primary}
            labelStyle={styles.primaryLabel}
          />
          <View style={styles.secondary}>
            <HostButton label="SCAN QR" onPress={() => router.push("/fan")} variant="outline" style={styles.half} labelStyle={styles.secondaryLabel} />
            <HostButton label="LINE-UP" onPress={() => router.navigate("/(gazda)/lineup")} variant="outline" style={styles.half} labelStyle={styles.secondaryLabel} />
          </View>
        </View>
      </View>
      <HomeFeed reduceMotion={reduceMotion} />
    </HostScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 0, paddingHorizontal: 0, gap: 0 },
  hero: {
    overflow: "hidden", backgroundColor: posterColors.ink, gap: 13,
    paddingHorizontal: hostGutter, paddingTop: 4, paddingBottom: 12,
  },
  utilities: { flexDirection: "row", justifyContent: "flex-end", gap: 8 },
  clips: {
    flexShrink: 1, minHeight: 44, justifyContent: "center", paddingHorizontal: 14, paddingVertical: 6,
    borderRadius: 22, backgroundColor: "#0c0c0dbb",
  },
  clipsLabel: { ...posterText.label, fontSize: 12 },
  gear: {
    width: 44, height: 44, borderRadius: 22, backgroundColor: "#0c0c0dbb",
    justifyContent: "center", alignItems: "center",
  },
  pressed: { opacity: 0.6 },
  identity: { paddingTop: 100, gap: 5 },
  dateText: { ...posterText.label, color: posterColors.green },
  wordmark: {
    ...posterText.title, letterSpacing: -2.7, marginTop: 3,
  },
  tagline: { color: posterColors.paper, fontSize: 17, fontWeight: "600", marginBottom: 2 },
  countdown: { width: "100%", maxWidth: 400, gap: 8, alignSelf: "flex-start" },
  countdownLabel: { ...posterText.label, color: posterColors.muted },
  countdownRow: { flexDirection: "row", gap: 4 },
  timeBox: {
    flex: 1,
    minWidth: 0,
    paddingRight: 4,
  },
  digits: { ...posterText.title, fontVariant: ["tabular-nums"], fontSize: 26 },
  unit: { ...posterText.label, color: posterColors.muted },
  actions: { gap: 8, width: "100%", maxWidth: 400, alignSelf: "flex-start" },
  primary: { minHeight: 51, borderRadius: 12, borderWidth: 0, backgroundColor: posterColors.green },
  primaryLabel: { fontFamily: "System", fontWeight: "900", fontSize: 16, color: posterColors.ink },
  secondary: { flexDirection: "row", gap: 8 },
  half: { flex: 1, borderRadius: 11, borderWidth: 0, backgroundColor: posterColors.panel },
  secondaryLabel: { fontFamily: "System", ...posterText.label, fontSize: 12 },
});
