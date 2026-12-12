import * as SecureStore from "expo-secure-store";
import { File, Paths } from "expo-file-system";

import { getServer } from "@/api/server";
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
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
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

function storageKey(token: string): string {
  const { id } = getServer();
  // Keep the original key for recordings made before server selection existed.
  return id === SERVERS[0].id ? `${KEY_PREFIX}${token}` : `${KEY_PREFIX}${id}.${token}`;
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
  const existing = await SecureStore.getItemAsync(key);
  if (existing !== null) throw new Error("A pending fan clip already exists for this kit.");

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
    await SecureStore.setItemAsync(key, JSON.stringify(record));
    return record;
  } catch (error: unknown) {
    if (destination.exists) destination.delete();
    throw error;
  }
}

export async function readPendingClip(token: string): Promise<PendingFanClip | null> {
  return readPendingClipAtKey(storageKey(token), token);
}

async function readPendingClipAtKey(key: string, token: string): Promise<PendingFanClip | null> {
  const value = await SecureStore.getItemAsync(key);
  const record = parsePendingClip(value, token);
  if (value !== null && record === null) await SecureStore.deleteItemAsync(key);
  return record;
}

export async function updatePendingClipId(token: string, fanClipId: number): Promise<PendingFanClip | null> {
  if (!Number.isSafeInteger(fanClipId) || fanClipId <= 0) throw new TypeError("Invalid fan clip id.");
  const key = storageKey(token);
  const record = await readPendingClipAtKey(key, token);
  if (!record) return null;
  const updated = { ...record, fanClipId };
  await SecureStore.setItemAsync(key, JSON.stringify(updated));
  return updated;
}

export async function replacePendingClipRequestId(token: string, requestId: string): Promise<PendingFanClip | null> {
  if (!UUID_PATTERN.test(requestId)) throw new TypeError("Invalid fan clip request id.");
  const key = storageKey(token);
  const record = await readPendingClipAtKey(key, token);
  if (!record) return null;
  const updated = { ...record, requestId, fanClipId: null };
  await SecureStore.setItemAsync(key, JSON.stringify(updated));
  return updated;
}

export async function clearPendingClip(token: string): Promise<void> {
  const key = storageKey(token);
  const record = await readPendingClipAtKey(key, token);
  if (record) {
    const file = new File(record.fileUri);
    if (file.exists) file.delete();
  }
  await SecureStore.deleteItemAsync(key);
}
