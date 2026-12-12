import * as SecureStore from "expo-secure-store";

export interface DemoAccess {
  user: string;
  password: string;
}

const ACCESS_KEY = "seed.demo-access";

let accessCache: DemoAccess | null | undefined;
let accessPromise: Promise<DemoAccess | null> | undefined;
let accessGeneration = 0;

function parseAccess(value: string | null): DemoAccess | null {
  if (!value) return null;

  try {
    const parsed: unknown = JSON.parse(value);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "user" in parsed &&
      "password" in parsed &&
      typeof parsed.user === "string" &&
      typeof parsed.password === "string"
    ) {
      return { user: parsed.user, password: parsed.password };
    }
  } catch {
    return null;
  }

  return null;
}

export async function getAccess(): Promise<DemoAccess | null> {
  if (accessCache !== undefined) return accessCache;
  if (accessPromise) return accessPromise;

  const generation = accessGeneration;
  const pending = SecureStore.getItemAsync(ACCESS_KEY)
    .then((value) => {
      const parsed = parseAccess(value);
      if (generation !== accessGeneration) return accessCache ?? null;
      accessCache = parsed;
      return parsed;
    })
    .catch(() => {
      if (generation !== accessGeneration) return accessCache ?? null;
      accessCache = null;
      return null;
    });

  accessPromise = pending;
  try {
    return await pending;
  } finally {
    if (accessPromise === pending) accessPromise = undefined;
  }
}

export async function saveAccess(access: DemoAccess): Promise<void> {
  const generation = ++accessGeneration;
  const nextAccess = { user: access.user, password: access.password };
  accessCache = nextAccess;
  try {
    await SecureStore.setItemAsync(ACCESS_KEY, JSON.stringify(access));
  } catch (error) {
    if (generation === accessGeneration) accessCache = null;
    throw error;
  }
}

export async function clearAccess(): Promise<void> {
  const generation = ++accessGeneration;
  accessCache = null;
  try {
    await SecureStore.deleteItemAsync(ACCESS_KEY);
  } catch (error) {
    if (generation === accessGeneration) accessCache = null;
    throw error;
  }
}

function utf8Bytes(value: string): number[] {
  const bytes: number[] = [];

  for (let index = 0; index < value.length; ) {
    let codePoint = value.codePointAt(index) ?? 0;
    index += codePoint > 0xffff ? 2 : 1;

    if (codePoint >= 0xd800 && codePoint <= 0xdfff) codePoint = 0xfffd;

    if (codePoint <= 0x7f) {
      bytes.push(codePoint);
    } else if (codePoint <= 0x7ff) {
      bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
    } else if (codePoint <= 0xffff) {
      bytes.push(
        0xe0 | (codePoint >> 12),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    } else {
      bytes.push(
        0xf0 | (codePoint >> 18),
        0x80 | ((codePoint >> 12) & 0x3f),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    }
  }

  return bytes;
}

function encodeBase64(bytes: number[]): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let encoded = "";

  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index];
    const hasSecond = index + 1 < bytes.length;
    const hasThird = index + 2 < bytes.length;
    const second = hasSecond ? bytes[index + 1] : 0;
    const third = hasThird ? bytes[index + 2] : 0;
    const block = (first << 16) | (second << 8) | third;

    encoded += alphabet[(block >> 18) & 0x3f];
    encoded += alphabet[(block >> 12) & 0x3f];
    encoded += hasSecond ? alphabet[(block >> 6) & 0x3f] : "=";
    encoded += hasThird ? alphabet[block & 0x3f] : "=";
  }

  return encoded;
}

export function basicAuthHeader(access: DemoAccess): string {
  return `Basic ${encodeBase64(utf8Bytes(`${access.user}:${access.password}`))}`;
}
