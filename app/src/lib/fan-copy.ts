import type { KitOpenResponse } from "@/api/types";

const stockFanPrompt = "Filmează un obiect care îți amintește de piesă.";

export function fanFilmingPrompt({ title, artist, fan_prompt }: Pick<KitOpenResponse, "title" | "artist" | "fan_prompt">): string {
  if (fan_prompt.trim() && fan_prompt !== stockFanPrompt) return fan_prompt;
  return title === "Drumul de hârtie" && artist === "Mira de Hârtie"
    ? "Prinde luminile orașului în drum spre concert."
    : "Alege un loc sau o lumină care se potrivește cu piesa.";
}
