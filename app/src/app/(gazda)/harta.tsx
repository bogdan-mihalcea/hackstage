import { StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { stages, type Stage } from "@/host/brand";
import { hostColors as colors, hostFonts as fonts } from "@/host/theme";
import { HostScreen, hostText } from "@/host/ui";

const stageIds = Object.keys(stages) as Stage[];

export default function MapScreen() {
  return (
    <HostScreen scroll={false} contentStyle={styles.content}>
      <Text accessibilityRole="header" style={hostText.heading}>Hartă · simulare</Text>
      <View style={styles.map}>
        <View style={styles.sea}>
          <View style={styles.wave} />
          <View style={[styles.wave, styles.lowerWave]} />
          <Text style={styles.seaLabel}>MARE</Text>
        </View>
        <View style={styles.beach}>
          <Text style={styles.beachLabel}>PLAJĂ</Text>
          <View style={styles.path} />
          {stageIds.map((stage) => (
            <View key={stage} style={[styles.stage, styles[stage]]}>
              <Icon name="music.note" size={19} color={colors.darkInk} />
              <Text style={styles.stageLabel}>{stages[stage].name}</Text>
            </View>
          ))}
          <View style={styles.entrance}>
            <Icon name="arrow.up" size={15} color={colors.white} />
            <Text style={styles.entranceLabel}>Intrare</Text>
          </View>
        </View>
      </View>
    </HostScreen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12 },
  map: { flex: 1, overflow: "hidden", borderRadius: 20, borderWidth: 1, borderColor: colors.border },
  sea: { flex: 1, justifyContent: "center", backgroundColor: colors.sea, overflow: "hidden" },
  wave: {
    position: "absolute", width: "130%", left: "-15%", height: "55%", bottom: "-36%",
    borderRadius: 100, backgroundColor: colors.shallows, transform: [{ rotate: "-5deg" }],
  },
  lowerWave: { bottom: "-47%", backgroundColor: colors.sand },
  seaLabel: { ...hostText.overline, color: colors.white, marginHorizontal: 18 },
  beach: { flex: 3, backgroundColor: colors.sand, overflow: "hidden", padding: 12 },
  beachLabel: { ...hostText.overline, color: colors.darkInk, alignSelf: "flex-end", opacity: 0.72 },
  path: { position: "absolute", width: 0, top: "8%", bottom: "8%", left: "50%", borderLeftWidth: 2, borderStyle: "dashed", borderColor: colors.darkInk, opacity: 0.45 },
  stage: {
    position: "absolute",
    borderWidth: 1,
    borderColor: colors.darkInk,
    borderRadius: 12,
    width: "41%",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    padding: 9,
  },
  mare: { top: "9%", left: "8%", backgroundColor: colors.green },
  val: { top: "36%", right: "8%", backgroundColor: colors.magenta },
  nisip: { top: "62%", left: "8%", backgroundColor: colors.paleGreen },
  stageLabel: { color: colors.darkInk, fontFamily: fonts.displayBold, fontSize: 12, flexShrink: 1 },
  entrance: {
    position: "absolute",
    bottom: 10,
    alignSelf: "center",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.darkInk,
    borderRadius: 28,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  entranceLabel: { color: colors.white, fontFamily: fonts.displayBold, fontSize: 12 },
});
