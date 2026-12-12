import { Tabs, type BottomTabBarProps } from "expo-router/tabs";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Icon, type IconName } from "@/components/Icon";
import { hostColors as colors, hostFonts as fonts, tabBarGap, tabBarHeight } from "@/host/theme";
import { CampaignProvider, useCampaigns } from "@/host/use-campaigns";

const icons: Record<string, IconName> = {
  index: "house.fill",
  lineup: "music.note.list",
  harta: "map.fill",
  portofel: "wallet.bifold.fill",
  descopera: "safari.fill",
};

export default function HostLayout() {
  return (
    <CampaignProvider>
      <Tabs
        backBehavior="initialRoute"
        screenOptions={{ headerShown: false }}
        tabBar={(props) => <FestivalTabBar {...props} />}
      >
        <Tabs.Screen name="index" options={{ title: "Home" }} />
        <Tabs.Screen name="lineup" options={{ title: "Line-up" }} />
        <Tabs.Screen name="harta" options={{ title: "Map" }} />
        <Tabs.Screen name="portofel" options={{ title: "Wallet" }} />
        <Tabs.Screen name="descopera" options={{ title: "Discover" }} />
      </Tabs>
    </CampaignProvider>
  );
}

function FestivalTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { hasAccess } = useCampaigns();
  if (!hasAccess) return null;

  return (
    <View
      style={[
        styles.bar,
        {
          bottom: insets.bottom + tabBarGap,
          left: insets.left + 12,
          right: insets.right + 12,
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const label = descriptors[route.key].options.title ?? route.name;
        const selected = state.index === index;
        const tint = selected ? colors.green : colors.white;

        return (
          <Pressable
            key={route.key}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={() => {
              const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!selected && !event.defaultPrevented) navigateToTab(route.key);
            }}
            style={({ pressed }) => [styles.tab, selected && styles.active, pressed && styles.pressed]}
          >
            <Icon name={icons[route.name]} size={20} color={tint} weight="semibold" />
            <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.label, { color: tint }]}>{label}</Text>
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
    borderColor: colors.border,
    borderRadius: 36,
    backgroundColor: colors.panel,
    padding: 5,
  },
  tab: {
    flex: 1,
    minWidth: 44,
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    borderRadius: 28,
    paddingHorizontal: 2,
    paddingVertical: 3,
  },
  label: { fontFamily: fonts.label, fontSize: 11 },
  active: { backgroundColor: colors.raised },
  pressed: { opacity: 0.68 },
});
