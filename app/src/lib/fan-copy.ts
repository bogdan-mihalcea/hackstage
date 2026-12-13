import type { KitOpenResponse } from "@/api/types";

const roadPrompt = "Prinde un moment din drumul spre concert.";
const stockFanPrompt = "Filmează un obiect care îți amintește de piesă.";

export function fanFilmingPrompt({ title, artist, fan_prompt }: Pick<KitOpenResponse, "title" | "artist" | "fan_prompt">): string {
  if (fan_prompt.trim() && fan_prompt.trim() !== stockFanPrompt) return fan_prompt;
  return title === "Drumul de hârtie" && artist === "Mira de Hârtie"
    ? roadPrompt
    : "Alege un loc sau o lumină care se potrivește cu piesa.";
}

export function fanFilmingHint(prompt: string): string {
  return prompt === roadPrompt
    ? "Poate fi marea la apus sau luminile orașului. Fără oameni în cadru."
    : "Fără oameni în cadru.";
}
