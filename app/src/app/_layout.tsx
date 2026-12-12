import { useEffect, useState } from "react";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";

import { getAccess } from "@/api/access";
import { theme } from "@/theme";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [accessRead, setAccessRead] = useState(false);

  useEffect(() => {
    let active = true;

    void getAccess()
      .finally(() => {
        if (active) {
          setAccessRead(true);
          void SplashScreen.hideAsync();
        }
      });

    return () => {
      active = false;
    };
  }, []);

  if (!accessRead) return null;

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
