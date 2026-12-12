import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path, Polygon, Rect } from "react-native-svg";

import { hostColors as colors, hostFonts as fonts } from "@/host/theme";

const palettes = [
  { base: "#25112D", accent: colors.magenta, trace: "#8C407D" },
  { base: "#18242E", accent: "#AD93FF", trace: "#5C50A0" },
  { base: "#281827", accent: "#FF9D8F", trace: "#9E4B68" },
] as const;

export function LineupArt({ name, index, large = false }: { name: string; index: number; large?: boolean }) {
  const shape = index % palettes.length;
  const { base, accent, trace } = palettes[shape];
  const initials = name.split(" ").slice(0, 2).map((part) => part[0]).join("");

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.art, { backgroundColor: base }]}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
        <Path d="M0 50H200M0 100H200M0 150H200M50 0V200M100 0V200M150 0V200" stroke={trace} strokeOpacity={0.37} strokeWidth={0.7} />
        {shape === 0 && <Polygon points="6,14 188,73 121,184" fill={accent} />}
        {shape === 1 && <Circle cx={103} cy={99} r={76} fill={accent} />}
        {shape === 2 && <Polygon points="0,103 200,12 200,113 0,199" fill={accent} />}
        <Circle cx={103} cy={99} r={61} fill="none" stroke={base} strokeOpacity={0.38} strokeWidth={1} />
        <Path d="M20 155h24m-12-12v24M157 47h24m-12-12v24" stroke={colors.white} strokeOpacity={0.8} strokeWidth={1} />
        <Rect x={18} y={179} width={32} height={3} rx={1.5} fill={colors.green} />
      </Svg>
      <Text numberOfLines={1} style={[styles.initials, large && styles.large, { color: base }]}>{initials}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  art: { overflow: "hidden", justifyContent: "center", alignItems: "center" },
  initials: { fontFamily: fonts.display, fontSize: 53, letterSpacing: -4, transform: [{ rotate: "-9deg" }] },
  large: { fontSize: 108, letterSpacing: -8 },
});
