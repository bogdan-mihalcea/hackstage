import { Asset } from "expo-asset";
import { File, Paths } from "expo-file-system";

import { ApiRequestError, mediaHeaders } from "@/api/http";
import { getServer } from "@/api/server";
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

  const { id: serverId } = getServer();
  const key = `${serverId}-${kitToken?.replace(/[^A-Za-z0-9_-]/g, "") || "x"}-${id}`;
  const destination = new File(Paths.cache, `fan-clip-${key}.mp4`);
  const known = fetchedThisRun.get(key);
  if (known) {
    const uri = await known.catch(() => null);
    if (!refresh && uri && destination.exists) return uri;
    if (fetchedThisRun.get(key) === known) fetchedThisRun.delete(key);
    // Another caller may have started the new download while this one waited.
    const restarted = fetchedThisRun.get(key);
    if (restarted) return restarted;
  }

  const download = downloadFanClip(videoUrl, fanKey, destination);
  fetchedThisRun.set(key, download);
  return download;
}

async function downloadFanClip(videoUrl: string, fanKey: string, destination: File): Promise<string> {
  try {
    if (destination.exists) destination.delete();
    const headers = await mediaHeaders(videoUrl, fanKey);
    const downloaded = await File.downloadFileAsync(videoUrl, destination, { headers });
    return downloaded.uri;
  } catch (error: unknown) {
    if (destination.exists) destination.delete();

    if (error instanceof ApiRequestError && error.kind === "access") throw error;

    const status = statusFromError(error);
    if (status === 401) {
      throw new ApiRequestError("Cod de acces greșit", "access", status);
    }
    if (status === 403) {
      throw new ApiRequestError(DOWNLOAD_ERROR, "server", status);
    }
    throw new Error(DOWNLOAD_ERROR);
  }
}
