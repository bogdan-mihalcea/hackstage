<?php

namespace App\Lyrics;

class MergeSyncedTimes
{
    private const MIN_ROW_GAP = 0.2;

    public function __construct(private RowsFromTranscript $transcript = new RowsFromTranscript) {}

    /**
     * @return array{source: string, rows: array, offset: ?float, verified: int, with_words: int, replaced_by_transcript: int, transcript_rows: int}
     */
    public function merge(array $synced, array $segments): array
    {
        $cleaned = $this->transcript->cleanSegments($segments);
        if ($cleaned === []) {
            foreach ($synced as &$row) {
                unset($row['words']);
            }
            unset($row);

            return $this->result($this->finish($synced, preserveSections: true), 'internet');
        }

        $heard = $this->heardWords($cleaned);
        $written = array_map(fn (array $row) => explode(' ', $row['text']), $synced);
        $normalized = array_map(fn (array $words) => array_map(AlignWrittenLyrics::normalize(...), $words), $written);
        $offset = $this->offset($synced, $normalized, $heard);
        $lines = [];
        $verified = 0;

        foreach ($synced as $index => $row) {
            $start = $row['start'] + $offset;
            $end = ($synced[$index + 1]['start'] ?? $row['end']) + $offset;
            $matches = $this->match($normalized[$index], $this->wordsBetween($heard, $start - 1, $end + 0.5));
            $score = count($matches) / count($written[$index]);
            $verified += (int) ($score >= 0.4);

            $first = $score >= 0.4 ? ($matches[0] ?? $start) : $start;
            $line = [
                'text' => $row['text'],
                'start' => max(0, abs($first - $start) <= 1 ? $first : $start),
                'end' => $row['end'] + $offset,
            ];
            if ($score >= 0.6) {
                $line['written'] = $written[$index];
                $line['matches'] = $matches;
            }

            $weakMatch = $score < 0.6
                && array_filter(array_intersect_key($normalized[$index], $matches), fn (string $word) => $this->letters($word) >= 3) === [];
            $lines[] = ['row' => $line, 'score' => $score, 'start' => $start, 'end' => $end, 'weak_match' => $weakMatch];
        }

        $transcript = $this->transcript->buildCleaned($cleaned);
        if ($verified < 0.3 * count($synced)) {
            return $this->result($this->finish($transcript), 'transcriere', $offset, $verified, inserted: count($transcript));
        }

        [$rows, $replaced, $inserted] = $this->replaceRegions($lines, $heard, $transcript);

        return $this->result($this->finish($rows), 'internet', $offset, $verified, $replaced, $inserted);
    }

    private function heardWords(array $segments): array
    {
        $heard = [];
        foreach (array_merge(...array_column($segments, 'words')) as $word) {
            $norm = AlignWrittenLyrics::normalize($word['word']);
            if ($norm !== '') {
                $heard[] = ['norm' => $norm, 'start' => $word['start'], 'end' => $word['end']];
            }
        }

        usort($heard, fn (array $a, array $b) => $a['start'] <=> $b['start']);

        return $heard;
    }

    private function offset(array $synced, array $normalized, array $heard): float
    {
        $atZero = $this->offsetScore($synced, $normalized, $heard, 0);
        $best = [...$atZero, 0];
        $offset = 0;
        for ($tenths = -120; $tenths <= 120; $tenths++) {
            $score = [...$this->offsetScore($synced, $normalized, $heard, $tenths / 10), -abs($tenths)];
            if ($score > $best) {
                $best = $score;
                $offset = $tenths;
            }
        }

        // The hit window already tolerates ordinary word-boundary jitter.
        return abs($offset) > 5 && $best[0] >= 0.3 * count($synced) && $best[0] >= $atZero[0] + 5
            ? $offset / 10
            : 0.0;
    }

    private function offsetScore(array $synced, array $normalized, array $heard, float $offset): array
    {
        $hits = 0;
        $distance = 0.0;
        foreach ($synced as $index => $row) {
            $target = $row['start'] + $offset;
            $nearest = INF;
            foreach ($this->wordsBetween($heard, $target - 0.5, $target + 0.500001) as $word) {
                if ($this->similar($normalized[$index][0], $word['norm'])) {
                    $nearest = min($nearest, abs($target - $word['start']));
                }
            }
            if ($nearest < INF) {
                $hits++;
                $distance += $nearest;
            }
        }

        return [$hits, -round($distance, 6)];
    }

    private function wordsBetween(array $heard, float $start, float $end): array
    {
        $first = 0;
        $last = count($heard);
        while ($first < $last) {
            $middle = intdiv($first + $last, 2);
            if ($heard[$middle]['start'] < $start) {
                $first = $middle + 1;
            } else {
                $last = $middle;
            }
        }

        $words = [];
        for ($index = $first; isset($heard[$index]) && $heard[$index]['start'] < $end; $index++) {
            $words[] = $heard[$index];
        }

        return $words;
    }

    private function match(array $written, array $heard): array
    {
        $matches = [];
        $cursor = 0;
        foreach ($written as $index => $word) {
            for ($candidate = $cursor; isset($heard[$candidate]); $candidate++) {
                if ($this->similar($word, $heard[$candidate]['norm'])) {
                    $matches[$index] = $heard[$candidate]['start'];
                    $cursor = $candidate + 1;
                    break;
                }
            }
        }

        return $matches;
    }

    private function similar(string $first, string $second): bool
    {
        if ($first === $second) {
            return true;
        }

        $letters = min($this->letters($first), $this->letters($second));

        return $letters >= 4 && levenshtein($first, $second) <= ($letters >= 7 ? 2 : 1);
    }

