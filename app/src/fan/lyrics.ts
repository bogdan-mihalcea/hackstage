import type { LyricLine } from "@/api/types";

export function currentLyricLine(
  lyrics: LyricLine[],
  positionSeconds: number,
): LyricLine | null {
  return lyrics.find((line) => line.start <= positionSeconds && positionSeconds < line.end) ?? null;
}

export function currentLyricWordIndex(line: LyricLine, positionSeconds: number): number {
  return line.words?.findLastIndex(([, start]) => start <= positionSeconds) ?? -1;
}
