import { Image } from "expo-image";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

export const posterColors = {
  ink: "#0c0c0d",
  panel: "#1c1c1e",
  edge: "#333335",
  paper: "#fafaf7",
  muted: "#b9b9ba",
  green: "#42ff30",
} as const;

export const posterText = StyleSheet.create({
  title: {
    color: posterColors.paper,
    fontWeight: "900",
    letterSpacing: -1.2,
  },
  label: {
    color: posterColors.paper,
    fontWeight: "700",
    fontSize: 11,
    letterSpacing: 0.8,
  },
  credit: {
    color: posterColors.muted,
    fontSize: 11,
  },
});

export const festivalCrowd = require("@/assets/festival/festival-crowd.webp");

export function HeroArt() {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={styles.hero}
    >
      <Image
        accessible={false}
        source={festivalCrowd}
        contentFit="cover"
        contentPosition={{ left: "58%" }}
        style={StyleSheet.absoluteFill}
      />
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="crowdFade" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor="#160d0a" stopOpacity={0.45} />
            <Stop offset="20%" stopColor="#160d0a" stopOpacity={0} />
            <Stop offset="34%" stopColor="#160d0a" stopOpacity={0} />
            <Stop offset="52%" stopColor={posterColors.ink} stopOpacity={0.68} />
            <Stop offset="93%" stopColor={posterColors.ink} />
            <Stop offset="100%" stopColor={posterColors.ink} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#crowdFade)" />
      </Svg>
    </View>
  );
}

export function ContestArt() {
  return (
    <View style={StyleSheet.absoluteFill}>
      <Image accessible={false} source={festivalCrowd} contentFit="cover" style={StyleSheet.absoluteFill} />
      <Text style={styles.imageCredit}>Imagine generată cu AI</Text>
    </View>
  );
}

export function AnnouncementArt({ kind }: { kind: "artist" | "community" }) {
  return (
    <View style={styles.announcement}>
      <Image
        accessible={false}
        source={kind === "artist" ? festivalCrowd : require("@/assets/festival/fan-2.webp")}
        contentFit="cover"
        style={StyleSheet.absoluteFill}
      />
      <Text style={styles.imageCredit}>Imagine generată cu AI</Text>
    </View>
  );
}

export const artFrame = StyleSheet.create({
  art: { width: "100%", aspectRatio: 1.06, borderRadius: 12, overflow: "hidden" },
}).art;

const styles = StyleSheet.create({
  hero: { position: "absolute", top: 0, left: 0, right: 0, height: 378 },
  announcement: {
    width: "100%",
    aspectRatio: 1.8,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: posterColors.panel,
  },
  imageCredit: {
    ...posterText.credit,
    color: posterColors.paper,
    position: "absolute",
    bottom: 8,
    left: 8,
    maxWidth: "90%",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 4,
    overflow: "hidden",
    backgroundColor: "#0c0c0de6",
  },
});
