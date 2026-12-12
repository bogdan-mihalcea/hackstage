import { Asset } from "expo-asset";
import { File, Paths } from "expo-file-system";

import { ApiRequestError, mediaHeaders } from "@/api/http";
import { getServer } from "@/api/server";
import { getSource } from "@/api/source";

const DOWNLOAD_ERROR = "Nu am putut descărca clipul. Încearcă din nou.";

function statusFromError(error: unknown): number | undefined {
  if (!(error instanceof Error)) return undefined;
  const match = error.message.match(/(?:HTTP|status(?: has)?|response has status)\D{0,8}(\d{3})/i);
  return match ? Number(match[1]) : undefined;
}

export async function fetchFanClipFile({
  id,
  videoUrl,
  fanKey,
}: {
  id: number;
  videoUrl: string;
  fanKey: string;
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
  const destination = new File(Paths.cache, `fan-clip-${serverId}-${id}.mp4`);
  if (destination.exists) return destination.uri;

  try {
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
