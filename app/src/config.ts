export const SERVERS = [
  { id: "principal", label: "Principal", origin: "https://reboot-antitoxic-tux.ngrok-free.dev", auth: "public" },
  { id: "rezerva", label: "Rezervă", origin: "https://rewrite-hedge-pretender.ngrok-free.dev", auth: "basic" },
] as const;

export type ServerId = (typeof SERVERS)[number]["id"];

export const PLACEHOLDER_ORIGIN: string = "https://seed.example";
export const IS_PLACEHOLDER_ORIGIN = SERVERS[0].origin === PLACEHOLDER_ORIGIN;

// The server is behind an ngrok tunnel during the build; this skips its HTML interstitial and should be removed when stable hosting exists.
export const EXTRA_REQUEST_HEADERS: Record<string, string> = {
  "ngrok-skip-browser-warning": "1",
};
