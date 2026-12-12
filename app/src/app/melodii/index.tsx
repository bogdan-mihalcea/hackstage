import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { stages, type Stage } from "@/host/brand";
import { SongBackButton, SongItem, useHostSongs } from "@/host/songs";
import { Chip, HostScreen, hostText } from "@/host/ui";

const filters = [
  { id: "all", label: "Toate" },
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
    <HostScreen withTabBar={false}>
      <SongBackButton fallback="/" />
      <Text accessibilityRole="header" style={hostText.heading}>MELODII NOI</Text>
      <View style={styles.chips}>
        {filters.map(({ id, label }) => (
          <Chip key={id} label={label} selected={filter === id} onPress={() => setFilter(id)} />
        ))}
      </View>
      <View>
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
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
});
