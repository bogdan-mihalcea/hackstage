import { useEffect, useState } from "react";
import { useRouter } from "expo-router";

import { getAccess } from "@/api/access";

export function useRequireAccess(): boolean {
  const router = useRouter();
  const [hasAccess, setHasAccess] = useState(false);

  useEffect(() => {
    let active = true;

    void getAccess().then((access) => {
      if (!active) return;
      if (access === null) {
        router.replace("/acces");
      } else {
        setHasAccess(true);
      }
    });

    return () => {
      active = false;
    };
  }, [router]);

  return hasAccess;
}
