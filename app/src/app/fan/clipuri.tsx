import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Stack, useFocusEffect, useNavigation, useRouter, type NativeStackNavigationProp } from "expo-router";
import type { ParamListBase } from "expo-router/react-navigation";
import { Platform, ScrollView, StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { hasServerAccess } from "@/api/access";
import { getFanKey } from "@/api/fan-key";
import { fanClipColors, fanClipGutter } from "@/components/FanClipAppearance";
import { Screen } from "@/components/Screen";
import { StateView } from "@/components/StateView";
import {
  getClipHistoryScope,
  readClipHistory,
  subscribeClipHistoryScope,
  type ClipHistoryItem,
} from "@/fan/clip-history";
import type { HistoryPosterSession } from "@/fan/history-poster";
import { HistoryRow } from "@/fan/history-row";
import { useReduceMotion } from "@/host/use-reduce-motion";
import { theme } from "@/theme";

type HistoryState =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; clips: ClipHistoryItem[] };

export default function FanClipHistoryScreen() {
  const router = useRouter();
  const navigation = useNavigation<NativeStackNavigationProp<ParamListBase>>();
  const scope = useSyncExternalStore(subscribeClipHistoryScope, getClipHistoryScope, getClipHistoryScope);
  const [result, setResult] = useState<{ scope: typeof scope; state: HistoryState }>();
  const [posterSession, setPosterSession] = useState<HistoryPosterSession>();
  const nextSession = useRef(0);
  const [attempt, setAttempt] = useState(0);
  const reduceMotion = useReduceMotion();
  const zoomEnabled = Platform.OS === "ios" && Number.parseInt(String(Platform.Version), 10) >= 18 && !reduceMotion;

  const canNavigate = useCallback(
    () => navigation.isFocused() && scope === getClipHistoryScope(),
    [navigation, scope],
  );

  useFocusEffect(useCallback(() => {
    setPosterSession(undefined);
    let active = true;
    const isCurrent = () => active && canNavigate();

    void (async () => {
      try {
        const hasAccess = scope.source === "fixtures" || await hasServerAccess();
        if (!isCurrent()) return;
        if (!hasAccess) {
          router.replace("/acces");
          return;
        }
        const fanKey = await getFanKey();
        if (!isCurrent()) return;
        const clips = await readClipHistory(scope, fanKey);
        if (!isCurrent()) return;
        setResult({ scope, state: { kind: "ready", clips } });
        if (scope.source === "server") {
          setPosterSession({ id: ++nextSession.current, scope, fanKey, isFocused: navigation.isFocused });
        }
      } catch {
        if (isCurrent()) setResult({ scope, state: { kind: "error" } });
      }
    })();

    return () => { active = false; };
  }, [attempt, canNavigate, navigation, router, scope]));

  useEffect(() => {
    // Keep the loaded pixels through the native push. The thumbnail frame itself stays mounted for the pop.
    return navigation.addListener("transitionEnd", ({ data }) => {
      if (data.closing && !navigation.isFocused()) setPosterSession(undefined);
    });
  }, [navigation]);

  const state: HistoryState = result?.scope === scope ? result.state : { kind: "loading" };
  return (
    <Screen contentStyle={styles.screen} headerInset>
      <Stack.Screen options={{
        headerTitleStyle: { fontFamily: "System", fontSize: 16, fontWeight: "700" },
      }} />
      {state.kind === "loading" ? (
        <StateView kind="loading" label="Încarc clipurile…" loadingColor={fanClipColors.accent} />
      ) : state.kind === "error" ? (
        <StateView
          kind="error"
          message="Nu pot încărca istoricul clipurilor."
          onRetry={() => {
            setResult(undefined);
            setAttempt((value) => value + 1);
          }}
        />
      ) : state.clips.length === 0 ? (
        <StateView kind="empty" message="Clipurile pe care le creezi vor apărea aici când sunt gata." />
      ) : (
        <GestureHandlerRootView style={styles.gestures}>
          <ScrollView contentContainerStyle={styles.list} contentInsetAdjustmentBehavior="never">
            {state.clips.map((clip) => (
              <HistoryRow
                key={`${clip.id}:${clip.readyAt}`}
                clip={clip}
                fixture={scope.source === "fixtures"}
                posterSession={posterSession?.scope === scope ? posterSession : undefined}
                zoomEnabled={zoomEnabled}
                canNavigate={canNavigate}
              />
            ))}
          </ScrollView>
        </GestureHandlerRootView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: fanClipColors.background, paddingHorizontal: fanClipGutter },
  gestures: { flex: 1 },
  list: { paddingTop: theme.spacing.sm },
});
