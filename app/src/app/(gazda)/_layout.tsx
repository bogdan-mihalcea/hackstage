import { NativeTabs } from "expo-router/unstable-native-tabs";

import { hostColors as colors } from "@/host/theme";
import { useCampaigns } from "@/host/use-campaigns";

const tabContent = { backgroundColor: colors.background };

export default function HostLayout() {
  const { hasAccess } = useCampaigns();

  return (
    <NativeTabs
      backBehavior="initialRoute"
      hidden={!hasAccess}
      tintColor={colors.green}
      iconColor={{ default: colors.white }}
      labelStyle={{ default: { color: colors.white } }}
      minimizeBehavior="never"
    >
      <NativeTabs.Trigger name="index" contentStyle={tabContent}>
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="house.fill" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="lineup" contentStyle={tabContent}>
        <NativeTabs.Trigger.Label>Line-up</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="music.note.list" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="harta" contentStyle={tabContent}>
        <NativeTabs.Trigger.Label>Map</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="map.fill" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="portofel" contentStyle={tabContent}>
        <NativeTabs.Trigger.Label>Wallet</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="wallet.bifold.fill" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="descopera" contentStyle={tabContent}>
        <NativeTabs.Trigger.Label>Discover</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="safari.fill" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
