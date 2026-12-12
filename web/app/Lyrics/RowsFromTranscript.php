<?php

namespace App\Lyrics;

use Illuminate\Support\Str;

class RowsFromTranscript
{
    private const HALLUCINATIONS = [
        'multumim pentru vizionare', 'multumesc pentru vizionare', 'multumesc ca ati urmarit',
        'nu uitati sa va abonati', 'nu uitati sa dati like', 'subtitrare', 'subtitrari de',
        'thanks for watching', 'thank you for watching', 'don t forget to subscribe',
        'please like and subscribe', 'subtitles by', 'subtitles made by', 'translated by',
    ];

    public function __construct(private AlignWrittenLyrics $alignment = new AlignWrittenLyrics) {}

    public function build(array $segments, ?string $knownLyrics = null, bool $keepWritten = false): array
    {
        return $this->buildCleaned($this->cleanSegments($segments), $knownLyrics, $keepWritten);
    }

    public function buildCleaned(array $rows, ?string $knownLyrics = null, bool $keepWritten = false): array
    {
        if ($rows === []) {
            return [];
        }

        $rows = $this->alignment->align($rows, $knownLyrics, $keepWritten) ?? $this->shapeRows($rows);
        $refrain = $this->refrain($rows);

        $result = [];
        foreach ($rows as $index => $row) {
            $end = $this->displayEnd($row, $rows[$index + 1]['start'] ?? null);
            $result[$index] = [
                'id' => 'L'.($index + 1),
                'start' => round($row['start'], 2),
                'end' => round($end, 2),
                'text' => $row['text'],
                'section' => isset($refrain[$index]) ? 'refren' : 'strofa',
            ];
            if ($row['words'] !== []) {
                $result[$index]['words'] = array_map(fn (array $word) => [$word['word'], round($word['start'], 2)], $row['words']);
            }
        }

        return $result;
    }

    public function cleanSegments(array $segments): array
    {
        $rows = [];
        foreach ($segments as $segment) {
            $start = $segment['start'] ?? null;
            $end = $segment['end'] ?? null;
            if (! $this->isTime($start) || ! $this->isTime($end) || $end <= $start) {
                continue;
            }

            $words = $this->timedWords(is_array($segment['words'] ?? null) ? $segment['words'] : []);
            $text = Str::squish(is_string($segment['text'] ?? null) ? $segment['text'] : implode(' ', array_column($words, 'word')));
            $normalized = AlignWrittenLyrics::normalize($text);
            if ($words === [] || $normalized === '' || $this->isHallucination($normalized, $end - $start)) {
                continue;
            }

            $rows[] = compact('start', 'end', 'text', 'words', 'normalized');
        }

        usort($rows, fn (array $a, array $b) => $a['start'] <=> $b['start']);

        $distinct = [];
        foreach ($rows as $row) {
            $previous = $distinct[count($distinct) - 1] ?? null;
            if ($previous !== null && $row['normalized'] === $previous['normalized']) {
                $gap = round($row['start'] - $previous['end'], 6);
                if ($gap < 0.3 || $gap > 6) {
                    continue;
                }
            }
            $distinct[] = $row;
        }

        return $distinct;
    }

    private function isTime(mixed $value): bool
    {
        return (is_float($value) || is_int($value)) && is_finite($value) && $value >= 0;
    }

    private function timedWords(array $words): array
    {
        $result = [];
        foreach ($words as $word) {
            $text = is_string($word['word'] ?? null) ? trim($word['word']) : '';
            $start = $word['start'] ?? null;
            $end = $word['end'] ?? null;
            if ($text !== '' && $this->isTime($start) && $this->isTime($end) && $end >= $start) {
                $result[] = ['word' => $text, 'start' => $start, 'end' => $end];
            }
        }

        usort($result, fn (array $a, array $b) => $a['start'] <=> $b['start']);

        return $result;
    }

    private function isHallucination(string $normalized, float $duration): bool
    {
        foreach (self::HALLUCINATIONS as $phrase) {
            if (str_contains(' '.$normalized.' ', ' '.$phrase.' ')) {
                return true;
            }
        }

        $words = explode(' ', $normalized);
        $count = count($words);

        return $count > 9 * $duration
            || ($count >= 10 && max(array_count_values($words)) * 2 >= $count);
    }

    private function shapeRows(array $rows): array
    {
        $split = [];
        foreach ($rows as $index => $row) {
            array_push($split, ...$this->splitRow($row, $rows[$index + 1]['start'] ?? null));
        }

        $result = [];
        $pending = null;
        foreach ($split as $index => $row) {
            // A short row is carried into the next row, which can itself be merged.
            $row = $pending ?? $row;
            $pending = null;
            $next = $split[$index + 1] ?? null;
            if ($next !== null
                && $this->displayEnd($row, $next['start']) - $row['start'] < 1.3
                && $next['start'] - $row['end'] < 0.5
                && count($row['words']) + count($next['words']) <= 9) {
                $pending = [
                    'start' => $row['start'],
                    'end' => $next['end'],
                    'text' => $row['text'].' '.$next['text'],
                    'words' => $this->timedWords(array_merge($row['words'], $next['words'])),
                ];

                continue;
            }
            $result[] = $row;
        }

        return $result;
    }

