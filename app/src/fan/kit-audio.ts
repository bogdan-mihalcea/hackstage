import { Asset } from "expo-asset";
import { File, Paths } from "expo-file-system";

import { ApiRequestError, mediaHeaders } from "@/api/http";
import { getServer } from "@/api/server";
import { getSource } from "@/api/source";

const PREPARE_ERROR = "Nu am putut pregăti piesa. Încearcă din nou.";
const downloads = new Map<string, Promise<string>>();

export async function finishKitAudioDownloads(): Promise<void> {
  await Promise.allSettled(downloads.values());
}

function statusFromError(error: unknown): number | undefined {
  if (!(error instanceof Error)) return undefined;
  const match = error.message.match(/(?:HTTP|status(?: has)?|response has status)\D{0,8}(\d{3})/i);
  return match ? Number(match[1]) : undefined;
}

function cacheToken(token: string): string {
  return token.replace(/[^\p{L}\p{N}._-]+/gu, "_") || "kit";
}

export async function fetchKitAudioFile({
  token,
  audioUrl,
}: {
  token: string;
  audioUrl: string;
}): Promise<string> {
  if ((await getSource()) === "fixtures") {
    try {
      const asset = Asset.fromModule(require("../../assets/fixtures/kit-audio-sample.m4a"));
      const downloadedAsset = await asset.downloadAsync();
      if (!downloadedAsset.localUri) throw new Error(PREPARE_ERROR);
      return downloadedAsset.localUri;
    } catch {
      throw new Error(PREPARE_ERROR);
    }
  }

  const { id } = getServer();
  const destination = new File(Paths.cache, `kit-audio-${id}-${cacheToken(token)}.m4a`);
  // The camera can open while the preview is still preparing the same excerpt.
  const pending = downloads.get(destination.uri);
  if (pending) return pending;
  if (destination.exists) return destination.uri;

  const download = downloadKitAudio(audioUrl, destination);
  downloads.set(destination.uri, download);
  try {
    return await download;
  } finally {
    downloads.delete(destination.uri);
  }
}

async function downloadKitAudio(audioUrl: string, destination: File): Promise<string> {
  try {
    const headers = await mediaHeaders(audioUrl);
    const downloaded = await File.downloadFileAsync(audioUrl, destination, { headers });
    return downloaded.uri;
  } catch (error: unknown) {
    if (destination.exists) destination.delete();

    if (error instanceof ApiRequestError && error.kind === "access") throw error;

    const status = statusFromError(error);
    if (status === 401) {
      throw new ApiRequestError("Cod de acces greșit", "access", status);
    }
    if (status === 403) {
      throw new ApiRequestError(PREPARE_ERROR, "server", status);
    }
    throw new Error(PREPARE_ERROR);
  }
}
