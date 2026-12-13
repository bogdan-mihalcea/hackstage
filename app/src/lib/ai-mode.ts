import type { AiMode } from "@/api/types";

export function aiLabelForMode(mode: AiMode) {
  switch (mode) {
    case "claude":
      return "Claude";
    case "codex":
      return "Codex";
    case "simulat":
      return "AI simulat";
    default:
      return "AI";
  }
}