    private function letters(string $word): int
    {
        return strlen(preg_replace('/[^a-z]/', '', $word));
    }

    private function replaceRegions(array $lines, array $heard, array $transcript): array
    {
        $rows = [];
        $replaced = 0;
        $inserted = 0;
        $first = 0;

        while (isset($lines[$first])) {
            $next = $first + 1;
            if ($lines[$first]['score'] < 0.2) {
                while ($this->continuesMismatch($lines, $next)) {
                    $next++;
                }
            }

            $start = $lines[$first]['start'];
            $end = $lines[$next - 1]['end'];
            $length = $next - $first;
            if ($length >= 3 && count($this->wordsBetween($heard, $start, $end)) >= 3) {
                // Include a transcript row mostly inside the opening boundary. The next
                // internet row may start early once snapped to the first sung word.
                $end = min($end, $lines[$next]['row']['start'] ?? INF);
                $previousStart = $rows[array_key_last($rows)]['start'] ?? -INF;
                $replacement = array_filter($transcript, fn (array $row) => $row['start'] > $previousStart
                    && $row['start'] < $end
                    && ($row['start'] >= $start || ($row['start'] + $row['end']) / 2 >= $start));
                array_push($rows, ...$replacement);
                $replaced += $length;
                $inserted += count($replacement);
            } else {
                array_push($rows, ...array_column(array_slice($lines, $first, $length), 'row'));
            }
            $first = $next;
        }

        return [$rows, $replaced, $inserted];
    }

    private function continuesMismatch(array $lines, int $index): bool
    {
        // An isolated overlap of only short words can occur by chance in a different verse.
        return ($lines[$index]['score'] ?? 1) < 0.2
            || (($lines[$index]['weak_match'] ?? false)
                && $lines[$index - 1]['score'] < 0.2
                && ($lines[$index + 1]['score'] ?? 1) < 0.2);
    }

    private function finish(array $rows, bool $preserveSections = false): array
    {
        usort($rows, fn (array $a, array $b) => $a['start'] <=> $b['start']);
        $rows = $this->spaceStarts($rows);

        $refrain = $preserveSections ? [] : $this->transcript->refrain($rows);
        foreach ($rows as $index => &$row) {
            $next = $rows[$index + 1]['start'] ?? null;
            if (isset($row['written'])) {
                $row['words'] = $this->wordTimes($row['written'], $row['matches'], $row['start'], $next ?? $row['end']);
                unset($row['written'], $row['matches']);
            }

            $lastWord = $row['words'][array_key_last($row['words'] ?? [])][1] ?? null;
            $end = $this->transcript->displayEnd($row, $next, $lastWord);
            $row['end'] = round(min($end, $next ?? INF), 2);
            $row['id'] = 'L'.($index + 1);
            $row['section'] = ($preserveSections ? ($row['section'] ?? null) : null)
                ?? (isset($refrain[$index]) ? 'refren' : 'strofa');

            if (isset($row['words'])) {
                $latest = round($row['end'] - 0.01, 2);
                $previous = $row['start'];
                foreach ($row['words'] as &$word) {
                    $word[1] = max($previous, min($latest, round($word[1], 2)));
                    $previous = $word[1];
                }
                unset($word);
            }
        }
        unset($row);

        return $rows;
    }

    private function spaceStarts(array $rows): array
    {
        $first = 0;
        while (isset($rows[$first])) {
            $start = round($rows[$first]['start'], 2);
            $rows[$first]['start'] = $start;
            $next = $first + 1;
            while (isset($rows[$next])
                && round($rows[$next]['start'], 2) < round($start + ($next - $first) * self::MIN_ROW_GAP, 2)) {
                $next++;
            }

            if ($next > $first + 1) {
                $count = $next - $first;
                $boundary = $rows[$next]['start'] ?? max($rows[$next - 1]['end'], $start + $count * self::MIN_ROW_GAP);
                $step = min(0.5, (round($boundary, 2) - $start) / $count);
                for ($index = $first + 1; $index < $next; $index++) {
                    $rows[$index]['start'] = round($start + ($index - $first) * $step, 2);
                    unset($rows[$index]['words'], $rows[$index]['written'], $rows[$index]['matches']);
                }
            }
            $first = $next;
        }

        return $rows;
    }

    private function wordTimes(array $written, array $matches, float $start, float $end): array
    {
        // Virtual neighbours at the row boundaries also cover unmatched leading and trailing words.
        $anchors = [-1 => $start] + $matches + [count($written) => $end];
        $previous = -1;
        $words = [];
        foreach ($anchors as $next => $time) {
            for ($index = $previous + 1; $index < $next; $index++) {
                $fraction = ($index - $previous) / ($next - $previous);
                $words[] = [$written[$index], $anchors[$previous] + $fraction * ($time - $anchors[$previous])];
            }
            if (isset($written[$next])) {
                $words[] = [$written[$next], $time];
            }
            $previous = $next;
        }

        return $words;
    }

    private function result(
        array $rows,
        string $source,
        ?float $offset = null,
        int $verified = 0,
        int $replaced = 0,
        int $inserted = 0,
    ): array {
        return [
            'source' => $source,
            'rows' => $rows,
            'offset' => $offset,
            'verified' => $verified,
            'with_words' => count(array_filter($rows, fn (array $row) => isset($row['words']))),
            'replaced_by_transcript' => $replaced,
            'transcript_rows' => $inserted,
        ];
    }
}
