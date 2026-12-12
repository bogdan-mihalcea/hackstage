import * as SecureStore from "expo-secure-store";
import { Directory, File, Paths } from "expo-file-system";

import { getServer } from "@/api/server";
import { getCurrentSource } from "@/api/source";
import type { FanClipSource } from "@/api/types";
import { SERVERS } from "@/config";

export interface PendingFanClip {
  token: string;
  requestId: string;
  fileUri: string;
  fileName: string;
  mimeType: string;
  durationMs: number;
  audioOffsetMs: number;
  source: FanClipSource;
  fanClipId: number | null;
}

export interface NewPendingFanClip extends Omit<PendingFanClip, "fileUri" | "fileName" | "fanClipId"> {
  sourceUri: string;
  fileName: string;
}

const KEY_PREFIX = "seed.fan-pending.";
const FIXTURE_KEY_PREFIX = "seed.fan-pending-fixtures.";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RECORDING_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}-.+$/i;
const ALLOWED_KEYS = [
  "token",
  "requestId",
  "fileUri",
  "fileName",
  "mimeType",
  "durationMs",
  "audioOffsetMs",
  "source",
  "fanClipId",
] as const;

let storage = Promise.resolve();

function withStorage<T>(operation: () => Promise<T>): Promise<T> {
  const pending = storage.then(operation);
  storage = pending.then(() => undefined, () => undefined);
  return pending;
}

function storageKey(token: string): string {
  if (getCurrentSource() === "fixtures") return `${FIXTURE_KEY_PREFIX}${token}`;
  const { id } = getServer();
  // Keep the original key for recordings made before server selection existed.
  return id === SERVERS[0].id ? `${KEY_PREFIX}${token}` : `${KEY_PREFIX}${id}.${token}`;
}

// SecureStore cannot enumerate keys. Keep an index of the records made or opened by this build.
function keyIndex(): Directory {
  return new Directory(Paths.document, "fan-pending-keys");
}

function legacyResetMarker(): File {
  return new File(Paths.document, "fan-pending-legacy-cleared");
}

function indexKey(key: string): void {
  const directory = keyIndex();
  directory.create({ idempotent: true });
  const marker = new File(directory, key);
  if (!marker.exists) marker.create();
}

async function deletePendingKey(key: string): Promise<void> {
  await SecureStore.deleteItemAsync(key);
  const marker = new File(keyIndex(), key);
  if (marker.exists) marker.delete();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isLocalFileUri(value: string): boolean {
  try {
    return new URL(value).protocol === "file:";
  } catch {
    return false;
  }
}

function parsePendingClip(value: string | null, token: string): PendingFanClip | null {
  if (!value) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    if (!isRecord(parsed)) return null;
    const keys = Object.keys(parsed).sort();
    const expectedKeys = [...ALLOWED_KEYS].sort();
    if (keys.length !== expectedKeys.length || keys.some((key, index) => key !== expectedKeys[index])) return null;
    if (
      parsed.token !== token ||
      typeof parsed.token !== "string" ||
      typeof parsed.requestId !== "string" || !UUID_PATTERN.test(parsed.requestId) ||
      typeof parsed.fileUri !== "string" || !isLocalFileUri(parsed.fileUri) ||
      typeof parsed.fileName !== "string" || parsed.fileName.length === 0 || parsed.fileName.includes("/") || parsed.fileName.includes("\\") ||
      typeof parsed.mimeType !== "string" || !parsed.mimeType.startsWith("video/") ||
      typeof parsed.durationMs !== "number" || !Number.isSafeInteger(parsed.durationMs) || parsed.durationMs < 3_000 ||
      typeof parsed.audioOffsetMs !== "number" || !Number.isSafeInteger(parsed.audioOffsetMs) || parsed.audioOffsetMs < 0 ||
      (parsed.source !== "camera" && parsed.source !== "fisier") ||
      !(parsed.fanClipId === null || (typeof parsed.fanClipId === "number" && Number.isSafeInteger(parsed.fanClipId) && parsed.fanClipId > 0))
    ) {
      return null;
    }
    return parsed as unknown as PendingFanClip;
  } catch {
    return null;
  }
}

function safeFileName(name: string): string {
  const leaf = name.split(/[\\/]/).pop() || "filmare.mp4";
  const cleaned = leaf.replace(/[^\p{L}\p{N}._-]+/gu, "_").replace(/^\.+/, "");
  return (cleaned || "filmare.mp4").slice(-180);
}

