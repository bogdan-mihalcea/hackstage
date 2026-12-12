import { useEffect, useState } from "react";
import { Stack } from "expo-router";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { BricolageGrotesque_600SemiBold } from "@expo-google-fonts/bricolage-grotesque/600SemiBold";
import { BricolageGrotesque_800ExtraBold } from "@expo-google-fonts/bricolage-grotesque/800ExtraBold";

import { getAccess } from "@/api/access";
import { theme } from "@/theme";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [accessRead, setAccessRead] = useState(false);
  const [fontsLoaded, fontError] = useFonts({
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_800ExtraBold,
  });

  useEffect(() => {
    let active = true;

    void getAccess()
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
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      />
    </>
  );
}
