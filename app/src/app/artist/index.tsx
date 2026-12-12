import { useCallback, useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { api } from "@/api";
import { ApiRequestError } from "@/api/http";
import type { SongSummary } from "@/api/types";
import { Button } from "@/components/Button";
import { Screen } from "@/components/Screen";
import { useRequireAccess } from "@/hooks/use-require-access";
import { theme } from "@/theme";

function statusLabel(status: SongSummary["status"]): string {
  switch (status) {
    case "gata":
      return "Lot gata";
    case "analiza":
    case "pregatire":
      return "Se randează";
    case "versuri":
      return "Versurile așteaptă verificarea în studioul web";
    case "eroare":
      return "Eroare";
    case "nou":
      return "Piesă nouă";
  }
}

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError && error.kind === "access") {
    return "Cod de acces greșit";
  }
  if (error instanceof Error) return error.message;
  return "Serverul a răspuns cu o eroare.";
}

export default function ArtistSongsScreen() {
  const router = useRouter();
  const hasAccess = useRequireAccess();
  const [songs, setSongs] = useState<SongSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadSongs = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await api.songs();
      setSongs(response.songs);
    } catch (loadError: unknown) {
      if (loadError instanceof ApiRequestError && loadError.kind === "access") {
        router.replace("/acces");
      } else {
        setError(getErrorMessage(loadError));
      }
    } finally {
      setIsLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (hasAccess) void loadSongs();
  }, [hasAccess, loadSongs]);

  const firstReadySongIndex = songs?.findIndex((song) => song.status === "gata") ?? -1;

  return (
    <Screen contentStyle={styles.screen}>
      <Text style={styles.title}>Piesele tale</Text>

      {isLoading ? (
        <Text style={styles.stateText}>Se încarcă piesele…</Text>
      ) : error ? (
        <View style={styles.state}>
          <Text accessibilityRole="alert" style={styles.errorText}>
            {error}
          </Text>
          <Button label="Reîncearcă" color="neutral" onPress={() => void loadSongs()} />
        </View>
      ) : songs?.length ? (
        <ScrollView contentContainerStyle={styles.songList}>
          {songs.map((song, index) => {
            const isReady = song.status === "gata";
            const isPrimary = isReady && index === firstReadySongIndex;

            return (
              <Pressable
                key={song.id}
                accessibilityRole={isReady ? "button" : undefined}
                accessibilityLabel={`${song.title}, ${song.artist}, ${statusLabel(song.status)}`}
                accessibilityState={{ disabled: !isReady }}
                disabled={!isReady}
                onPress={() => {
                  if (isReady) {
                    router.push({
                      pathname: "/artist/[songId]",
                      params: { songId: String(song.id) },
                    });
                  }
                }}
                style={({ pressed }) => [
                  styles.songCard,
                  isPrimary ? styles.songCardPrimary : styles.songCardToned,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.songCopy}>
                  <Text style={[styles.songTitle, isPrimary && styles.primaryText]}>
                    {song.title}
                  </Text>
                  <Text style={[styles.artist, isPrimary && styles.primaryMuted]}>
                    {song.artist}
                  </Text>
                  <Text style={[styles.songStatus, isPrimary && styles.primaryMuted]}>
                    {statusLabel(song.status)}
                  </Text>
                  {song.is_stage ? (
                    <Text style={[styles.stageLabel, isPrimary && styles.primaryMuted]}>
                      Copie de scenă
                    </Text>
                  ) : null}
                </View>
                {isReady ? <Text style={styles.chevron}>›</Text> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      ) : (
        <Text style={styles.stateText}>Nicio piesă încă.</Text>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    gap: theme.spacing.lg,
  },
  title: {
    color: theme.colors.text,
    fontFamily: theme.fonts.title,
    fontSize: 30,
    fontWeight: "800",
  },
  state: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: theme.spacing.md,
  },
  stateText: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 16,
    paddingVertical: theme.spacing.md,
  },
  errorText: {
    color: theme.colors.danger,
    fontFamily: theme.fonts.body,
    fontSize: 15,
    textAlign: "center",
  },
  songList: {
    gap: theme.spacing.md,
    paddingBottom: theme.spacing.lg,
  },
  songCard: {
    minHeight: 96,
    borderWidth: 1,
    borderRadius: theme.radii.md,
    padding: theme.spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  songCardPrimary: {
    backgroundColor: theme.colors.lime,
    borderColor: theme.colors.lime,
  },
  songCardToned: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
  },
  songCopy: {
    flex: 1,
    gap: theme.spacing.xs,
  },
  songTitle: {
    color: theme.colors.text,
    fontFamily: theme.fonts.title,
    fontSize: 18,
    fontWeight: "700",
  },
  artist: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 14,
  },
  songStatus: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 13,
  },
  stageLabel: {
    color: theme.colors.muted,
    fontFamily: theme.fonts.body,
    fontSize: 12,
    fontWeight: "600",
  },
  primaryText: {
    color: theme.colors.background,
  },
  primaryMuted: {
    color: "#3A4B08",
  },
  chevron: {
    marginLeft: theme.spacing.sm,
    color: theme.colors.background,
    fontFamily: theme.fonts.body,
    fontSize: 28,
  },
  pressed: {
    opacity: 0.8,
  },
});
