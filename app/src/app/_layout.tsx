import { useEffect, useState, useSyncExternalStore } from "react";
import { StyleSheet, Text, View } from "react-native";
import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import * as SystemUI from "expo-system-ui";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import { BricolageGrotesque_600SemiBold } from "@expo-google-fonts/bricolage-grotesque/600SemiBold";
import { BricolageGrotesque_800ExtraBold } from "@expo-google-fonts/bricolage-grotesque/800ExtraBold";
import { Unbounded_700Bold } from "@expo-google-fonts/unbounded/700Bold";
import { Unbounded_900Black } from "@expo-google-fonts/unbounded/900Black";

import { getAccess } from "@/api/access";
import { loadServer } from "@/api/server";
import { getCurrentSource, getSource, subscribe } from "@/api/source";
import { hostColors } from "@/host/theme";
import { CampaignProvider } from "@/host/use-campaigns";
import { theme } from "@/theme";

void SplashScreen.preventAutoHideAsync();
// Without these, the light default shows as a white flash between screens and tabs.
void SystemUI.setBackgroundColorAsync(hostColors.background).catch(() => undefined);

const navigationTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: theme.colors.background, card: theme.colors.background },
};


const hostPageOptions = {
  headerShown: false,
  gestureEnabled: true,
  contentStyle: { backgroundColor: hostColors.background },
};

export default function RootLayout() {
  const [accessRead, setAccessRead] = useState(false);
  const source = useSyncExternalStore(subscribe, getCurrentSource, getCurrentSource);
  const [fontsLoaded, fontError] = useFonts({
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_800ExtraBold,
    Unbounded_700Bold,
    Unbounded_900Black,
  });

  useEffect(() => {
    let active = true;

    if (__DEV__) {
      // The floating Tools button covers the partner home's settings button.
      void import("expo-dev-client")
        .then(({ setToolsButtonVisible }) => setToolsButtonVisible(false))
        .catch(() => undefined);
    }

    void Promise.all([loadServer().then(getAccess), getSource()])
      .finally(() => {
        if (active) {
          setAccessRead(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (accessRead && (fontsLoaded || fontError)) void SplashScreen.hideAsync();
  }, [accessRead, fontError, fontsLoaded]);

  if (!accessRead || (!fontsLoaded && !fontError)) return null;

  return (
    <ThemeProvider value={navigationTheme}>
    <CampaignProvider>
      <View style={styles.app}>
      <StatusBar style="light" />
      <Stack
        UNSTABLE_router={(original) => ({
          getStateForAction(state, action, options) {
            // The fan completion flow resets to the former root screen name.
            const payload = action.payload;
            if (action.type === "RESET" && payload && "routes" in payload &&
                Array.isArray(payload.routes) && payload.routes.length === 1 &&
                payload.routes[0]?.name === "index") {
              return original.getStateForAction(state, {
                ...action,
                payload: { ...state, index: 0, routes: [{ name: "(gazda)" }] },
              }, options);
            }
            return original.getStateForAction(state, action, options);
          },
        })}
        screenOptions={{
          headerShown: true,
          headerTransparent: true,
          headerShadowVisible: false,
          headerTintColor: theme.colors.text,
          headerTitleStyle: { fontFamily: theme.fonts.titleSemi, fontSize: 15 },
          headerLargeTitleStyle: { fontFamily: theme.fonts.title, fontSize: 28 },
          headerBackButtonDisplayMode: "minimal",
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Screen
          name="(gazda)"
          options={{
            title: "Festival",
            headerShown: false,
            gestureEnabled: false,
            contentStyle: { backgroundColor: hostColors.background },
          }}
        />
        <Stack.Screen name="melodii/index" options={{ ...hostPageOptions, title: "Melodii noi" }} />
        <Stack.Screen name="melodii/[id]" options={{ ...hostPageOptions, title: "Piesă" }} />
        <Stack.Screen name="anunt" options={{ ...hostPageOptions, animation: "slide_from_right", title: "Anunț" }} />
        <Stack.Screen name="acces" options={{ title: "Acces" }} />
        <Stack.Screen name="setari" options={{ title: "Setări demo" }} />
        <Stack.Screen name="artist/index" options={{ title: "Piesele tale", headerLargeTitle: true }} />
        <Stack.Screen name="artist/[songId]/index" options={{ title: "Clipuri" }} />
        <Stack.Screen name="artist/[songId]/clip/[variantId]" options={{ title: "Clip" }} />
        <Stack.Screen name="artist/[songId]/kit/[variantId]" options={{ title: "Kit de fan" }} />
        <Stack.Screen name="fan/index" options={{ title: "Scanează codul" }} />
        <Stack.Screen name="fan/clipuri" options={{ title: "Clipurile mele" }} />
        <Stack.Screen name="fan/kit/[token]" options={{ title: "Invitație" }} />
        <Stack.Screen
          name="fan/kit/[token]/filmare"
          options={{ title: "Filmare", headerBackVisible: false, gestureEnabled: false }}
        />
        <Stack.Screen name="fan/kit/[token]/camera" options={{ title: "Cameră", headerShown: false }} />
        <Stack.Screen
          name="fan/clip/[id]"
          options={{ title: "Clipul tău", headerBackVisible: false, gestureEnabled: false }}
        />
        <Stack.Screen
          name="fan/clip/[id]/concurs"
          options={{
            title: "Concurs",
            presentation: "formSheet",
            sheetAllowedDetents: [0.5, 1],
            sheetGrabberVisible: true,
            sheetLargestUndimmedDetentIndex: "none",
            gestureEnabled: true,
            headerBackVisible: false,
            // The sheet sizes its scroll view to the full frame. UIKit insets it under the bar.
            headerTransparent: true,
            headerStyle: { backgroundColor: theme.colors.background },
          }}
        />
        <Stack.Screen name="tiktok-conectat" options={{ headerShown: false }} />
      </Stack>
      {source === "fixtures" && (
        <SafeAreaView edges={["bottom", "left", "right"]} style={styles.fixtureBanner}>
          <Text style={styles.fixtureLabel}>Date de probă</Text>
        </SafeAreaView>
      )}
      </View>
    </CampaignProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1 },
  fixtureBanner: { backgroundColor: theme.colors.surface },
  fixtureLabel: {
    color: theme.colors.artist,
    fontFamily: theme.fonts.body,
    fontSize: 13,
    paddingVertical: theme.spacing.xs,
    textAlign: "center",
  },
});
