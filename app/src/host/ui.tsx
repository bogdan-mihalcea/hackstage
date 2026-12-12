import { useCallback, type ReactNode } from "react";
import { useFocusEffect } from "expo-router";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type TextStyle, type ViewStyle } from "react-native";
import { SafeAreaView, useSafeAreaInsets, type Edge } from "react-native-safe-area-context";

import { Icon, type IconName } from "@/components/Icon";
import { hostColors as colors, hostFonts as fonts, hostGutter } from "@/host/theme";
import { useCampaigns } from "@/host/use-campaigns";

export function HostScreen({ children, scroll = true, refreshable = false, contentStyle, fixedHeader, withTabBar = true, backgroundColor, safeAreaColor, safeAreaEdges = ["top", "left", "right"] }: {
  children: ReactNode;
  scroll?: boolean;
  refreshable?: boolean;
  contentStyle?: ViewStyle;
  fixedHeader?: ReactNode;
  withTabBar?: boolean;
  backgroundColor?: string;
  safeAreaColor?: string;
  safeAreaEdges?: Edge[];
}) {
  const { bottom } = useSafeAreaInsets();
  const { hasAccess, loadOnFocus, refresh, refreshing, result } = useCampaigns();
  const reuseCampaigns = !withTabBar && result.kind !== "loading" && !refreshing;
  useFocusEffect(useCallback(() => loadOnFocus(reuseCampaigns), [loadOnFocus, reuseCampaigns]));
  const paddingBottom = withTabBar ? 16 : bottom + 16;

  return (
    <SafeAreaView edges={safeAreaEdges} style={[styles.screen, { backgroundColor: safeAreaColor ?? backgroundColor ?? colors.background }]}>
      <View style={[styles.fill, { backgroundColor: backgroundColor ?? colors.background }]}>
        {!hasAccess ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.green} />
            <Text style={styles.body}>Verific accesul…</Text>
          </View>
        ) : scroll ? (
          <>
            {fixedHeader}
            <ScrollView
              contentContainerStyle={[styles.content, { paddingBottom }, contentStyle]}
              contentInsetAdjustmentBehavior={withTabBar ? "automatic" : "never"}
              keyboardShouldPersistTaps="handled"
              refreshControl={refreshable ? <RefreshControl onRefresh={refresh} refreshing={refreshing} tintColor={colors.green} /> : undefined}
              scrollIndicatorInsets={withTabBar ? undefined : { bottom: paddingBottom }}
            >
              {children}
            </ScrollView>
          </>
        ) : (
          <View style={[styles.content, styles.fill, { paddingBottom }, contentStyle]}>{children}</View>
        )}
      </View>
    </SafeAreaView>
  );
}

export function HostButton({ label, onPress, icon, variant = "filled", accessibilityLabel, style, labelStyle, disabled }: {
  label: string;
  onPress: () => void;
  icon?: IconName;
  variant?: "filled" | "outline";
  accessibilityLabel?: string;
  style?: ViewStyle;
  labelStyle?: TextStyle;
  disabled?: boolean;
}) {
  const filled = variant === "filled";
  const tint = filled ? colors.darkInk : colors.green;

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={disabled ? { disabled } : undefined}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button, filled && styles.filled, style, disabled && styles.disabled, pressed && styles.pressed,
      ]}
    >
      {icon && <Icon name={icon} color={tint} size={16} weight="semibold" />}
      <Text style={[styles.buttonLabel, { color: tint }, labelStyle]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, equalWidth = false }: {
  label: string;
  selected: boolean;
  onPress: () => void;
  equalWidth?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip, equalWidth && styles.flexChip, selected && styles.filled, pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.chipLabel, selected && styles.selectedChipLabel]}>{label.toLocaleUpperCase("ro-RO")}</Text>
    </Pressable>
  );
}

export function CampaignState({ showEmpty = true }: { showEmpty?: boolean }) {
  const { result, retry } = useCampaigns();

  if (result.kind === "loading") {
    return (
      <View style={styles.state}>
        <ActivityIndicator color={colors.green} />
        <Text accessibilityRole="progressbar" style={styles.body}>Încarc campaniile…</Text>
      </View>
    );
  }
  if (result.kind === "error") {
    return (
      <View style={styles.state}>
        <Text accessibilityRole="alert" style={styles.body}>Nu pot încărca campaniile acum. Încearcă din nou.</Text>
        <HostButton label="Încearcă din nou" onPress={retry} variant="outline" />
      </View>
    );
  }
  if (showEmpty && result.campaigns.length === 0) {
    return <Text style={[styles.state, styles.body]}>Nicio campanie deschisă acum.</Text>;
  }
  return null;
}

export const hostText = StyleSheet.create({
  heading: {
    color: colors.white,
    fontFamily: fonts.display,
    fontSize: 30,
    letterSpacing: -1,
  },
  section: {
    color: colors.white,
    fontFamily: fonts.display,
    fontSize: 20,
    letterSpacing: -0.5,
  },
  body: {
    color: colors.white,
    fontSize: 15,
  },
  meta: {
    color: colors.muted,
    fontSize: 13,
  },
  overline: {
    color: colors.green,
    fontFamily: fonts.displayBold,
    fontSize: 10,
    letterSpacing: 0.6,
  },
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1 },
  content: { paddingHorizontal: hostGutter, paddingTop: 16, gap: 18 },
  center: { flex: 1, gap: 12, justifyContent: "center", alignItems: "center" },
  button: {
    minHeight: 44,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.greenBorder,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  buttonLabel: { flexShrink: 1, fontFamily: fonts.displayBold, fontSize: 11, textAlign: "center" },
  filled: { backgroundColor: colors.green, borderColor: colors.green },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.72 },
  chip: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 12,
    paddingVertical: 6,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.panel,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 24,
  },
  flexChip: { flex: 1, paddingHorizontal: 5 },
  chipLabel: { color: colors.white, fontFamily: fonts.displayBold, fontSize: 10, textAlign: "center" },
  selectedChipLabel: { color: colors.darkInk },
  state: {
    alignItems: "center",
    gap: 12,
    padding: 18,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    backgroundColor: colors.panel,
  },
  body: { ...hostText.meta, textAlign: "center" },
});
