import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { ActivityIndicator, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import Svg, { Defs, RadialGradient, Rect, Stop } from "react-native-svg";

import { Icon } from "@/components/Icon";
import { festival } from "@/host/brand";
import { hostColors as colors, hostFonts as fonts } from "@/host/theme";
import { HostButton, HostScreen, hostText } from "@/host/ui";
import { useReduceMotion } from "@/host/use-reduce-motion";

const policies = [
  "Regulament",
  "Regulament camping",
  "Întrebări frecvente",
  "Privacy Policy",
  "Politica de rambursare",
];

export default function WalletScreen() {
  const reduceMotion = useReduceMotion();
  const { height, width } = useWindowDimensions();
  const [loading, setLoading] = useState(!reduceMotion);
  const [showNote, setShowNote] = useState(false);

  useFocusEffect(useCallback(() => {
    setShowNote(false);
    setLoading(!reduceMotion);
    if (reduceMotion) return;
    const timer = setTimeout(() => setLoading(false), 800);
    return () => clearTimeout(timer);
  }, [reduceMotion]));

  if (loading && !reduceMotion) {
    return (
      <HostScreen scroll={false} backgroundColor={colors.wallet} contentStyle={styles.loader} safeAreaEdges={["top", "left", "right", "bottom"]}>
        <ActivityIndicator accessibilityLabel="Se încarcă portofelul" color={colors.green} size="large" />
      </HostScreen>
    );
  }

  return (
    <HostScreen backgroundColor={colors.wallet} contentStyle={styles.content} safeAreaEdges={["top", "left", "right", "bottom"]}>
      <Svg width={width} height={height} style={styles.backdrop} pointerEvents="none">
        <Defs>
          <RadialGradient id="wallet-glow" cx="24%" cy="17%" rx="94%" ry="55%">
            <Stop offset="0" stopColor="#1B321D" />
            <Stop offset="1" stopColor={colors.wallet} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#wallet-glow)" />
      </Svg>
      <View style={styles.toolbar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text style={styles.mark}>{festival.fallbackName.replace(" ", "\n").toUpperCase()}</Text>
        <View style={styles.toolbarTools}>
          <View style={styles.language}>
            <Text style={[styles.languageText, styles.languageActive]}>RO</Text>
            <Text style={styles.languageText}>EN</Text>
          </View>
          <Icon name="person" size={17} color={colors.white} />
          <Icon name="line.3.horizontal" size={19} color={colors.white} />
        </View>
      </View>
      <View style={styles.body}>
        <View style={styles.signIn}>
          <View style={styles.avatar}>
            <Icon name="person" color={colors.paleGreen} size={48} weight="light" />
          </View>
          <Text accessibilityRole="header" style={styles.prompt}>Trebuie să te autentifici pentru a continua.</Text>
          <HostButton
            label="AUTENTIFICĂ-TE"
            variant="outline"
            onPress={() => setShowNote(true)}
            style={styles.action}
            labelStyle={styles.actionLabel}
          />
          {showNote && <Text accessibilityRole="alert" style={styles.note}>Portofelul nu face parte din demo.</Text>}
        </View>
      </View>
      <View style={styles.footer}>
        <View style={styles.policies}>
          {policies.map((policy) => <Text key={policy} style={styles.policy}>{policy}</Text>)}
        </View>
        <Text style={styles.copyright}>Copyright 2026 © {festival.fallbackName}</Text>
      </View>
    </HostScreen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingTop: 12, gap: 16 },
  backdrop: { position: "absolute", left: 0, top: 0 },
  loader: { justifyContent: "center", alignItems: "center", paddingTop: 64 },
  toolbar: {
    minHeight: 52, borderRadius: 16, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.walletPanel, paddingHorizontal: 15, paddingVertical: 8,
    flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10,
  },
  mark: { color: colors.green, fontFamily: fonts.display, fontSize: 10, lineHeight: 12, letterSpacing: -0.3 },
  toolbarTools: { flexDirection: "row", alignItems: "center", gap: 15 },
  language: {
    flexDirection: "row", alignItems: "center", gap: 6, padding: 3,
    borderRadius: 18, borderWidth: 1, borderColor: colors.border,
  },
  languageText: { ...hostText.meta, fontFamily: fonts.label, paddingHorizontal: 8, paddingVertical: 3, fontSize: 11 },
  languageActive: { color: colors.darkInk, backgroundColor: colors.paleGreen, borderRadius: 12, overflow: "hidden" },
  body: { flexGrow: 1, minHeight: 295, alignItems: "center", paddingTop: 33, paddingBottom: 28 },
  signIn: {
    width: "100%", maxWidth: 348, alignItems: "center", paddingHorizontal: 16, paddingVertical: 22, gap: 16,
    backgroundColor: "#111612", borderColor: colors.greenBorder, borderWidth: 1, borderRadius: 24,
  },
  avatar: {
    width: 75, height: 75, borderRadius: 38, borderColor: colors.greenBorder, borderWidth: 1,
    alignItems: "center", justifyContent: "center", backgroundColor: "#1B2A20",
  },
  prompt: { color: colors.white, fontFamily: fonts.label, fontSize: 17, lineHeight: 22, textAlign: "center" },
  action: { minHeight: 44, paddingHorizontal: 22, borderRadius: 12, borderColor: colors.green },
  actionLabel: { fontSize: 12, letterSpacing: 0.6 },
  note: { ...hostText.meta, textAlign: "center" },
  footer: { borderTopWidth: 1, borderTopColor: colors.border, paddingVertical: 17, gap: 12 },
  policies: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: 16, rowGap: 8 },
  policy: { ...hostText.meta, color: colors.white, fontFamily: fonts.label, fontSize: 12 },
  copyright: { ...hostText.meta, textAlign: "center", fontSize: 12 },
});
