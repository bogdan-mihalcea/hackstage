import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { stages, type Stage } from "@/host/brand";
import { FestivalChip, FestivalChipRail } from "@/host/festival-controls";
import { posterColors, posterText } from "@/host/home-art";
import { SongBackButton, SongItem, useHostSongs } from "@/host/songs";
import { hostGutter } from "@/host/theme";
import { HostScreen } from "@/host/ui";

const filters = [
  { id: "all", label: "All" },
  { id: "contest", label: "Cu concurs" },
  ...(Object.keys(stages) as Stage[]).map((id) => ({ id, label: stages[id].name })),
] as const;

export default function NewSongsScreen() {
  const [filter, setFilter] = useState<(typeof filters)[number]["id"]>("all");
  const { songs, attempt, loading } = useHostSongs();
  const visible = songs.filter((song) => (
    filter === "all" || (filter === "contest" ? Boolean(song.campaign) : song.stage === filter)
  ));

  return (
    <HostScreen withTabBar={false} backgroundColor={posterColors.ink} contentStyle={styles.content}>
      <SongBackButton fallback="/" />
      <View style={styles.header}>
        <Text accessibilityRole="header" style={styles.title}>NEW MUSIC</Text>
        <Text style={posterText.credit}>Coperte demonstrative generate cu AI</Text>
      </View>
      <FestivalChipRail>
        {filters.map(({ id, label }) => (
          <FestivalChip discovery key={id} label={label} selected={filter === id} onPress={() => setFilter(id)} />
        ))}
      </FestivalChipRail>
      <View style={styles.list}>
        {(filter === "all" || filter === "contest") && loading && (
          <Text accessibilityRole="progressbar" style={styles.status}>Se încarcă melodiile cu concurs…</Text>
        )}
        {visible.map((song) => <SongItem key={song.key} song={song} attempt={attempt} row />)}
        {!loading && visible.length === 0 && <Text style={styles.status}>Nicio melodie pentru filtrul ales.</Text>}
      </View>
    </HostScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: hostGutter, paddingTop: 10, gap: 15 },
  header: { gap: 4 },
  title: { ...posterText.title, fontSize: 43, letterSpacing: -2 },
  list: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: posterColors.edge },
  status: { color: posterColors.muted, fontSize: 14, paddingVertical: 12 },
});
