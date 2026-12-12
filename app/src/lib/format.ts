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

function numericNoun(count: number, singular: string, plural: string): string {
  const value = Math.max(0, Math.floor(count));
  if (value === 1) return `1 ${singular}`;
  const lastTwo = value % 100;
  const needsDe = value >= 20 && !(value >= 100 && lastTwo >= 1 && lastTwo <= 19);
  return `${value}${needsDe ? " de" : ""} ${plural}`;
}

export function formatClipCount(count: number): string {
  return numericNoun(count, "clip", "clipuri");
}

export function formatApprovalCount(count: number): string {
  const value = Math.max(0, Math.floor(count));
  return value === 1 ? "1 aprobat" : `${value} aprobate`;
}

export function formatCorrectionCount(count: number): string {
  const value = Math.max(0, Math.floor(count));
  return value === 1 ? "o corectură" : numericNoun(value, "corectură", "corecturi");
}

export function formatElementCount(count: number): string {
  const value = Math.max(0, Math.floor(count));
  return value === 1 ? "un element" : numericNoun(value, "element", "elemente");
}

export function formatCampaignEndDate(value: string): string {
  const date = new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "short" }).format(new Date(value));
  const time = new Intl.DateTimeFormat("ro-RO", { hour: "2-digit", minute: "2-digit" }).format(new Date(value));
  return `${date}, ${time}`;
}

export function formatTikTokMetrics(metrics: {
  views: number;
  likes: number;
  comments: number;
  shares: number;
}): string[] {
  return [
    numericNoun(metrics.views, "vizualizare", "vizualizări"),
    numericNoun(metrics.likes, "like", "like-uri"),
    numericNoun(metrics.comments, "comentariu", "comentarii"),
    numericNoun(metrics.shares, "distribuire", "distribuiri"),
  ];
}

export function formatSpokenSeconds(seconds: number): string {
  const value = Math.max(0, Math.floor(seconds));
  return value === 1 ? "o secundă" : numericNoun(value, "secundă", "secunde");
}

export function formatSpokenMinutes(minutes: number): string {
  const value = Math.max(0, Math.floor(minutes));
  return value === 1 ? "un minut" : numericNoun(value, "minut", "minute");
}

export function formatTimeForVoice(seconds: number): string {
  const value = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(value / 60);
  const remainder = value % 60;
  if (minutes === 0) return formatSpokenSeconds(value);
  return remainder === 0
    ? formatSpokenMinutes(minutes)
    : `${formatSpokenMinutes(minutes)} și ${formatSpokenSeconds(remainder)}`;
}

export function formatIntervalForVoice(start: number, end: number): string {
  return `de la ${formatTimeForVoice(start)} la ${formatTimeForVoice(end)}`;
}

export function kindLabel(kind: FragmentKind): string {
  return kind === "vers" ? "Vers" : "Refren";
}

export function formatLabel(format: VariantFormat): string {
  switch (format) {
    case "pov":
      return "POV";
    case "mesaj":
      return "Mesaj netrimis";
    case "tranzitie":
      return "Tăietură pe accent";
  }
}
