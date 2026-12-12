<?php

namespace App\Songs;

use App\Models\Song;
use RuntimeException;

class PickFragments
{
    /**
     * @return array<int, array{position: int, author: string, kind: string, start: float, end: float, line_ids: array<int, string>, reason: string, fan_prompt: string}>
     */
    public function pick(Song $song): array
    {
        $lyrics = array_values($song->lyrics ?? []);
        $chorus = $this->firstSectionRun($lyrics, 'refren');
        if ($chorus === []) {
            throw new RuntimeException('Nu am găsit un refren marcat în versurile piesei.');
        }

        $chorusStart = array_search($chorus[0]['id'], array_column($lyrics, 'id'), true);
        $entryLine = $chorusStart > 0 ? $lyrics[$chorusStart - 1] : null;
        if (($entryLine['section'] ?? null) !== 'strofa') {
            $entryLine = null;
        }

        $refrenLines = $this->fitRun(array_merge($entryLine ? [$entryLine] : [], $chorus));
        if ($refrenLines === []) {
            throw new RuntimeException('Refrenul marcat nu are o durată potrivită pentru clip.');
        }

        $usedIds = array_column($refrenLines, 'id');
        $verseLines = $this->findVerseRun($lyrics, $usedIds);
        if ($verseLines === []) {
            throw new RuntimeException('Nu am găsit o strofă marcată, separată de refren, cu durată potrivită.');
        }

        return [
            $this->fragmentData(1, 'vers', $verseLines),
            $this->fragmentData(2, 'refren', $refrenLines),
        ];
    }

    /**
     * @param  array<int, array<string, mixed>>  $lyrics
     * @return array<int, array<string, mixed>>
     */
    private function firstSectionRun(array $lyrics, string $section): array
    {
        foreach ($lyrics as $index => $line) {
            if (($line['section'] ?? null) !== $section) {
                continue;
            }

            $run = [];
            for ($cursor = $index; isset($lyrics[$cursor]) && ($lyrics[$cursor]['section'] ?? null) === $section; $cursor++) {
                $run[] = $lyrics[$cursor];
            }

            return $run;
        }

        return [];
    }

    /**
     * Keep a contiguous prefix that fits the requested length range.
     *
     * @param  array<int, array<string, mixed>>  $lines
     * @return array<int, array<string, mixed>>
     */
    private function fitRun(array $lines): array
    {
        $best = [];
        for ($length = 1; $length <= count($lines); $length++) {
            $candidate = array_slice($lines, 0, $length);
            $duration = $this->duration($candidate);

            if ($duration > 15) {
                break;
            }

            if ($duration >= 7) {
                $best = $candidate;
            }
        }

        return $best;
    }

    /**
     * @param  array<int, array<string, mixed>>  $lyrics
     * @param  array<int, string>  $excludedIds
     * @return array<int, array<string, mixed>>
     */
    private function findVerseRun(array $lyrics, array $excludedIds): array
    {
        $runs = [];
        $run = [];

        foreach ($lyrics as $line) {
            if (($line['section'] ?? null) === 'strofa' && ! in_array($line['id'], $excludedIds, true)) {
                $run[] = $line;
            } else {
                if ($run !== []) {
                    $runs[] = $run;
                    $run = [];
                }
            }
        }

        if ($run !== []) {
            $runs[] = $run;
        }

        foreach ($runs as $candidateRun) {
            $candidate = $this->fitRun($candidateRun);
            if ($candidate !== []) {
                return $candidate;
            }
        }

        return [];
    }

    /**
     * @param  array<int, array<string, mixed>>  $lines
     */
    private function duration(array $lines): float
    {
        return (float) $lines[array_key_last($lines)]['end'] - (float) $lines[0]['start'];
    }

    /**
     * @param  array<int, array<string, mixed>>  $lines
     * @return array{position: int, author: string, kind: string, start: float, end: float, line_ids: array<int, string>, reason: string, fan_prompt: string}
     */
    private function fragmentData(int $position, string $kind, array $lines): array
    {
        $reason = $kind === 'refren'
            ? 'Am ales acest fragment din prima secțiune de refren marcată, folosind regula de durată.'
            : 'Am ales acest fragment dintr-o secțiune de strofă marcată, folosind regula de durată.';

        return [
            'position' => $position,
            'author' => 'simulat',
            'kind' => $kind,
            'start' => round((float) $lines[0]['start'], 2),
            'end' => round((float) $lines[array_key_last($lines)]['end'], 2),
            'line_ids' => array_values(array_column($lines, 'id')),
            'reason' => $reason,
            'fan_prompt' => 'Filmează un obiect care îți amintește de piesă.',
        ];
    }
}
