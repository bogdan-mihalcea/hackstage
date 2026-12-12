import { useCallback, useState, useSyncExternalStore } from "react";
import { Link, useFocusEffect, useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { getAccess } from "@/api/access";
import { getFanKey } from "@/api/fan-key";
import { Icon } from "@/components/Icon";
import { Screen } from "@/components/Screen";
import { StateView } from "@/components/StateView";
import {
  getClipHistoryScope,
  readClipHistory,
  subscribeClipHistoryScope,
  type ClipHistoryItem,
} from "@/fan/clip-history";
import { theme } from "@/theme";

type HistoryState =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; clips: ClipHistoryItem[] };

const dateFormat = new Intl.DateTimeFormat("ro-RO", { dateStyle: "medium", timeStyle: "short" });

export default function FanClipHistoryScreen() {
  const router = useRouter();
  const scope = useSyncExternalStore(subscribeClipHistoryScope, getClipHistoryScope, getClipHistoryScope);
  const [result, setResult] = useState<{ scope: typeof scope; state: HistoryState }>();
  const [attempt, setAttempt] = useState(0);

  useFocusEffect(useCallback(() => {
    setResult(undefined);
    let active = true;

    void (async () => {
      try {
        const hasAccess = scope.source === "fixtures" || (await getAccess()) !== null;
        if (!active || scope !== getClipHistoryScope()) return;
        if (!hasAccess) {
          router.replace("/acces");
          return;
        }
        const clips = await readClipHistory(scope, await getFanKey());
        if (active) setResult({ scope, state: { kind: "ready", clips } });
      } catch {
        if (active) setResult({ scope, state: { kind: "error" } });
      }
    })();

    return () => { active = false; };
  }, [attempt, router, scope]));

  const state: HistoryState = result?.scope === scope ? result.state : { kind: "loading" };
  return (
    <Screen headerInset>
      {state.kind === "loading" ? (
        <StateView kind="loading" label="Încarc clipurile…" loadingColor={theme.colors.pink} />
      ) : state.kind === "error" ? (
        <StateView kind="error" message="Nu pot încărca istoricul clipurilor." onRetry={() => setAttempt((value) => value + 1)} />
      ) : state.clips.length === 0 ? (
        <StateView kind="empty" message="Clipurile pe care le creezi vor apărea aici când sunt gata." />
      ) : (
        <ScrollView contentContainerStyle={styles.list} contentInsetAdjustmentBehavior="never">
          {state.clips.map(({ id, token, title, artist, readyAt }) => (
            <Link
              key={id}
              href={{ pathname: "/fan/clip/[id]", params: { id, token, istoric: "1" } }}
              asChild
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${title}, ${artist}, ${dateFormat.format(readyAt)}. Montaj asistat de AI.`}
                accessibilityHint="Deschide clipul"
                style={({ pressed }) => [styles.row, pressed && styles.pressed]}
              >
                <View style={styles.details}>
                  <Text style={styles.title}>{title}</Text>
                  <Text style={styles.artist}>{artist} · {dateFormat.format(readyAt)}</Text>
                  <Text style={styles.aiLabel}>Montaj asistat de AI</Text>
                </View>
                <Icon name="chevron.right" size={16} color={theme.colors.pink} />
              </Pressable>
            </Link>
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { gap: theme.spacing.sm, paddingTop: theme.spacing.md },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing.md,
    padding: theme.spacing.md,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  pressed: { opacity: 0.7 },
  details: { flex: 1, gap: theme.spacing.xs },
  title: { color: theme.colors.text, fontSize: 18, fontFamily: theme.fonts.titleSemi },
  artist: { color: theme.colors.muted, fontSize: 14, fontFamily: theme.fonts.body },
  aiLabel: { color: theme.colors.violet, fontSize: 13, fontFamily: theme.fonts.body },
});
