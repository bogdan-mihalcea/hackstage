<?php

namespace App\Lyrics;

use Illuminate\Support\Str;

class AlignWrittenLyrics
{
    public function align(array $rows, ?string $lyrics, bool $keepWritten = false): ?array
    {
        $lines = array_map(Str::squish(...), preg_split('/\R/u', $lyrics ?? '') ?: []);
        $lines = array_values(array_filter($lines, fn (string $line) => $line !== ''));
        if ($lines === []) {
            return null;
        }

        $words = array_merge(...array_column($rows, 'words'));
        usort($words, fn (array $a, array $b) => $a['start'] <=> $b['start']);
        $heard = array_map(self::normalize(...), array_column($words, 'word'));
        $significant = $this->significantWords($heard);
        $matches = [];
        $cursor = 0;

        foreach ($lines as $index => $line) {
            $written = explode(' ', $line);
            $tokens = array_map(self::normalize(...), $written);
            $wanted = $this->significantWords($tokens);
            $run = $this->bestRun($wanted, array_filter($significant, fn (int $offset) => $offset >= $cursor, ARRAY_FILTER_USE_KEY));
            if ($run === null) {
                continue;
            }

            [$first, $last] = $run;
            for ($offset = array_key_first($wanted) - 1; $offset >= 0 && $first > $cursor && $tokens[$offset] === $heard[$first - 1]; $offset--) {
                $first--;
            }
            for ($offset = array_key_last($wanted) + 1; isset($tokens[$offset], $heard[$last + 1]) && $tokens[$offset] === $heard[$last + 1]; $offset++) {
                $last++;
            }
            $cursor = $last + 1;

            $matches[$index] = [
                'start' => $words[$first]['start'],
                'end' => $words[$last]['end'],
                'text' => $line,
                'words' => $this->wordTimes($written, array_slice($words, $first, $last - $first + 1)),
            ];
        }

        if (! $keepWritten && count($matches) * 2 < count($lines)) {
            return null;
        }

        return $this->fillGaps($lines, $matches, $rows[0]['start'], $rows[array_key_last($rows)]['end']);
    }

    public static function normalize(string $text): string
    {
        $text = Str::lower(Str::ascii($text));

        return trim(preg_replace('/[^a-z0-9]+/', ' ', $text) ?? '');
    }

    private function significantWords(array $words): array
    {
        return array_filter($words, fn (string $word) => strlen(preg_replace('/[^a-z]/', '', $word) ?? '') >= 3);
    }

    private function bestRun(array $wanted, array $heard): ?array
    {
        if ($wanted === [] || $heard === []) {
            return null;
        }

        $offsets = array_keys($heard);
        $heard = array_values($heard);
        $count = count($heard);
        $costs = array_fill(0, $count + 1, 0);
        $starts = range(0, $count);
        $size = count($wanted);
        $targetLength = 0;

        // Word-level edit distance, allowing a free prefix before the matched run.
        foreach ($wanted as $word) {
            $nextCosts = [++$targetLength];
            $nextStarts = [0];
            foreach ($heard as $index => $candidate) {
                $column = $index + 1;
                $same = $word === $candidate
                    || levenshtein($word, $candidate) <= 0.25 * max(strlen($word), strlen($candidate));
                $cost = $costs[$index] + (int) ! $same;
                $start = $starts[$index];
                if ($cost > $costs[$column] + 1) {
                    $cost = $costs[$column] + 1;
                    $start = $starts[$column];
                }
                if ($cost > $nextCosts[$index] + 1) {
                    $cost = $nextCosts[$index] + 1;
                    $start = $nextStarts[$index];
                }
                $nextCosts[] = $cost;
                $nextStarts[] = $start;
            }
            $costs = $nextCosts;
            $starts = $nextStarts;
        }

        $best = 0.0;
        $run = null;
        for ($end = 1; $end <= $count; $end++) {
            $start = $starts[$end];
            $similarity = 1 - $costs[$end] / max($size, $end - $start);
            if ($start < $end && $similarity >= 0.75 && $similarity > $best) {
                $best = $similarity;
                $run = [$offsets[$start], $offsets[$end - 1]];
            }
        }

        return $run;
    }

    private function wordTimes(array $written, array $heard): array
    {
        // When token counts differ, place the written tokens between the heard starts.
        $stretch = (count($heard) - 1) / max(1, count($written) - 1);

        return array_map(function (string $word, int $index) use ($heard, $stretch): array {
            $position = min(count($heard) - 1, $index * $stretch);
            $low = (int) floor($position);
            $high = (int) ceil($position);
            $start = $heard[$low]['start'] + ($position - $low) * ($heard[$high]['start'] - $heard[$low]['start']);

            return compact('word', 'start');
        }, $written, array_keys($written));
    }

    private function fillGaps(array $lines, array $matches, float $firstStart, float $lastEnd): array
    {
        $start = $firstStart;
        $index = 0;
        foreach ($matches + [count($lines) => ['start' => $lastEnd]] as $next => $match) {
            $gap = $next - $index;
            if ($gap > 0) {
                $start = min($start, $match['start']);
                $step = ($match['start'] - $start) / $gap;
                for ($offset = 0; $offset < $gap; $offset++) {
                    $matches[$index + $offset] = [
                        'start' => $start + $offset * $step,
                        'end' => $start + ($offset + 1) * $step,
                        'text' => $lines[$index + $offset],
                        'words' => [],
                    ];
                }
            }
            $index = $next + 1;
            $start = $match['end'] ?? $lastEnd;
        }

        ksort($matches);

        return $matches;
    }
}
