import { useEffect, useState } from "react";
import { useIsFocused, useRouter } from "expo-router";
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { festival } from "@/host/brand";
import { HeroArt } from "@/host/home-art";
import { HomeFeed } from "@/host/home-feed";
import { HomeTicker } from "@/host/home-ticker";
import { hostColors as colors, hostFonts as fonts, hostGutter } from "@/host/theme";
import { HostButton, HostScreen, hostText } from "@/host/ui";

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
    { label: "ZILE", value: days },
    { label: "ORE", value: hours },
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
      <Text style={styles.countdownLabel}>PÂNĂ ÎNCEPE FESTIVALUL</Text>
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
  const [reduceMotion, setReduceMotion] = useState(true);

  useEffect(() => {
    let active = true;
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (enabled) => {
      active = false;
      setReduceMotion(enabled);
    });
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => { if (active) setReduceMotion(enabled); })
      .catch(() => undefined);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return (
    <HostScreen contentStyle={styles.content} fixedHeader={<HomeTicker reduceMotion={reduceMotion} />} refreshable>
      <View style={styles.hero}>
        <HeroArt />
        <View style={styles.heroTop}>
          <View style={styles.dates}>
            <Text style={hostText.overline}>{festival.dates.toLocaleUpperCase("ro-RO")}</Text>
            <Text style={hostText.meta}>{festival.location}</Text>
          </View>
          <Text style={styles.tagline}>{festival.tagline.toLocaleUpperCase("ro-RO")}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Setări demo"
            onPress={() => router.push("/setari")}
            style={({ pressed }) => [styles.gear, pressed && styles.pressed]}
          >
            <Icon name="gearshape" size={18} color={colors.muted} />
          </Pressable>
        </View>
        <View style={styles.identity}>
          <Text accessibilityRole="header" adjustsFontSizeToFit numberOfLines={2} style={styles.wordmark}>
            {festival.fallbackName.toLocaleUpperCase("ro-RO")}
          </Text>
          <Text style={styles.simulation}>Simulare · aplicația unui partener</Text>
        </View>
        <View style={styles.actions}>
          <Countdown />
          <HostButton
            label="CAMPANII CU PREMII"
            icon="arrow.up.right"
            onPress={() => router.navigate("/(gazda)/descopera")}
            style={styles.primary}
          />
          <View style={styles.secondary}>
            <HostButton
              label="SCANEAZĂ QR"
              icon="qrcode.viewfinder"
              onPress={() => router.push("/fan")}
              variant="outline"
              style={styles.half}
            />
            <HostButton
              label="LINE-UP"
              icon="music.note.list"
              onPress={() => router.navigate("/(gazda)/lineup")}
              variant="outline"
              style={styles.half}
            />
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
    overflow: "hidden", backgroundColor: colors.darkInk, minHeight: 535, gap: 18,
    paddingHorizontal: hostGutter, paddingTop: 20, paddingBottom: 50,
  },
  heroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  dates: { flex: 1.15, gap: 3 },
  gear: {
    width: 44, height: 44, justifyContent: "center", alignItems: "center",
    borderRadius: 22, borderWidth: 1, borderColor: colors.greenBorder, backgroundColor: colors.darkInk,
  },
  pressed: { opacity: 0.6 },
  identity: { flexGrow: 1, minHeight: 208, gap: 15, alignItems: "center", justifyContent: "center" },
  wordmark: {
    color: colors.white,
    fontFamily: fonts.display,
    fontSize: 76,
    letterSpacing: -4,
    lineHeight: 70,
    textAlign: "center",
    width: "100%",
    maxWidth: 350,
    textShadowColor: colors.darkInk,
    textShadowOffset: { width: 0, height: 3 },
    textShadowRadius: 8,
  },
  tagline: { ...hostText.overline, flex: 1, color: colors.magenta, letterSpacing: 0.8, textAlign: "right" },
  simulation: {
    ...hostText.meta,
    textAlign: "center",
    backgroundColor: colors.panel,
    overflow: "hidden",
    borderRadius: 20,
    borderColor: colors.border,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  countdown: { gap: 7, marginBottom: 7 },
  countdownLabel: { ...hostText.overline, color: colors.muted, fontSize: 11, textAlign: "center" },
  countdownRow: { flexDirection: "row", gap: 7 },
  timeBox: {
    flex: 1,
    minHeight: 54,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.panel,
    borderColor: colors.greenBorder,
    borderWidth: 1,
    borderRadius: 12,
    padding: 6,
  },
  digits: { color: colors.green, fontFamily: fonts.display, fontVariant: ["tabular-nums"], fontSize: 26 },
  unit: { ...hostText.overline, color: colors.muted, fontSize: 10 },
  actions: { gap: 8, width: "100%", maxWidth: 330, alignSelf: "center" },
  primary: { minHeight: 53, borderRadius: 15 },
  secondary: { flexDirection: "row", gap: 8 },
  half: { flex: 1, borderRadius: 13, backgroundColor: colors.darkInk },
});
