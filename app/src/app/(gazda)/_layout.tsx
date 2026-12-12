import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { Tabs, type BottomTabBarProps } from "expo-router/tabs";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon, type IconName } from "@/components/Icon";
import { hostColors as colors, tabBarGap, tabBarHeight } from "@/host/theme";
import { useCampaigns } from "@/host/use-campaigns";

const icons: Record<string, IconName> = {
  index: "house.fill",
  lineup: "music.note.list",
  harta: "map.fill",
  portofel: "wallet.bifold.fill",
  descopera: "safari.fill",
};

export default function HostLayout() {
  return (
    <Tabs
      backBehavior="initialRoute"
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
      tabBar={(props) => <FestivalTabBar {...props} />}
    >
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="lineup" options={{ title: "Line-up" }} />
      <Tabs.Screen name="harta" options={{ title: "Map" }} />
      <Tabs.Screen name="portofel" options={{ title: "Wallet" }} />
      <Tabs.Screen name="descopera" options={{ title: "Discover" }} />
    </Tabs>
  );
}

function FestivalTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { hasAccess } = useCampaigns();
  if (!hasAccess) return null;
  const glass = isLiquidGlassAvailable();

  return (
    <View
      style={[
        styles.bar,
        !glass && styles.fallback,
        {
          bottom: Math.max(tabBarGap, insets.bottom - 12),
          left: insets.left + 15,
          right: insets.right + 15,
        },
      ]}
    >
      {glass && (
        <GlassView
          colorScheme="dark"
          glassEffectStyle="regular"
          pointerEvents="none"
          style={styles.glass}
          tintColor="#261D3CBF"
        />
      )}
      {state.routes.map((route, index) => {
        const label = descriptors[route.key].options.title ?? route.name;
        const selected = state.index === index;
        const tint = selected ? colors.green : colors.white;

        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={() => {
              const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!selected && !event.defaultPrevented) navigateToTab(route.key);
            }}
            style={({ pressed }) => [styles.tab, selected && styles.active, pressed && styles.pressed]}
          >
            <Icon name={icons[route.name]} size={21} color={tint} weight="semibold" />
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.label, { color: tint }]}>{label}</Text>
            {selected && <View style={styles.indicator} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    minHeight: tabBarHeight,
    flexDirection: "row",
    alignItems: "stretch",
    borderWidth: 1,
    borderColor: "#FFFFFF26",
    borderRadius: 36,
    overflow: "hidden",
    padding: 5,
  },
  fallback: { backgroundColor: "#161321E0" },
  glass: { ...StyleSheet.absoluteFill, borderRadius: 36 },
  tab: {
    flex: 1,
    minWidth: 44,
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderRadius: 24,
    paddingHorizontal: 2,
    paddingVertical: 3,
  },
  label: { fontSize: 11, fontWeight: "600" },
  active: { backgroundColor: "#C2A8FF26" },
  indicator: { position: "absolute", bottom: 3, width: 10, height: 2, borderRadius: 1, backgroundColor: colors.green },
  pressed: { opacity: 0.68 },
});
