import { useEffect, useState, useSyncExternalStore } from "react";
import { useIsFocused, useRouter } from "expo-router";

import { getAccess } from "@/api/access";
import { getCurrentSource, subscribe } from "@/api/source";

export function useRequireAccess(): boolean {
  const router = useRouter();
  const isFocused = useIsFocused();
  const source = useSyncExternalStore(subscribe, getCurrentSource, getCurrentSource);
  const [hasServerAccess, setHasServerAccess] = useState(false);

  useEffect(() => {
    if (source === "fixtures") {
      setHasServerAccess(false);
      return;
    }
    if (!isFocused) return;
    let active = true;

    void getAccess().then((access) => {
      if (!active) return;
      setHasServerAccess(access !== null);
      if (access === null) {
        router.replace("/acces");
      }
    });

    return () => {
      active = false;
    };
  }, [isFocused, router, source]);

  return source === "fixtures" || hasServerAccess;
}
