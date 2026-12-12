import { getApiOrigin } from "@/api/server";
import type { KitEntry } from "@/api/types";
import type { DataSource } from "@/api/source";
import { PLACEHOLDER_ORIGIN } from "@/config";

const KIT_TOKEN = /^[A-Za-z0-9_-]{6,64}$/;

export function parseKitLink(
  value: string,
  allowedOrigins: string[],
): { token: string; entry: KitEntry } | null {
  let url: URL;

  try {
    url = new URL(value);
  } catch {
    return null;
  }

  if (
    url.protocol !== "https:" ||
    url.username.length > 0 ||
    url.password.length > 0 ||
    !allowedOrigins.some((origin) => {
      try {
        return new URL(origin).origin === url.origin;
      } catch {
        return false;
      }
    })
  ) {
    return null;
  }

  const match = /^\/k\/([A-Za-z0-9_-]{6,64})$/.exec(url.pathname);
  if (!match || !KIT_TOKEN.test(match[1])) return null;

  return {
    token: match[1],
    entry: url.searchParams.get("e") === "qr" ? "qr" : "link",
  };
}

export function allowedKitOrigins(source: DataSource): string[] {
  const origin = getApiOrigin();
  return source === "fixtures" ? [origin, PLACEHOLDER_ORIGIN] : [origin];
}
