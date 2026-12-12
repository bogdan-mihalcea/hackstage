import { useEffect, useState } from "react";
import { useIsFocused, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { festival } from "@/host/brand";
import { HomeContestBanner } from "@/host/contest-banner";
import { HeroArt } from "@/host/home-art";
import { HomeFeed } from "@/host/home-feed";
import { HomeTicker } from "@/host/home-ticker";
import { hostColors as colors, hostFonts as fonts, hostGutter } from "@/host/theme";
import { HostButton, HostScreen, hostText } from "@/host/ui";
import { useReduceMotion } from "@/host/use-reduce-motion";

const startsAt = Date.parse(festival.startsAt);
const [taglineLead, ...taglineDetail] = festival.tagline.toLocaleUpperCase("ro-RO").split(" ");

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

  return (
    <HostScreen
      contentStyle={styles.content}
      fixedHeader={(
        <>
          <HomeTicker reduceMotion={reduceMotion} />
          {focused && <HomeContestBanner reduceMotion={reduceMotion} />}
        </>
      )}
      safeAreaColor={colors.green}
      refreshable
    >
      {focused && <StatusBar style="dark" />}
      <View style={styles.hero}>
        <HeroArt />
        <View style={styles.heroTop}>
          <View style={styles.dates}>
            <View style={styles.dateLine}>
              <View style={styles.dateDot} />
              <Text style={styles.dateText}>{festival.dates.toLocaleUpperCase("ro-RO")}</Text>
            </View>
            <Text style={styles.location}>{festival.location.toLocaleUpperCase("ro-RO")}</Text>
          </View>
          <View style={styles.tagline}>
            <Text style={styles.taglineLead}>{taglineLead}</Text>
            <Text style={[styles.location, styles.taglineDetail]}>{taglineDetail.join(" ")}</Text>
          </View>
        </View>
        <View style={styles.identity}>
          <View style={styles.mark}>
            <Text accessibilityRole="header" accessibilityLabel={festival.fallbackName} style={styles.wordmark}>
              {festival.fallbackName.replace(" ", "\n").toUpperCase()}
            </Text>
            <View style={styles.markEdge} />
          </View>
          <Text style={styles.simulation}>Simulare · aplicația unui partener</Text>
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
            <HostButton label="SCAN QR" onPress={() => router.push("/fan")} variant="outline" style={styles.half} />
            <HostButton label="LINE-UP" onPress={() => router.navigate("/(gazda)/lineup")} variant="outline" style={styles.half} />
          </View>
        </View>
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
            <Icon name="gearshape" size={16} color={colors.white} />
          </Pressable>
        </View>
      </View>
      <HomeFeed reduceMotion={reduceMotion} />
    </HostScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 0, paddingHorizontal: 0, gap: 0 },
  hero: {
    overflow: "hidden", backgroundColor: colors.darkInk, minHeight: 533, gap: 20,
    paddingHorizontal: hostGutter, paddingTop: 54, paddingBottom: 43,
  },
  heroTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  dates: { flex: 1, gap: 4 },
  dateLine: { flexDirection: "row", alignItems: "center", gap: 8 },
  dateDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.green },
  dateText: { ...hostText.overline, fontSize: 13, letterSpacing: 0.1, flexShrink: 1 },
  location: { ...hostText.meta, color: "#C9C4C8", fontSize: 10, letterSpacing: 1.7, fontFamily: fonts.label },
  tagline: { alignItems: "flex-end", gap: 4, flexShrink: 1 },
  taglineLead: { ...hostText.overline, color: colors.magenta, fontSize: 13, textAlign: "right" },
  taglineDetail: { textAlign: "right" },
  utilities: { position: "absolute", right: hostGutter, top: 4, flexDirection: "row" },
  clips: { minHeight: 44, justifyContent: "center", paddingHorizontal: 8 },
  clipsLabel: { ...hostText.overline, fontSize: 12, color: colors.white },
  gear: {
    width: 44, height: 44,
    justifyContent: "center", alignItems: "flex-end", paddingRight: 2,
  },
  pressed: { opacity: 0.6 },
  identity: { flexGrow: 1, minHeight: 161, gap: 18, alignItems: "center", justifyContent: "center" },
  mark: {
    backgroundColor: colors.green, paddingLeft: 21, paddingRight: 36, paddingVertical: 10,
    borderTopLeftRadius: 32, borderBottomRightRadius: 32, borderTopRightRadius: 7, borderBottomLeftRadius: 7,
    transform: [{ rotate: "-6deg" }],
  },
  markEdge: { position: "absolute", width: 3, top: 13, bottom: 24, right: 16, backgroundColor: colors.darkInk, borderRadius: 2 },
  wordmark: {
    color: colors.darkInk,
    fontFamily: fonts.display,
    fontSize: 30,
    letterSpacing: -1.5,
    lineHeight: 32,
  },
  simulation: {
    ...hostText.meta,
    textAlign: "center",
    backgroundColor: colors.panel,
    overflow: "hidden",
    borderRadius: 20,
    borderColor: colors.border,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
    fontSize: 11,
  },
  countdown: { gap: 10, width: "100%", maxWidth: 302, alignSelf: "center" },
  countdownLabel: { ...hostText.overline, color: colors.white, fontSize: 10, letterSpacing: 1.5, textAlign: "center" },
  countdownRow: { flexDirection: "row", gap: 8 },
  timeBox: {
    flex: 1,
    minHeight: 64,
    gap: 2,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#111715ED",
    borderColor: colors.greenBorder,
    borderWidth: 1,
    borderRadius: 12,
    padding: 6,
  },
  digits: { color: colors.green, fontFamily: fonts.display, fontVariant: ["tabular-nums"], fontSize: 24 },
  unit: { ...hostText.overline, color: colors.muted, fontSize: 9 },
  actions: { gap: 9, width: "100%", maxWidth: 228, alignSelf: "center" },
  primary: { minHeight: 51, borderRadius: 12 },
  primaryLabel: { fontFamily: fonts.display, fontSize: 16, letterSpacing: 0.9 },
  secondary: { flexDirection: "row", gap: 8 },
  half: { flex: 1, borderRadius: 11, backgroundColor: "#070A0CCE" },
});
