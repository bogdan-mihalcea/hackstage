import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";

const FAN_KEY = "seed.fan-key";

let cached: string | undefined;
let storage = Promise.resolve();

function withStorage<T>(operation: () => Promise<T>): Promise<T> {
  const pending = storage.then(operation);
  storage = pending.then(() => undefined, () => undefined);
  return pending;
}

/**
 * The key that identifies this phone as a fan (`X-Fan-Key`). Made once, kept on the phone.
 * It is sent only through `request()`, so only to the configured server origin.
 */
export async function getFanKey(): Promise<string> {
  return withStorage(async () => {
    if (cached) return cached;
    const stored = await SecureStore.getItemAsync(FAN_KEY);
    if (stored) {
      cached = stored;
      return stored;
    }
    const created = Crypto.randomUUID();
    await SecureStore.setItemAsync(FAN_KEY, created);
    cached = created;
    return created;
  });
}

export function clearFanKey(): Promise<void> {
  return withStorage(async () => {
    await SecureStore.deleteItemAsync(FAN_KEY);
    cached = undefined;
  });
}
