import type { KitEntry, KitOpenResponse } from "@/api/types";

/**
 * How this phone films (plan/10, the 13:30 decision):
 * "camera" = in-app capture with the song playing; "selector" = the system camera or gallery.
 */
export type CaptureMode = "camera" | "selector";
export const CAPTURE_MODE: CaptureMode = "selector";

export interface OpenedKit {
  token: string;
  entry: KitEntry;
  kit: KitOpenResponse;
}

const opened = new Map<string, OpenedKit>();

/** The invitation stores the opened kit; the filming and upload screens read it back. */
export function rememberKit(value: OpenedKit): void {
  opened.set(value.token, value);
}

export function recallKit(token: string): OpenedKit | null {
  return opened.get(token) ?? null;
}
