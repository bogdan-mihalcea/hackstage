import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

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
      <Svg width="100%" height="100%" viewBox="0 0 400 560" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id="sky" x2="0%" y2="100%">
            <Stop offset="0" stopColor="#161020" />
            <Stop offset="0.48" stopColor="#61313D" />
            <Stop offset="0.69" stopColor="#142228" />
            <Stop offset="1" stopColor="#080D0E" />
          </LinearGradient>
          <RadialGradient id="glow" cx="70%" cy="36%" rx="62%" ry="37%">
            <Stop offset="0" stopColor="#FFC873" stopOpacity="0.77" />
            <Stop offset="0.35" stopColor="#D67045" stopOpacity="0.55" />
            <Stop offset="1" stopColor="#962D52" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="water" x2="0%" y2="100%">
            <Stop offset="0" stopColor="#204044" />
            <Stop offset="1" stopColor="#080C11" />
          </LinearGradient>
        </Defs>
        <Rect width="400" height="560" fill="url(#sky)" />
        <Rect width="400" height="560" fill="url(#glow)" />
        <Circle cx="279" cy="181" r="44" fill="#F5AF72" opacity={0.31} />
        <Path d="M0 259 Q68 213 133 243 T253 250 T400 221 V320 H0Z" fill="#221E2A" opacity={0.86} />
        <Path d="M0 271 Q82 252 144 274 T290 267 T400 265 V536 H0Z" fill="url(#water)" />
        <Path d="M0 395 C125 406 175 348 228 342 C293 335 324 363 400 349 V560 H0Z" fill="#101315" />
        <Path d="M0 403 C121 418 184 350 231 347 C290 341 323 369 400 357" fill="none" stroke="#B57750" opacity={0.55} strokeWidth={2} />
        <Path d="M6 281 L116 282 M210 294 L334 291 M68 312 L170 314 M251 324 L363 328 M5 349 L101 346" stroke="#E7A270" opacity={0.22} strokeWidth={2} />
        <Path d="M0 473 L40 456 L103 471 L159 446 L220 461 L273 430 L338 454 L400 438 V560 H0Z" fill="#0B0D11" />
      </Svg>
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

  if (art.kind === "community") {
    return (
      <View style={[artFrame, styles.community]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width="100%" height="100%" viewBox="0 0 320 320">
          <Ellipse cx="160" cy="160" rx="119" ry="97" fill="none" stroke={colors.shallows} strokeWidth={2} transform="rotate(-18, 160, 160)" />
          <Ellipse cx="160" cy="160" rx="135" ry="108" fill="none" stroke={colors.shallows} strokeWidth={1} transform="rotate(-18, 160, 160)" />
          <Path d="M58 163 H92 L109 113 L133 220 L158 71 L186 249 L209 118 L227 163 H262" stroke={colors.green} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx="58" cy="163" r="5" fill={colors.paleGreen} />
          <Circle cx="262" cy="163" r="5" fill={colors.paleGreen} />
        </Svg>
        <Text style={styles.artLabel}>SCENA VAL</Text>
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
      <Text style={styles.artLabel}>TRASEU DEMO</Text>
    </View>
  );
}

const frame = StyleSheet.create({
  art: { width: "100%", aspectRatio: 1.06, borderColor: colors.greenBorder, borderWidth: 1, borderRadius: 19, overflow: "hidden" },
});

export const artFrame = frame.art;

const styles = StyleSheet.create({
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
    color: colors.green, fontFamily: fonts.display, fontSize: 108, letterSpacing: -5,
    textShadowColor: colors.darkInk, textShadowOffset: { width: 5, height: 6 }, textShadowRadius: 0,
  },
  artistStripe: {
    position: "absolute", left: "-14%", bottom: "16%", width: "55%", height: 6,
    backgroundColor: colors.green, transform: [{ rotate: "-22deg" }],
  },
  community: { backgroundColor: "#0D333A" },
  artLabel: {
    position: "absolute", left: 18, bottom: 17, color: colors.white,
    fontSize: 10, fontFamily: fonts.displayBold, letterSpacing: 1.8,
  },
  bus: { backgroundColor: "#48209C" },
  busWater: {
    position: "absolute", top: "-15%", right: "-27%", width: "73%", height: "138%",
    backgroundColor: "#101025", borderColor: "#9467EC", borderWidth: 2,
    borderRadius: "44%", transform: [{ rotate: "24deg" }],
  },
  busBlock: {
    position: "absolute", top: "12%", left: "8%", width: "39%", height: "42%",
    borderColor: "#B898FF", borderWidth: 1, borderRadius: 22, transform: [{ rotate: "18deg" }],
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
