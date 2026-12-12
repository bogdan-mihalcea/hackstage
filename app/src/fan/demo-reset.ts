import { Directory, File, Paths } from "expo-file-system";

import { clearFixtureFan } from "@/api";
import { clearFanKey } from "@/api/fan-key";
import { clearFanClipDownloads } from "@/fan/clip-file";
import { clearClipHistory } from "@/fan/clip-history";
import { finishKitAudioDownloads } from "@/fan/kit-audio";
import { clearRememberedKits } from "@/fan/kit-session";
import { clearAllPendingClips } from "@/fan/pending-clip";

export async function resetDemoState(): Promise<void> {
  await Promise.all([clearClipHistory(), clearAllPendingClips()]);
  await Promise.all([clearFanClipDownloads(), finishKitAudioDownloads()]);

  for (const item of Paths.cache.list()) {
    if (item instanceof File && /^(fan-clip-|kit-audio-)/.test(item.name)) item.delete();
    if (item instanceof Directory && (item.name === "Camera" || item.name === "ImagePicker")) item.delete();
  }

  await clearFanKey();
  clearRememberedKits();
  clearFixtureFan();
}
