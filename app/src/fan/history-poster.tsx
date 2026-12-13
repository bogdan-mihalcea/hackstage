import { useEffect, useState } from "react";
import { Image, type ImageSource } from "expo-image";
import { StyleSheet } from "react-native";

import { api } from "@/api";
import { clearAccess, getAccess } from "@/api/access";
import { ApiRequestError, mediaHeaders } from "@/api/http";
import { getServer } from "@/api/server";
import { getClipHistoryScope } from "@/fan/clip-history";

type HistoryScope = ReturnType<typeof getClipHistoryScope>;

export interface HistoryPosterSession {
  id: number;
  scope: HistoryScope;
  fanKey: string;
  isFocused: () => boolean;
}

const fixturePoster = require("../../assets/fixtures/fan-clip-sample-poster.jpg");

async function loadPoster(
  clipId: number,
  { scope, fanKey }: HistoryPosterSession,
  isCurrent: () => boolean,
): Promise<ImageSource | null> {
  if (scope.source !== "server" || !isCurrent()) return null;

  const server = getServer();
  const access = server.auth === "basic" ? await getAccess() : null;
  if (!isCurrent() || (server.auth === "basic" && !access)) return null;

  const clip = await api.fanClip(clipId, fanKey).catch(async (error: unknown) => {
    // Drop all visible posters on denial, but never clear a later login.
    if (access && error instanceof ApiRequestError && error.kind === "access" && isCurrent()
      && access === await getAccess() && isCurrent()) {
      await clearAccess(server);
    }
    return null;
  });
  if (!isCurrent() || clip?.id !== clipId || clip.status !== "gata") return null;
  const uri = clip.poster_url;
  if (typeof uri !== "string" || !uri) return null;

  const headers = await mediaHeaders(uri, fanKey);
  if (!isCurrent()) return null;
  if (access && access !== await getAccess()) return null;
  if (!isCurrent()) return null;

  return { uri, headers };
}

export function HistoryPoster({ clipId, session }: { clipId: number; session: HistoryPosterSession }) {
  const [source, setSource] = useState<ImageSource | null>(null);

  useEffect(() => {
    let active = true;
    const isCurrent = () => active && session.isFocused() && session.scope === getClipHistoryScope();

    void loadPoster(clipId, session, isCurrent)
      .then((poster) => { if (isCurrent()) setSource(poster); })
      .catch(() => undefined);

    return () => { active = false; };
  }, [clipId, session]);

  return source ? (
    <Image
      accessible={false}
      cachePolicy="none"
      contentFit="cover"
      recyclingKey={`${session.id}:${clipId}`}
      source={source}
      style={StyleSheet.absoluteFill}
    />
  ) : null;
}

export function HistoryFixturePoster() {
  return (
    <Image
      accessible={false}
      cachePolicy="none"
      contentFit="cover"
      source={fixturePoster}
      style={StyleSheet.absoluteFill}
    />
  );
}