export async function savePendingClip(input: NewPendingFanClip): Promise<PendingFanClip> {
  if (!input.token || !UUID_PATTERN.test(input.requestId)) throw new TypeError("Invalid pending fan clip identity.");
  if (!isLocalFileUri(input.sourceUri)) throw new TypeError("The selected video must be a local file.");

  const key = storageKey(input.token);
  return withStorage(async () => {
    const existing = await readPendingClipAtKey(key, input.token);
    if (existing) throw new Error("A pending fan clip already exists for this kit.");

    const fileName = `${input.requestId}-${safeFileName(input.fileName)}`;
    const destination = new File(Paths.document, fileName);
    try {
      await new File(input.sourceUri).copy(destination);
      const record: PendingFanClip = {
        token: input.token,
        requestId: input.requestId,
        fileUri: destination.uri,
        fileName,
        mimeType: input.mimeType,
        durationMs: input.durationMs,
        audioOffsetMs: input.audioOffsetMs,
        source: input.source,
        fanClipId: null,
      };
      if (!parsePendingClip(JSON.stringify(record), input.token)) {
        throw new TypeError("Invalid pending fan clip record.");
      }
      indexKey(key);
      await SecureStore.setItemAsync(key, JSON.stringify(record));
      return record;
    } catch (error: unknown) {
      if (destination.exists) destination.delete();
      throw error;
    }
  });
}

export async function readPendingClip(token: string): Promise<PendingFanClip | null> {
  const key = storageKey(token);
  return withStorage(() => readPendingClipAtKey(key, token));
}

async function readPendingClipAtKey(key: string, token: string): Promise<PendingFanClip | null> {
  const value = await SecureStore.getItemAsync(key);
  const record = parsePendingClip(value, token);
  if (record && (!legacyResetMarker().exists || new File(keyIndex(), key).exists)) {
    indexKey(key);
    return record;
  }
  // Keys from older builds can only be deleted once their token is known.
  if (value !== null) await deletePendingKey(key);
  return null;
}

export async function updatePendingClipId(token: string, fanClipId: number): Promise<PendingFanClip | null> {
  if (!Number.isSafeInteger(fanClipId) || fanClipId <= 0) throw new TypeError("Invalid fan clip id.");
  return updatePendingClip(token, { fanClipId });
}

export async function replacePendingClipRequestId(token: string, requestId: string): Promise<PendingFanClip | null> {
  if (!UUID_PATTERN.test(requestId)) throw new TypeError("Invalid fan clip request id.");
  return updatePendingClip(token, { requestId, fanClipId: null });
}

function updatePendingClip(token: string, changes: Partial<Pick<PendingFanClip, "requestId" | "fanClipId">>) {
  const key = storageKey(token);
  return withStorage(async () => {
    const record = await readPendingClipAtKey(key, token);
    if (!record) return null;
    return updatePendingClipAtKey(key, record, changes);
  });
}

async function updatePendingClipAtKey(
  key: string,
  record: PendingFanClip,
  changes: Partial<Pick<PendingFanClip, "requestId" | "fanClipId">>,
): Promise<PendingFanClip> {
  const updated = { ...record, ...changes };
  await SecureStore.setItemAsync(key, JSON.stringify(updated));
  return updated;
}

export async function clearPendingClip(token: string): Promise<void> {
  const key = storageKey(token);
  return withStorage(async () => {
    const record = await readPendingClipAtKey(key, token);
    await clearPendingClipAtKey(key, record);
  });
}

async function clearPendingClipAtKey(key: string, record: PendingFanClip | null): Promise<void> {
  if (record) {
    const file = new File(record.fileUri);
    if (file.exists) file.delete();
  }
  await deletePendingKey(key);
}

/** Once the result screen owns an accepted upload, it also owns cleaning it up. */
export function openPendingClipWait(token: string, clipId: number) {
  const key = storageKey(token);
  let ownedRecording: PendingFanClip | null = null;
  const recording = withStorage(async () => {
    const record = await readPendingClipAtKey(key, token);
    ownedRecording = record?.fanClipId === clipId ? record : null;
    return ownedRecording;
  });

  async function readOwnedRecording(): Promise<PendingFanClip | null> {
    if (!ownedRecording) return null;
    const current = await readPendingClipAtKey(key, token);
    return current?.requestId === ownedRecording.requestId && current.fanClipId === ownedRecording.fanClipId
      ? current
      : null;
  }

  return {
    recording,
    replaceRequestId(requestId: string): Promise<PendingFanClip | null> {
      if (!UUID_PATTERN.test(requestId)) throw new TypeError("Invalid fan clip request id.");
      return withStorage(async () => {
        const record = await readOwnedRecording();
        if (!record || !new File(record.fileUri).exists) return null;
        const updated = await updatePendingClipAtKey(key, record, { requestId, fanClipId: null });
        ownedRecording = updated;
        return updated;
      });
    },
    discard() {
      return withStorage(async () => {
        const record = await readOwnedRecording();
        if (record) await clearPendingClipAtKey(key, record);
        ownedRecording = null;
      });
    },
  };
}

export function clearAllPendingClips(): Promise<void> {
  return withStorage(async () => {
    const legacy = legacyResetMarker();
    if (!legacy.exists) legacy.create();
    for (const file of Paths.document.list()) {
      if (file instanceof File && RECORDING_NAME.test(file.name)) file.delete();
    }
    const directory = keyIndex();
    if (!directory.exists) return;
    for (const marker of directory.list()) {
      if (marker instanceof File && (marker.name.startsWith(KEY_PREFIX) || marker.name.startsWith(FIXTURE_KEY_PREFIX))) {
        await deletePendingKey(marker.name);
      }
    }
    directory.delete();
  });
}
