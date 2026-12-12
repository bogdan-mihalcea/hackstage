import * as Crypto from "expo-crypto";
import { Directory, File, Paths } from "expo-file-system";
import { writeAsStringAsync } from "expo-file-system/legacy";

import { getApiOrigin, subscribe as subscribeServer } from "@/api/server";
import { getCurrentSource, subscribe as subscribeSource, type DataSource } from "@/api/source";

export interface ClipHistoryItem {
  id: number;
  token: string;
  title: string;
  artist: string;
  readyAt: number;
}

interface ClipHistoryScope {
  source: DataSource;
  origin: string;
}

const MAX_CLIPS = 20;
const MAX_TEXT_LENGTH = 160;
const listeners = new Set<() => void>();
let scope: ClipHistoryScope = { source: getCurrentSource(), origin: getApiOrigin() };
let storage = Promise.resolve();

export function getClipHistoryScope(): ClipHistoryScope {
  const source = getCurrentSource();
  const origin = getApiOrigin();
  if (scope.source !== source || scope.origin !== origin) scope = { source, origin };
  return scope;
}

export function subscribeClipHistoryScope(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function invalidateScope(): void {
  scope = { ...getClipHistoryScope() };
  for (const listener of listeners) listener();
}

subscribeSource(invalidateScope);
subscribeServer(invalidateScope);

function withStorage<T>(operation: () => Promise<T>): Promise<T> {
  const pending = storage.then(operation);
  storage = pending.then(() => undefined, () => undefined);
  return pending;
}

function historyDirectory(): Directory {
  return new Directory(Paths.document, "fan-clip-history");
}

async function historyFile({ source, origin }: ClipHistoryScope, fanKey: string): Promise<File> {
  // Use a one-way namespace so the directory contains no credentials.
  const namespace = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    JSON.stringify(["fan-clip-history", source, origin, fanKey]),
  );
  return new File(historyDirectory(), `${namespace}.json`);
}

function isHistoryItem(value: unknown): value is ClipHistoryItem {
  if (typeof value !== "object" || value === null || Object.keys(value).length !== 5) return false;
  const { id, token, title, artist, readyAt } = value as Partial<ClipHistoryItem>;
  return typeof id === "number" && Number.isSafeInteger(id) && id > 0
    && typeof token === "string" && /^[A-Za-z0-9_-]{6,64}$/.test(token)
    && typeof title === "string" && title.length > 0 && title.length <= MAX_TEXT_LENGTH
    && typeof artist === "string" && artist.length > 0 && artist.length <= MAX_TEXT_LENGTH
    && typeof readyAt === "number" && Number.isSafeInteger(readyAt) && readyAt > 0 && readyAt <= 8.64e15;
}

async function readFile(file: File): Promise<ClipHistoryItem[]> {
  if (!file.exists) return [];
  const items: unknown = JSON.parse(await file.text());
  if (!Array.isArray(items) || items.length > MAX_CLIPS || !items.every(isHistoryItem)) {
    throw new Error("Invalid clip history.");
  }
  return items;
}

export function readClipHistory(expectedScope: ClipHistoryScope, fanKey: string): Promise<ClipHistoryItem[]> {
  return withStorage(async () => {
    if (expectedScope !== getClipHistoryScope()) return [];
    const items = await readFile(await historyFile(expectedScope, fanKey));
    return expectedScope === getClipHistoryScope() ? items : [];
  });
}

export function rememberClipInHistory(
  expectedScope: ClipHistoryScope,
  fanKey: string,
  { id, token, title, artist }: Omit<ClipHistoryItem, "readyAt">,
): Promise<void> {
  const readyAt = Date.now();
  return withStorage(async () => {
    if (expectedScope !== getClipHistoryScope()) return;
    const item: ClipHistoryItem = {
      id,
      token,
      title: title.trim().slice(0, MAX_TEXT_LENGTH),
      artist: artist.trim().slice(0, MAX_TEXT_LENGTH),
      readyAt,
    };
    if (!isHistoryItem(item)) throw new Error("Invalid ready clip.");
    const file = await historyFile(expectedScope, fanKey);
    const items = await readFile(file);
    if (expectedScope !== getClipHistoryScope()) return;

    // The sample reuses 501. A rebuilt server can also reuse an ID for a different kit.
    const existing = items.find((clip) => clip.id === id);
    if (existing?.token === token) return;
    const next = [item, ...items.filter((clip) => clip.id !== id)].slice(0, MAX_CLIPS);
    historyDirectory().create({ idempotent: true });
    await writeAsStringAsync(file.uri, JSON.stringify(next));
  });
}

export function clearClipHistory(): Promise<void> {
  invalidateScope();
  return withStorage(async () => {
    const directory = historyDirectory();
    if (directory.exists) directory.delete();
  });
}
