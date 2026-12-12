export const API_ORIGIN: string = "https://reboot-antitoxic-tux.ngrok-free.dev";
export const PLACEHOLDER_ORIGIN = "https://seed.example";
export const IS_PLACEHOLDER_ORIGIN = API_ORIGIN === PLACEHOLDER_ORIGIN;

// The server is behind an ngrok tunnel during the build; this skips its HTML interstitial and should be removed when stable hosting exists.
export const EXTRA_REQUEST_HEADERS: Record<string, string> = {
  "ngrok-skip-browser-warning": "1",
};
