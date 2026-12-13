import { Asset } from "expo-asset";
import * as Crypto from "expo-crypto";
import { File, Paths } from "expo-file-system";

import { ApiRequestError, mediaHeaders, requireRequestScope, unauthorizedError } from "@/api/http";
import { getServer, type Server } from "@/api/server";
import { getSource } from "@/api/source";

const DOWNLOAD_ERROR = "Nu am putut descărca clipul. Încearcă din nou.";

// Downloads of this app run. After a server's database is rebuilt its clip ids start again, so a file
// is tied to its kit as well, and a file left by an earlier run is never reused.
const fetchedThisRun = new Map<string, Promise<string>>();

export async function clearFanClipDownloads(): Promise<void> {
  await Promise.allSettled(fetchedThisRun.values());
  fetchedThisRun.clear();
}

function statusFromError(error: unknown): number | undefined {
  if (!(error instanceof Error)) return undefined;
  const match = error.message.match(/(?:HTTP|status(?: has)?|response has status)\D{0,8}(\d{3})/i);
  return match ? Number(match[1]) : undefined;
}

export async function fetchFanClipFile({
  id,
  kitToken,
  videoUrl,
  fanKey,
  refresh = false,
}: {
  id: number;
  kitToken?: string;
  videoUrl: string;
  fanKey: string;
  refresh?: boolean;
}): Promise<string> {
  const server = getServer();
  if ((await getSource()) === "fixtures") {
    try {
      const asset = Asset.fromModule(require("../../assets/fixtures/fan-clip-sample.mp4"));
      const downloadedAsset = await asset.downloadAsync();
      if (!downloadedAsset.localUri) throw new Error(DOWNLOAD_ERROR);
      return downloadedAsset.localUri;
    } catch {
      throw new Error(DOWNLOAD_ERROR);
    }
  }

  // The filename can appear in the share sheet. Avoid a stable identifier across a fan's clips.
  const key = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    JSON.stringify([server.origin, fanKey, kitToken, id]),
  );
  requireRequestScope(server.origin);
  const headers = await mediaHeaders(videoUrl, fanKey);
  requireRequestScope(server.origin);
  const destination = new File(Paths.cache, `fan-clip-${key}.mp4`);
  const known = fetchedThisRun.get(key);
  if (known) {
    const uri = await known.catch(() => null);
    requireRequestScope(server.origin);
    if (!refresh && uri && destination.exists) return uri;
    if (fetchedThisRun.get(key) === known) fetchedThisRun.delete(key);
    // Another caller may have started the new download while this one waited.
    const restarted = fetchedThisRun.get(key);
    if (restarted) {
      const restartedUri = await restarted;
      requireRequestScope(server.origin);
      return restartedUri;
    }
  }

  const download = downloadFanClip(videoUrl, destination, headers, server);
  fetchedThisRun.set(key, download);
  const uri = await download;
  requireRequestScope(server.origin);
  return uri;
}

async function downloadFanClip(
  videoUrl: string,
  destination: File,
  headers: Record<string, string>,
  server: Server,
): Promise<string> {
  try {
    if (destination.exists) destination.delete();
    const downloaded = await File.downloadFileAsync(videoUrl, destination, { headers });
    return downloaded.uri;
  } catch (error: unknown) {
    if (destination.exists) destination.delete();
    requireRequestScope(server.origin);

    const status = statusFromError(error);
    if (status === 401) {
      throw unauthorizedError(server);
    }
    if (status === 403) {
      throw new ApiRequestError(DOWNLOAD_ERROR, "server", status);
    }
    throw new Error(DOWNLOAD_ERROR);
  }
}
