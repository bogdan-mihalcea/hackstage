import { useSyncExternalStore } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { getApiOrigin, subscribe as subscribeServer } from "@/api/server";
import { getCurrentSource, subscribe as subscribeSource } from "@/api/source";
import { posterGreen } from "@/components/SongPreview";
import { posterInk, SongDetailPoster } from "@/host/song-detail-poster";
import { SongBackButton } from "@/host/songs";
import { HostButton, HostScreen, hostText } from "@/host/ui";
import { useCampaigns } from "@/host/use-campaigns";

export default function SongScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { result, retry, openCampaign } = useCampaigns();
  const { top, bottom } = useSafeAreaInsets();
  const origin = useSyncExternalStore(subscribeServer, getApiOrigin, getApiOrigin);
  const source = useSyncExternalStore(subscribeSource, getCurrentSource, getCurrentSource);
  const campaign = result.kind === "ready" && result.campaigns.find((item) => String(item.id) === id);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace("/melodii");
  }

  return (
    <HostScreen
      withTabBar={false}
      safeAreaEdges={[]}
      backgroundColor={posterInk}
      contentStyle={{ ...styles.content, paddingBottom: source === "fixtures" ? 16 : bottom + 22 }}
    >
      {campaign && result.kind === "ready" ? (
        <SongDetailPoster
          key={`${source}:${origin}:${campaign.kit.token}`}
          campaign={campaign}
          attempt={result.attempt}
          origin={origin}
          source={source}
          onBack={goBack}
          onOpen={() => openCampaign(campaign)}
        />
      ) : (
        <View style={[styles.state, { paddingTop: top + 8 }]}>
          <SongBackButton fallback="/melodii" />
          {result.kind === "loading" ? (
            <View accessible accessibilityRole="progressbar" accessibilityLabel="Se încarcă piesa." style={styles.loading}>
              <ActivityIndicator color={posterGreen} />
            </View>
          ) : result.kind === "error" ? (
            <>
              <Text accessibilityRole="alert" style={hostText.body}>Nu am putut încărca piesa.</Text>
              <HostButton label="Încearcă din nou" onPress={retry} variant="outline" />
            </>
          ) : (
            <>
              <Text accessibilityRole="alert" style={hostText.body}>Piesa nu mai are o campanie deschisă.</Text>
              <HostButton label="NEW MUSIC" onPress={() => router.dismissTo("/melodii")} />
            </>
          )}
        </View>
      )}
    </HostScreen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 0, paddingTop: 0, gap: 0 },
  state: { paddingHorizontal: 22, gap: 18 },
  loading: { minHeight: 230, alignItems: "center", justifyContent: "center" },
});
