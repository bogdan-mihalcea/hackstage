import { useCallback, useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { api } from "@/api";
import { clearAccess } from "@/api/access";
import { ApiRequestError } from "@/api/http";
import { getServer } from "@/api/server";
import { getCurrentSource } from "@/api/source";
import type { SongSummary } from "@/api/types";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/Screen";
import { StateView } from "@/components/StateView";
import { useRequireAccess } from "@/hooks/use-require-access";
import { theme } from "@/theme";

function statusLabel(status: SongSummary["status"]): string {
  switch (status) {
    case "gata":
      return "Vezi clipurile";
    case "analiza":
      return "În analiză";
    case "pregatire":
      return "În pregătire";
    case "versuri":
      return "Verifică versurile";
    case "eroare":
      return "Pregătire oprită";
    case "nou":
      return "Piesă nouă";
  }
}

function getErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) return error.message;
  return "Ceva nu a mers. Încearcă din nou.";
}

function statusExplanation(status: SongSummary["status"]): string | null {
  if (status === "versuri") return "Deschide piesa în studioul web.";
  if (status === "eroare") return "Verifică piesa în studioul web.";
  return null;
}

export default function ArtistSongsScreen() {
  const router = useRouter();
  const hasAccess = useRequireAccess();
  const [songs, setSongs] = useState<SongSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const loadSongs = useCallback(async () => {
    const server = getServer();
    const source = getCurrentSource();
    const isCurrent = () => server === getServer() && source === getCurrentSource();
    setIsLoading(true);
    setError(null);
    try {
      const response = await api.songs();
      if (isCurrent()) setSongs(response.songs);
    } catch (loadError: unknown) {
      if (!isCurrent()) return;
      if (loadError instanceof ApiRequestError && loadError.kind === "access") {
        await clearAccess(server).catch(() => undefined);
        if (isCurrent()) router.replace({ pathname: "/acces", params: { motiv: "respins" } });
      } else {
        setError(getErrorMessage(loadError));
      }
    } finally {
      if (isCurrent()) setIsLoading(false);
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
          <StateView kind="loading" label="Încarc piesele…" />
        ) : error ? (
          <StateView
            kind="error"
            message={error}
            onRetry={() => void loadSongs()}
            retryAccessibilityLabel="Încearcă din nou încărcarea pieselor."
          />
        ) : songs?.length ? (
          songs.map((song, index) => {
            const isReady = song.status === "gata";
            const isPrimary = isReady && index === firstReadySongIndex;
            const explanation = statusExplanation(song.status);
            const accessibilityLabel = isReady
              ? `Deschide clipurile pentru piesa „${song.title}” de ${song.artist}.${song.is_stage ? " Pentru scenă." : ""}`
              : `Piesa „${song.title}” de ${song.artist}. ${statusLabel(song.status)}.${explanation ? ` ${explanation}` : ""}`;

            return (
              <Pressable
                key={song.id}
                accessibilityRole={isReady ? "button" : undefined}
                accessibilityLabel={accessibilityLabel}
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
                  <Text style={styles.songTitle}>
                    {song.title}
                  </Text>
                  <Text style={styles.artist}>
                    {song.artist}
                  </Text>
                  <Text style={[styles.songStatus, isPrimary && styles.primaryStatus]}>
                    {statusLabel(song.status)}
                  </Text>
                  {explanation ? (
                    <Text style={styles.stageLabel}>
                      {explanation}
                    </Text>
                  ) : null}
                  {song.is_stage ? (
                    <Text style={styles.stageLabel}>
                      Pentru scenă
                    </Text>
                  ) : null}
                </View>
                {isReady ? (
                  <View style={[styles.chevron, isPrimary && styles.primaryChevron]}>
                    <Icon name="chevron.right" size={18} color={isPrimary ? theme.colors.onAccent : theme.colors.artist} />
                  </View>
                ) : null}
              </Pressable>
            );
          })
        ) : (
          <StateView kind="empty" message="Nu ai încă nicio piesă.\nÎncarcă prima piesă în studioul web." />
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
    backgroundColor: theme.colors.surface,
  },
  songCardPrimary: {
    borderColor: theme.colors.studioBorder,
  },
  songCardToned: {
    borderColor: theme.colors.border,
  },
  songCopy: {
    flex: 1,
    gap: theme.spacing.xs,
  },
  songTitle: {
    ...theme.type.heading,
    color: theme.colors.text,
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
  },
  primaryStatus: {
    color: theme.colors.artist,
  },
  chevron: {
    marginLeft: theme.spacing.sm,
    width: 40,
    height: 40,
    borderRadius: theme.radii.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.raised,
  },
  primaryChevron: {
    backgroundColor: theme.colors.artist,
  },
  pressed: {
    opacity: 0.8,
  },
});
