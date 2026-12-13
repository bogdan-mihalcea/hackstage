import { useEffect, useState, useSyncExternalStore } from "react";
import { useIsFocused, useRouter } from "expo-router";

import { hasServerAccess } from "@/api/access";
import { getServer, subscribe as subscribeServer, type Server } from "@/api/server";
import { getCurrentSource, subscribe } from "@/api/source";

export function useRequireAccess(): boolean {
  const router = useRouter();
  const isFocused = useIsFocused();
  const source = useSyncExternalStore(subscribe, getCurrentSource, getCurrentSource);
  const server = useSyncExternalStore(subscribeServer, getServer, getServer);
  const [allowedServer, setAllowedServer] = useState<Server | null>(null);

  useEffect(() => {
    if (source === "fixtures") {
      setAllowedServer(null);
      return;
    }
    if (!isFocused) return;
    let active = true;

    void hasServerAccess(server).then((allowed) => {
      if (!active || server !== getServer() || getCurrentSource() !== "server") return;
      setAllowedServer(allowed ? server : null);
      if (!allowed) {
        router.replace("/acces");
      }
    });

    return () => {
      active = false;
    };
  }, [isFocused, router, server, source]);

  return source === "fixtures" || allowedServer === server || (server.auth === "public" && isFocused);
}
