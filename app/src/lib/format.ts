import type { FragmentKind, TikTokVideo, VariantFormat } from "@/api/types";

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
  return formatDayAndTime(new Date(value));
}

export function formatCampaignEndDateForVoice(value: string): string {
  const date = new Date(value);
  const day = new Intl.DateTimeFormat("ro-RO", { dateStyle: "long" }).format(date);
  return `${day}, ora ${formatReadTime(date)}`;
}

export function formatCampaignTimeLeft(end: string, now: number): string | null {
  const remaining = Date.parse(end) - now;
  const minute = 60_000;
  const hour = 60 * minute;
  if (!(remaining > 0 && remaining < 48 * hour)) return null;
  if (remaining < minute) return "Sub un minut";
  if (remaining === minute) return "Mai e un minut";
  if (remaining < hour) return `Mai sunt ${Math.ceil(remaining / minute)} min`;
  if (remaining < 2 * hour) {
    const minutes = Math.floor((remaining - hour) / minute);
    return minutes ? `Mai ai 1 h ${minutes} min` : "Mai e o oră";
  }
  return `Mai sunt ${Math.floor(remaining / hour)} h`;
}

export function formatReadTime(date: Date): string {
  return new Intl.DateTimeFormat("ro-RO", { hour: "2-digit", minute: "2-digit" }).format(date);
}

function formatDayAndTime(date: Date): string {
  const day = new Intl.DateTimeFormat("ro-RO", { day: "numeric", month: "short" }).format(date);
  return `${day}, ${formatReadTime(date)}`;
}

export function formatTikTokVideoMeta({ created_at, duration, views }: TikTokVideo): string {
  const date = created_at == null ? null : new Date(typeof created_at === "number" ? created_at * 1000 : created_at);
  return [
    date && Number.isFinite(date.getTime()) ? formatDayAndTime(date) : null,
    typeof duration === "number" && Number.isFinite(duration) ? `${duration} s` : null,
    typeof views === "number" && Number.isFinite(views) ? numericNoun(views, "vizualizare", "vizualizări") : null,
  ].filter(Boolean).join(" · ");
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
