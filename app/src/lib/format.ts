import type { FragmentKind, VariantFormat } from "@/api/types";

export function formatSeconds(seconds: number): string {
  const value = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(value / 60);
  const remainder = String(value % 60).padStart(2, "0");
  return `${minutes}:${remainder}`;
}

export function formatInterval(start: number, end: number): string {
  return `${formatSeconds(start)}–${formatSeconds(end)}`;
}

export function kindLabel(kind: FragmentKind): string {
  return kind === "vers" ? "Vers" : "Refren";
}

export function formatLabel(format: VariantFormat): string {
  switch (format) {
    case "pov":
      return "Scenă POV";
    case "mesaj":
      return "Mesaj netrimis";
    case "tranzitie":
      return "Tranziție pe accent";
  }
}
