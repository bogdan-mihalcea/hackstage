import { useEffect, useState } from "react";
import { useIsFocused, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { festival } from "@/host/brand";
import { CampaignCard } from "@/host/campaign-card";
import { hostColors as colors, hostFonts as fonts, hostGutter } from "@/host/theme";
import { CampaignState, HostButton, HostScreen, hostText } from "@/host/ui";
import { useCampaigns } from "@/host/use-campaigns";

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
  const { result } = useCampaigns();
  const featured = result.kind === "ready" ? result.campaigns[0] : undefined;
  const partnerName = featured?.partner_name ?? festival.fallbackName;

  return (
    <HostScreen contentStyle={styles.content} refreshable>
      <Text style={styles.ticker}>{festival.ticker}</Text>
      <View style={styles.hero}>
        <View style={styles.outerRing} />
        <View style={styles.innerRing} />
        <View style={styles.heroTop}>
          <View style={styles.dates}>
            <Text style={hostText.overline}>{festival.dates.toLocaleUpperCase("ro-RO")}</Text>
            <Text style={hostText.meta}>{festival.location}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Setări demo"
            onPress={() => router.push("/setari")}
            style={({ pressed }) => [styles.gear, pressed && styles.pressed]}
          >
            <Icon name="gearshape" size={18} color={colors.muted} />
          </Pressable>
        </View>
        <Text accessibilityRole="header" style={styles.wordmark}>{partnerName.toLocaleUpperCase("ro-RO")}</Text>
        <Text style={styles.tagline}>{festival.tagline.toLocaleUpperCase("ro-RO")}</Text>
        <Text style={styles.simulation}>Simulare · aplicația unui partener</Text>
      </View>
      <Countdown />
      <View style={styles.actions}>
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
      <View style={styles.announcements}>
        <Text accessibilityRole="header" style={hostText.section}>ANUNȚURI</Text>
        <CampaignState />
        {result.kind === "ready" && featured && (
          <CampaignCard campaign={featured} attempt={result.attempt} featured />
        )}
      </View>
    </HostScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 0, gap: 16 },
  ticker: {
    backgroundColor: colors.green,
    color: colors.darkInk,
    fontFamily: fonts.display,
    fontSize: 11,
    textAlign: "center",
    paddingVertical: 7,
    paddingHorizontal: 6,
    marginHorizontal: -hostGutter,
  },
  hero: { overflow: "hidden", paddingBottom: 8, gap: 7 },
  heroTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  dates: { flex: 1, gap: 3 },
  outerRing: {
    position: "absolute",
    width: "68%",
    aspectRatio: 1,
    right: -40,
    top: 8,
    borderColor: colors.greenBorder,
    borderWidth: 1,
    borderRadius: 300,
    opacity: 0.45,
  },
  innerRing: {
    position: "absolute",
    width: "54%",
    aspectRatio: 1,
    right: -16,
    top: 32,
    borderColor: colors.greenBorder,
    borderWidth: 1,
    borderRadius: 260,
    opacity: 0.45,
  },
  gear: { width: 44, height: 44, justifyContent: "center", alignItems: "center" },
  pressed: { opacity: 0.6 },
  wordmark: {
    color: colors.white,
    fontFamily: fonts.display,
    fontSize: 69,
    letterSpacing: -3.2,
    lineHeight: 65,
  },
  tagline: { ...hostText.overline, color: colors.magenta, letterSpacing: 1.2 },
  simulation: {
    ...hostText.meta,
    alignSelf: "flex-start",
    borderRadius: 20,
    borderColor: colors.border,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginTop: 4,
  },
  countdown: { gap: 7 },
  countdownLabel: { ...hostText.overline, color: colors.muted, fontSize: 11 },
  countdownRow: { flexDirection: "row", gap: 7 },
  timeBox: {
    flex: 1,
    minHeight: 65,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.panel,
    borderColor: colors.greenBorder,
    borderWidth: 1,
    borderRadius: 12,
    padding: 6,
  },
  digits: { color: colors.green, fontFamily: fonts.display, fontVariant: ["tabular-nums"], fontSize: 31 },
  unit: { ...hostText.overline, color: colors.muted, fontSize: 10 },
  actions: { gap: 8 },
  primary: { minHeight: 52 },
  secondary: { flexDirection: "row", gap: 8 },
  half: { flex: 1 },
  announcements: { gap: 10, paddingTop: 6 },
});
