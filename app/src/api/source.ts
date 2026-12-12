import * as SecureStore from "expo-secure-store";

import { IS_PLACEHOLDER_ORIGIN } from "@/config";

export type DataSource = "fixtures" | "server";

const SOURCE_KEY = "seed.api-source";
const defaultSource: DataSource = IS_PLACEHOLDER_ORIGIN ? "fixtures" : "server";
const listeners = new Set<(source: DataSource) => void>();

let sourceValue: DataSource = defaultSource;
let sourceLoaded = false;
let sourcePromise: Promise<DataSource> | undefined;

function isDataSource(value: string | null): value is DataSource {
  return value === "fixtures" || value === "server";
}

function notify(source: DataSource): void {
  for (const listener of listeners) listener(source);
}

export async function getSource(): Promise<DataSource> {
  if (!__DEV__) return "server";
  if (sourceLoaded) return sourceValue;
  if (sourcePromise) return sourcePromise;

  const pending = SecureStore.getItemAsync(SOURCE_KEY)
    .then((storedValue) => {
      sourceValue = isDataSource(storedValue) ? storedValue : defaultSource;
      sourceLoaded = true;
      return sourceValue;
    })
    .catch(() => {
      sourceValue = defaultSource;
      sourceLoaded = true;
      return sourceValue;
    });

  sourcePromise = pending;
  try {
    return await pending;
  } finally {
    if (sourcePromise === pending) sourcePromise = undefined;
  }
}

export async function setSource(source: DataSource): Promise<DataSource> {
  if (!__DEV__) {
    sourceValue = "server";
    sourceLoaded = true;
    notify("server");
    return "server";
  }

  await SecureStore.setItemAsync(SOURCE_KEY, source);
  sourceValue = source;
  sourceLoaded = true;
  notify(source);
  return source;
}

export function subscribe(listener: (source: DataSource) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
