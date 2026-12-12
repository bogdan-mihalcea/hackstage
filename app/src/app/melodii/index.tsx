import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { stages, type Stage } from "@/host/brand";
import { FestivalChip, FestivalChipRail, festivalInk } from "@/host/festival-controls";
import { SongBackButton, SongItem, useHostSongs } from "@/host/songs";
import { HostScreen, hostText } from "@/host/ui";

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
    <HostScreen withTabBar={false} contentStyle={styles.content}>
      <View style={styles.header}>
        <SongBackButton fallback="/" />
        <Text accessibilityRole="header" style={styles.title}>NEW MUSIC</Text>
      </View>
      <FestivalChipRail>
        {filters.map(({ id, label }) => (
          <FestivalChip key={id} label={label} selected={filter === id} onPress={() => setFilter(id)} />
        ))}
      </FestivalChipRail>
      <View style={styles.list}>
        {(filter === "all" || filter === "contest") && loading && (
          <Text accessibilityRole="progressbar" style={hostText.meta}>Se încarcă melodiile cu concurs…</Text>
        )}
        {visible.map((song) => <SongItem key={song.key} song={song} attempt={attempt} row />)}
        {!loading && visible.length === 0 && <Text style={hostText.meta}>Nicio melodie pentru filtrul ales.</Text>}
      </View>
    </HostScreen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 19, paddingTop: 10, gap: 17 },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { ...hostText.heading, fontSize: 29, flexShrink: 1 },
  list: { backgroundColor: festivalInk.panel, borderWidth: 1, borderColor: festivalInk.edge, borderRadius: 13, paddingHorizontal: 10 },
});
