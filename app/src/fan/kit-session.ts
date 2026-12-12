import * as Device from "expo-device";

import { readPendingClip } from "@/fan/pending-clip";

import { subscribe as subscribeServer } from "@/api/server";
import { subscribe as subscribeSource } from "@/api/source";
import type { KitEntry, KitOpenResponse } from "@/api/types";

/**
 * How this phone films (plan/10, the 13:30 decision):
 * "camera" = in-app capture with the song playing; "selector" = the system camera or gallery.
 */
export type CaptureMode = "camera" | "selector";
// A real phone films in the app; the simulator has no camera, so it uses the selector.
// A phone that fails the capture test is switched to "selector" here.
export const CAPTURE_MODE: CaptureMode = Device.isDevice ? "camera" : "selector";

/** The route where the fan films, for the capture mode of this phone. */
export const FILMING_PATH =
  CAPTURE_MODE === "camera" ? "/fan/kit/[token]/camera" : "/fan/kit/[token]/filmare";

// Both the invitation and a previous result can start a new recording.
export async function resolveFilmingPath(token: string) {
  const pending = CAPTURE_MODE === "camera" && await readPendingClip(token);
  return pending ? "/fan/kit/[token]/filmare" : FILMING_PATH;
}

export interface OpenedKit {
  token: string;
  entry: KitEntry;
  kit: KitOpenResponse;
}

const opened = new Map<string, OpenedKit>();
subscribeServer(clearRememberedKits);
subscribeSource(clearRememberedKits);

export function clearRememberedKits(): void {
  opened.clear();
}

/** The invitation stores the opened kit; the filming and upload screens read it back. */
export function rememberKit(value: OpenedKit): void {
  opened.set(value.token, value);
}

export function recallKit(token: string): OpenedKit | null {
  return opened.get(token) ?? null;
}
