import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, type AppStateStatus } from "react-native";

import { api } from "@/api";
import type { LotResponse } from "@/api/types";

const POLL_INTERVAL_MS = 2_000;

function lotIsRendering(lot: LotResponse | null): boolean {
  return Boolean(
    lot?.variants.some((variant) =>
      variant.versions.some(
        (version) => version.render_status === "in_coada" || version.render_status === "randare",
      ),
    ),
  );
}

export function useLot(songId: number) {
  const [lot, setLot] = useState<LotResponse | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isActive, setIsActive] = useState(AppState.currentState === "active");
  const lotRef = useRef<LotResponse | null>(null);
  const mountedRef = useRef(false);
  const songIdRef = useRef(songId);
  const inFlightRef = useRef<{ songId: number; promise: Promise<void> } | null>(null);
  songIdRef.current = songId;

  const refetch = useCallback((): Promise<void> => {
    const inFlight = inFlightRef.current;
    if (inFlight) {
      if (inFlight.songId === songId) return inFlight.promise;
      return inFlight.promise.then(() => {
        if (songIdRef.current !== songId || !mountedRef.current) return;
        return refetch();
      });
    }

    if (!lotRef.current) setIsLoading(true);
    const request = Promise.resolve().then(async () => {
      try {
        const response = await api.lot(songId);
        if (!mountedRef.current || songIdRef.current !== songId) return;
        lotRef.current = response;
        setLot(response);
        setError(null);
      } catch (requestError: unknown) {
        if (!mountedRef.current || songIdRef.current !== songId) return;
        setError(requestError);
      } finally {
        if (mountedRef.current && songIdRef.current === songId) setIsLoading(false);
        if (inFlightRef.current?.promise === request) inFlightRef.current = null;
      }
    });
    inFlightRef.current = { songId, promise: request };
    return request;
  }, [songId]);

  useEffect(() => {
    mountedRef.current = true;
    void refetch();
    return () => {
      mountedRef.current = false;
    };
  }, [refetch]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      const wasActive = isActive;
      const nextIsActive = nextState === "active";
      setIsActive(nextIsActive);
      if (!wasActive && nextIsActive) void refetch();
    });
    return () => subscription.remove();
  }, [isActive, refetch]);

  useEffect(() => {
    if (!isActive || !lotIsRendering(lot)) return;
    const interval = setInterval(() => void refetch(), POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [isActive, lot, refetch]);

  return { lot, error, isLoading, refetch };
}