    private function splitRow(array $row, ?float $nextStart): array
    {
        $length = count($row['words']);
        if ($length <= 9) {
            return [$row];
        }

        $parts = [];
        $remaining = $row['words'];
        for ($count = (int) ceil($length / 9); $count > 1; $count--) {
            $ideal = count($remaining) / $count;
            $min = max(3, (int) floor($ideal) - 1, count($remaining) - 9 * ($count - 1));
            $max = min(9, (int) ceil($ideal) + 1, count($remaining) - 3 * ($count - 1));
            $bestPause = -INF;
            $cut = $min;
            for ($index = $min; $index <= $max; $index++) {
                $previous = $remaining[$index - 1];
                $pause = $remaining[$index]['start'] - $previous['end'];
                $pause += str_ends_with($previous['word'], ',') ? 0.15 : 0;
                if ([$pause, -abs($index - $ideal)] > [$bestPause, -abs($cut - $ideal)]) {
                    $bestPause = $pause;
                    $cut = $index;
                }
            }
            $parts[] = array_splice($remaining, 0, $cut);
        }
        $parts[] = $remaining;

        $result = [];
        foreach ($parts as $index => $words) {
            $part = [
                'start' => $index === 0 ? $row['start'] : $words[0]['start'],
                'end' => $words[array_key_last($words)]['end'],
                'text' => implode(' ', array_column($words, 'word')),
                'words' => $words,
            ];
            $following = $parts[$index + 1][0]['start'] ?? $nextStart;
            if ($length <= 14 && $this->displayEnd($part, $following) - $part['start'] < 1.3) {
                return [$row];
            }
            $result[] = $part;
        }

        return $result;
    }

    public function displayEnd(array $row, ?float $nextStart, ?float $lastWordStart = null): float
    {
        $lastWord = $lastWordStart ?? $row['words'][count($row['words'] ?? []) - 1]['start'] ?? null;
        $end = $lastWord === null ? $row['end'] : $lastWord + 1.2;

        return max($row['start'] + 0.5, min($nextStart ?? INF, $end));
    }

    public function refrain(array $rows): array
    {
        if ($rows === []) {
            return [];
        }

        $texts = array_map(fn (array $row) => AlignWrittenLyrics::normalize($row['text']), $rows);
        $refrain = [];
        $count = count($rows);

        for ($i = 0; $i < $count - 1; $i++) {
            for ($j = $i + 2; $j < $count - 1; $j++) {
                if ($rows[$j]['start'] - $rows[$i]['start'] > 10
                    && $rows[$j + 1]['start'] - $rows[$i + 1]['start'] > 10
                    && $this->similarRows($texts[$i], $texts[$j])
                    && $this->similarRows($texts[$i + 1], $texts[$j + 1])) {
                    $refrain[$i] = $refrain[$i + 1] = $refrain[$j] = $refrain[$j + 1] = true;
                }
            }
        }

        if ($refrain !== []) {
            // A pre-chorus comes back too, but less often than the hook: keep the lines repeated most.
            $marked = array_keys($refrain);
            $repeats = [];
            foreach ($marked as $i) {
                $repeats[$i] = count(array_filter($marked, fn (int $j) => $this->similarRows($texts[$i], $texts[$j])));
            }
            $threshold = max(2, 0.6 * max($repeats));

            return array_filter($refrain, fn (int $i) => $repeats[$i] >= $threshold, ARRAY_FILTER_USE_KEY);
        }

        $words = array_map(fn (string $text) => explode(' ', $text), $texts);
        $frequencies = array_count_values(array_merge(...$words));
        $scores = array_map(fn (array $row) => array_sum(array_map(fn (string $word) => $frequencies[$word] - 1, $row)) / count($row), $words);
        $best = [-1, 0];
        $start = 0;
        for ($length = min(2, $count); $length <= min(4, $count); $length++) {
            for ($index = 0; $index <= $count - $length; $index++) {
                $score = [array_sum(array_slice($scores, $index, $length)) / $length, $length];
                if ($score > $best) {
                    $best = $score;
                    $start = $index;
                }
            }
        }

        return array_fill($start, $best[1], true);
    }

    private function similarRows(string $first, string $second): bool
    {
        return levenshtein($first, $second) <= 0.15 * max(strlen($first), strlen($second));
    }
}
