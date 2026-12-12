export function secondsForVoiceOver(seconds: number): string {
  const count = Math.max(0, Math.floor(seconds));
  if (count === 1) return "o secundă";
  if (count < 20 || (count > 100 && count % 100 < 20)) return `${count} secunde`;
  return `${count} de secunde`;
}
