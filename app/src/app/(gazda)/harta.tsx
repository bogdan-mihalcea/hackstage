import { useCallback } from "react";
import { useFocusEffect } from "expo-router";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, G, Path, Rect, Text as MapText } from "react-native-svg";

import { stages } from "@/host/brand";
import { hostColors as colors, hostFonts as fonts } from "@/host/theme";
import { useCampaigns } from "@/host/use-campaigns";

const mapColors = {
  land: "#3D265A",
  inner: "#63356C",
  district: "#52346C",
  sea: "#203D78",
  wave: "#526EB9",
  sand: "#DAB38A",
  road: "#E6CDE5",
  secondary: "#AD81AE",
  ink: "#23152F",
  label: "#FBF2FF",
  lavender: "#BB9FFD",
} as const;

const pins = [
  { x: 235, y: 233, name: stages.mare.name, color: colors.green },
  { x: 115, y: 411, name: stages.val.name, color: mapColors.lavender },
  { x: 269, y: 535, name: stages.nisip.name, color: mapColors.sand },
  { x: 169, y: 675, name: "Intrare", color: mapColors.label },
];

const plots = [
  { x: 272, y: 310, angle: -14 }, { x: 85, y: 487, angle: 14 },
  { x: 268, y: 618, angle: -14 }, { x: 109, y: 570, angle: 9 },
];

export default function MapScreen() {
  const { top } = useSafeAreaInsets();
  const { hasAccess, loadOnFocus } = useCampaigns();
  useFocusEffect(useCallback(() => loadOnFocus(true), [loadOnFocus]));

  if (!hasAccess) {
    return <View style={styles.loading}><ActivityIndicator color={colors.green} /></View>;
  }

  return (
    <View style={styles.screen}>
      <View style={StyleSheet.absoluteFill} accessible accessibilityRole="image"
        accessibilityLabel={`Hartă simulată. ${pins.map(({ name }) => name).join(", ")}.`}>
        <Svg width="100%" height="100%" viewBox="0 0 393 852" preserveAspectRatio="xMidYMid slice">
          <Rect width={393} height={852} fill={mapColors.land} />
          <Path d="M0 0H323C306 79 246 119 189 169C120 228 115 308 61 372Q27 415 0 433Z" fill={mapColors.sand} />
          <Path d="M0 0H307C291 69 230 114 177 157C108 212 99 297 49 360Q19 398 0 410Z" fill={mapColors.sea} />
          <Path d="M-23 385Q33 353 62 274T141 145T270-5M-34 297Q1 284 31 211T108 108Q194 56 220-17M-32 216Q5 199 31 139T132 37L183 0"
            fill="none" stroke={mapColors.wave} strokeWidth={1.5} />
          <Path d="M345 67L393 103V487L342 517L313 442L345 344L311 234Z M0 494L69 386L128 467L113 585L39 670L0 643Z M337 654L393 623V852H279L294 754Z"
            fill={mapColors.district} />
          <Path d="M224 191Q298 184 307 252L335 416L308 588L250 685L169 729L94 670L57 538L80 378L143 291Z" fill={mapColors.inner} />
          <Path d="M-20 737L39 632L57 538L80 378L143 291L224 191L367 125L421 121M36 852L115 780L169 729L250 685L308 588L335 416L402 384M250 685L335 749L413 744M143 291L233 335L335 416M57 538L166 502L308 588"
            fill="none" stroke={mapColors.secondary} strokeWidth={2} />
          <Path d="M169 754L169 676L211 587L192 494L117 411L175 321L235 233L282 197M211 587L269 535L294 485L288 396L235 233"
            fill="none" stroke={mapColors.ink} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" />
          <Path d="M169 754L169 676L211 587L192 494L117 411L175 321L235 233L282 197M211 587L269 535L294 485L288 396L235 233"
            fill="none" stroke={mapColors.road} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
          {plots.map(({ x, y, angle }) => (
            <G key={x} transform={`translate(${x} ${y}) rotate(${angle})`}>
              <Rect x={-20} y={-13} width={40} height={26} rx={4} fill={mapColors.district} stroke={mapColors.secondary} />
              <Path d="M-13-6h8m10 0h8M-13 0h8m10 0h8M-13 6h8m10 0h8" stroke={mapColors.secondary} strokeWidth={2} strokeLinecap="round" />
            </G>
          ))}
          <MapText x={37} y={179} fill="#C6D4FF" fontSize={10} fontWeight="700" letterSpacing={2} rotation={-42} originX={37} originY={179}>MARE</MapText>
          <MapText x={35} y={386} fill={mapColors.label} fontSize={9} fontWeight="700" letterSpacing={1} rotation={-41} originX={35} originY={386}>PLAJĂ</MapText>
          {pins.map(({ x, y, name, color }) => (
            <G key={name}>
              <Circle cx={x} cy={y} r={15} stroke={color} strokeOpacity={0.4} fill={mapColors.ink} strokeWidth={2} />
              <Circle cx={x} cy={y} r={6} fill={color} />
              <Rect x={x - 57} y={y + 22} width={114} height={26} rx={6} fill={mapColors.ink} stroke={color} strokeWidth={1} />
              <MapText x={x} y={y + 39} fill={mapColors.label} fontSize={12} fontWeight="700" textAnchor="middle">{name}</MapText>
            </G>
          ))}
        </Svg>
      </View>
      <Text accessibilityRole="header" style={[styles.tag, { top: top + 8 }]}>Hartă · simulare</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: mapColors.land },
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  tag: {
    position: "absolute", left: 17, backgroundColor: mapColors.ink, color: mapColors.label, borderColor: mapColors.secondary,
    borderWidth: 1, borderRadius: 9, overflow: "hidden", paddingVertical: 7, paddingHorizontal: 10,
    fontFamily: fonts.displayBold, fontSize: 10,
  },
});
