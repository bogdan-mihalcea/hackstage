<?php

namespace App\Lyrics;

class MergeSyncedTimes
{
    private const MAX_DRIFT = 1.5;

    /**
     * @return array{rows: array, synced_fallbacks: int, offset: ?float}
     */
    public function merge(array $aligned, array $synced): array
    {
        $timings = $this->pairTimings($aligned, $synced);
        $differences = [];
        foreach ($timings as $index => $timing) {
            if (! empty($aligned[$index]['words'])) {
                $differences[] = $aligned[$index]['start'] - $timing['start'];
            }
        }

        $offset = $this->median($differences);
        $agree = count(array_filter($differences, fn (float $difference) => abs($difference - $offset) <= self::MAX_DRIFT));
        $hasConsensus = $agree >= 2 && $agree * 2 > count($differences);
        $rows = $aligned;
        $fallbacks = [];

        foreach ($timings as $index => $timing) {
            $start = max(0, $timing['start'] + ($offset ?? 0));
            $end = max($start + 0.01, $timing['end'] + ($offset ?? 0));
            $fallback = array_replace($aligned[$index], compact('start', 'end'));
            unset($fallback['words']);
            $fallbacks[$index] = $fallback;
        }

        $used = [];
        foreach ($fallbacks as $index => $fallback) {
            if (empty($rows[$index]['words'])
                || ($hasConsensus && abs($rows[$index]['start'] - $fallback['start']) > self::MAX_DRIFT)) {
                $rows[$index] = $fallback;
                $used[$index] = true;
            }
        }

        foreach (array_diff_key($fallbacks, $used) as $index => $fallback) {
            if ($this->repairsConflict($rows[$index], $fallback, $rows[$index - 1] ?? null, $rows[$index + 1] ?? null)) {
                $rows[$index] = $fallback;
                $used[$index] = true;
            }
        }

        return [
            'rows' => $this->fitRows($rows),
            'synced_fallbacks' => count($used),
            'offset' => $offset === null ? null : round($offset, 2),
        ];
    }

    private function pairTimings(array $aligned, array $synced): array
    {
        $syncedByText = [];
        foreach ($synced as $row) {
            $syncedByText[AlignWrittenLyrics::normalize($row['text'])][] = $row;
        }

        $alignedByText = [];
        foreach ($aligned as $index => $row) {
            $alignedByText[AlignWrittenLyrics::normalize($row['text'])][] = $index;
        }

        $paired = [];
        foreach ($alignedByText as $text => $indices) {
            $occurrences = $syncedByText[$text] ?? [];
            // If repeats differ between the two versions, their occurrence numbers are ambiguous.
            if ($text === '' || count($indices) !== count($occurrences)) {
                continue;
            }
            foreach ($indices as $occurrence => $index) {
                $paired[$index] = $occurrences[$occurrence];
            }
        }

        ksort($paired);

        return $paired;
    }

    private function median(array $values): ?float
    {
        if ($values === []) {
            return null;
        }

        sort($values, SORT_NUMERIC);
        $middle = intdiv(count($values), 2);

        return ($values[$middle] + $values[intdiv(count($values) - 1, 2)]) / 2;
    }

    private function repairsConflict(array $row, array $fallback, ?array $previous, ?array $next): bool
    {
        $before = $previous['start'] ?? -INF;
        $after = $next['start'] ?? INF;
        if ($fallback['start'] <= $before || $fallback['start'] >= $after) {
            return false;
        }

        return $row['start'] <= $before || $row['start'] >= $after
            || (! empty($previous['words']) && $row['start'] < $previous['end'] && $fallback['start'] >= $previous['end'])
            || (! empty($next['words']) && $row['end'] > $after && $fallback['end'] <= $after);
    }

    private function fitRows(array $rows): array
    {
        // Reserve one centisecond per row before the next Whisper anchor.
        $lastStart = [];
        $limit = INF;
        foreach (array_reverse($rows, preserve_keys: true) as $index => $row) {
            $lastStart[$index] = $limit;
            $limit = (empty($row['words']) ? $limit : min($limit, round($row['start'] * 100))) - 1;
        }

        $start = -1;
        foreach ($rows as $index => $row) {
            $preferred = round($row['start'] * 100);
            $start = max($start + 1, min($lastStart[$index], $preferred));
            $rows[$index]['start'] = $start / 100.0;
        }

        foreach ($rows as $index => &$row) {
            $end = max(round($row['start'] * 100) + 1, round($row['end'] * 100)) / 100;
            $row['end'] = min($end, $rows[$index + 1]['start'] ?? INF);
            if (! empty($row['words'])
                && ($row['words'][0][1] < $row['start'] || $row['words'][array_key_last($row['words'])][1] >= $row['end'])) {
                unset($row['words']);
            }
        }
        unset($row);

        return $rows;
    }
}
