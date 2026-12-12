import { StyleSheet, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import type { FestivalAnnouncement } from "@/host/brand";
import { hostColors as colors, hostFonts as fonts } from "@/host/theme";

export function HeroArt() {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
    >
      <View style={styles.heroSweep} />
      <View style={[styles.heroSweep, styles.secondarySweep]} />
      <View style={styles.heroOrbit} />
      <View style={[styles.heroOrbit, styles.innerOrbit]} />
      <View style={styles.heroSlash} />
      <View style={[styles.heroSlash, styles.magentaSlash]} />
    </View>
  );
}

export function ContestArt() {
  return (
    <View style={styles.contest}>
      <HeroArt />
      <View style={styles.contestFrame}>
        <View style={styles.contestStripe} />
        <Icon name="play.rectangle.fill" color={colors.green} size={92} />
      </View>
    </View>
  );
}

export function AnnouncementArt({ art }: { art: NonNullable<FestivalAnnouncement["art"]> }) {
  if (art.kind === "artist") {
    return (
      <View style={[artFrame, styles.artist]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.artistPanel} />
        <View style={styles.artistOrbit} />
        <View style={[styles.artistOrbit, styles.artistInnerOrbit]} />
        <Text maxFontSizeMultiplier={1} style={styles.initials}>{art.initials}</Text>
        <View style={styles.artistStripe} />
      </View>
    );
  }

  return (
    <View style={[artFrame, styles.bus]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.busWater} />
      <View style={styles.busBlock} />
      <View style={styles.busRoute}>
        <View style={styles.busStop} />
        <View style={[styles.busStop, styles.busStopMiddle]} />
        <View style={[styles.busStop, styles.busStopEnd]} />
      </View>
      <View style={styles.busBranch} />
      <View style={styles.busDestination} />
    </View>
  );
}

const frame = StyleSheet.create({
  art: { width: "100%", aspectRatio: 4 / 5, borderColor: colors.greenBorder, borderWidth: 1, borderRadius: 16, overflow: "hidden" },
});

export const artFrame = frame.art;

const styles = StyleSheet.create({
  heroSweep: {
    position: "absolute", left: "-36%", top: "22%", width: "155%", height: "28%",
    backgroundColor: colors.sea, opacity: 0.46, borderRadius: 100, transform: [{ rotate: "-26deg" }],
  },
  secondarySweep: {
    left: "30%", top: "40%", backgroundColor: colors.magenta, opacity: 0.1, transform: [{ rotate: "-32deg" }],
  },
  heroOrbit: {
    position: "absolute", top: "9%", right: "-13%", width: "90%", aspectRatio: 1,
    borderRadius: "50%", borderWidth: 1, borderColor: colors.green, opacity: 0.25,
    transform: [{ rotate: "-28deg" }, { scaleY: 0.68 }],
  },
  innerOrbit: { top: "13%", right: "-7%", width: "78%", borderColor: colors.magenta, opacity: 0.38 },
  heroSlash: {
    position: "absolute", top: "36%", right: "-17%", width: "80%", height: 2,
    backgroundColor: colors.green, opacity: 0.48, transform: [{ rotate: "-27deg" }],
  },
  magentaSlash: { top: "55%", left: "-28%", backgroundColor: colors.magenta, opacity: 0.5 },
  contest: { ...StyleSheet.absoluteFill, backgroundColor: colors.darkInk, alignItems: "center", justifyContent: "center" },
  contestFrame: {
    width: "65%", aspectRatio: 1, justifyContent: "center", alignItems: "center",
    borderRadius: 28, borderWidth: 2, borderColor: colors.green, backgroundColor: colors.darkInk,
    transform: [{ rotate: "-12deg" }],
  },
  contestStripe: {
    position: "absolute", top: 10, left: 10, right: 10, bottom: 10,
    borderRadius: 20, borderWidth: 1, borderColor: colors.magenta, opacity: 0.8,
  },
  artist: { backgroundColor: colors.magenta, justifyContent: "center", alignItems: "center" },
  artistPanel: {
    position: "absolute", left: "-40%", bottom: "1%", width: "180%", height: "46%",
    backgroundColor: colors.darkInk, transform: [{ rotate: "-22deg" }],
  },
  artistOrbit: {
    position: "absolute", width: "86%", aspectRatio: 1, borderRadius: "50%",
    borderWidth: 2, borderColor: colors.darkInk, transform: [{ rotate: "-24deg" }, { scaleY: 0.7 }],
  },
  artistInnerOrbit: { width: "96%", borderColor: colors.paleGreen },
  initials: {
    color: colors.green, fontFamily: fonts.display, fontSize: 128, letterSpacing: -8,
    textShadowColor: colors.darkInk, textShadowOffset: { width: 5, height: 6 }, textShadowRadius: 0,
  },
  artistStripe: {
    position: "absolute", left: "-14%", bottom: "16%", width: "55%", height: 6,
    backgroundColor: colors.green, transform: [{ rotate: "-22deg" }],
  },
  bus: { backgroundColor: colors.darkInk },
  busWater: {
    position: "absolute", top: "-15%", right: "-27%", width: "73%", height: "138%",
    backgroundColor: colors.sea, borderColor: colors.shallows, borderWidth: 2,
    borderRadius: "44%", transform: [{ rotate: "24deg" }],
  },
  busBlock: {
    position: "absolute", top: "12%", left: "8%", width: "39%", height: "42%",
    borderColor: colors.greenBorder, borderWidth: 1, borderRadius: 22, transform: [{ rotate: "18deg" }],
  },
  busRoute: {
    position: "absolute", top: "23%", left: "23%", height: "56%", width: "51%", borderLeftWidth: 4,
    borderBottomWidth: 4, borderColor: colors.green, borderBottomLeftRadius: 40,
  },
  busStop: {
    position: "absolute", top: -8, left: -9, width: 14, height: 14,
    borderRadius: 7, borderColor: colors.green, borderWidth: 3, backgroundColor: colors.darkInk,
  },
  busStopMiddle: { top: "44%" },
  busStopEnd: { top: "auto", bottom: -9, left: "auto", right: "28%" },
  busBranch: {
    position: "absolute", left: "23%", top: "46%", width: "37%", height: "17%",
    borderTopWidth: 3, borderRightWidth: 3, borderColor: colors.magenta, borderTopRightRadius: 20,
  },
  busDestination: {
    position: "absolute", left: "70%", top: "75%", width: 30, aspectRatio: 1,
    borderRadius: 8, borderWidth: 3, borderColor: colors.darkInk, backgroundColor: colors.green,
    transform: [{ rotate: "45deg" }],
  },
});
