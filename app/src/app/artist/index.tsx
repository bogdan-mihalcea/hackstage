import { useCallback, useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { api } from "@/api";
import { ApiRequestError } from "@/api/http";
import type { SongSummary } from "@/api/types";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/Screen";
import { StateView } from "@/components/StateView";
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
    <Screen>
      <ScrollView
        contentContainerStyle={styles.songList}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        style={styles.scrollView}
      >
        {isLoading ? (
          <StateView kind="loading" label="Se încarcă piesele…" />
        ) : error ? (
          <StateView kind="error" message={error} onRetry={() => void loadSongs()} />
        ) : songs?.length ? (
          songs.map((song, index) => {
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
                {isReady ? (
                  <View style={styles.chevron}>
                    <Icon name="chevron.right" size={20} color={theme.colors.background} />
                  </View>
                ) : null}
              </Pressable>
            );
          })
        ) : (
          <StateView kind="empty" message="Nicio piesă încă." />
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
  },
  songList: {
    flexGrow: 1,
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
  },
  pressed: {
    opacity: 0.8,
  },
});
