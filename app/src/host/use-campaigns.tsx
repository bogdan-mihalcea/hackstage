import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "expo-router";

import { api } from "@/api";
import { clearAccess, hasServerAccess } from "@/api/access";
import { ApiRequestError } from "@/api/http";
import { getServer, subscribe as subscribeServer } from "@/api/server";
import { getSource, subscribe as subscribeSource } from "@/api/source";
import type { CampaignListItem } from "@/api/types";

type CampaignResult =
  | { kind: "loading" }
  | { kind: "error"; attempt: number }
  | { kind: "ready"; campaigns: CampaignListItem[]; attempt: number };

type CampaignContextValue = {
  hasAccess: boolean;
  result: CampaignResult;
  refreshing: boolean;
  loadOnFocus: (reuseCampaigns?: boolean) => () => void;
  refresh: () => void;
  retry: () => void;
  openCampaign: (campaign: CampaignListItem) => void;
};

const CampaignContext = createContext<CampaignContextValue | null>(null);

export function CampaignProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [hasAccess, setHasAccess] = useState(false);
  const [result, setResult] = useState<CampaignResult>({ kind: "loading" });
  const [attempt, setAttempt] = useState(0);
  const revision = useRef(0);

  const refresh = useCallback(() => {
    revision.current += 1;
    setAttempt((value) => value + 1);
  }, []);

  const invalidate = useCallback(() => {
    setResult({ kind: "loading" });
    refresh();
  }, [refresh]);

  useEffect(() => {
    const invalidateScope = () => {
      setHasAccess(false);
      invalidate();
    };
    const unsubscribeServer = subscribeServer(invalidateScope);
    const unsubscribeSource = subscribeSource(invalidateScope);
    return () => {
      unsubscribeServer();
      unsubscribeSource();
    };
  }, [invalidate]);

  const loadOnFocus = useCallback((reuseCampaigns = false) => {
    let active = true;
    const server = getServer();
    const requestRevision = revision.current;
    const isCurrent = () => active && server === getServer() && revision.current === requestRevision;

    async function loadCampaigns() {
      try {
        const source = await getSource();
        const allowed = source === "fixtures" || await hasServerAccess(server);
        if (!isCurrent()) return;
        if (!allowed) {
          setHasAccess(false);
          setResult({ kind: "loading" });
          router.replace("/acces");
          return;
        }

        setHasAccess(true);
        if (reuseCampaigns) return;
        const { campaigns } = await api.campaigns();
        if (isCurrent()) setResult({ kind: "ready", attempt, campaigns });
      } catch (error: unknown) {
        if (!isCurrent()) return;
        if (error instanceof ApiRequestError && error.kind === "access") {
          setHasAccess(false);
          setResult({ kind: "loading" });
          await clearAccess(server).catch(() => undefined);
          if (isCurrent()) router.replace({ pathname: "/acces", params: { motiv: "respins" } });
          return;
        }
        setResult({ kind: "error", attempt });
      }
    }

    void loadCampaigns();
    return () => { active = false; };
  }, [attempt, router]);

  const openCampaign = useCallback(({ kit }: CampaignListItem) => {
    router.push({ pathname: "/fan/kit/[token]", params: { token: kit.token, entry: "buton" } });
  }, [router]);

  return (
    <CampaignContext.Provider value={{
      hasAccess, result, refreshing: result.kind !== "loading" && result.attempt !== attempt,
      loadOnFocus, refresh, retry: invalidate, openCampaign,
    }}>
      {children}
    </CampaignContext.Provider>
  );
}

export function useCampaigns() {
  const value = useContext(CampaignContext);
  if (!value) throw new Error("Festival screens require CampaignProvider.");
  return value;
}
