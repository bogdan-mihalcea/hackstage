import { useEffect, useRef, useState } from "react";
import { Redirect, Stack, usePathname } from "expo-router";
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from "expo-status-bar";

import { getAccess } from "@/api/access";
import { theme } from "@/theme";

void SplashScreen.preventAutoHideAsync();

interface AccessState {
  pathname: string;
  hasAccess: boolean;
}

export default function RootLayout() {
  const pathname = usePathname();
  const [accessState, setAccessState] = useState<AccessState | null>(null);
  const didHideSplash = useRef(false);

  useEffect(() => {
    let active = true;

    void getAccess()
      .then((access) => {
        if (active) setAccessState({ pathname, hasAccess: access !== null });
      })
      .finally(() => {
        if (active && !didHideSplash.current) {
          didHideSplash.current = true;
          void SplashScreen.hideAsync();
        }
      });

    return () => {
      active = false;
    };
  }, [pathname]);

  const currentAccessState = accessState?.pathname === pathname ? accessState : null;

  if (!currentAccessState) return null;

  if (!currentAccessState.hasAccess && pathname !== "/acces") {
    return (
      <>
        <StatusBar style="light" />
        <Redirect href="/acces" />
      </>
    );
  }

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
