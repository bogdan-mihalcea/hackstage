<?php

namespace App\Songs;

use Illuminate\Support\Str;

class LrcParser
{
    /**
     * Parse enhanced LRC into stable lyric rows with clip-independent times.
     *
     * @return array<int, array{id: string, start: float, end: float, text: string, section: ?string, words?: array<int, array{0: string, 1: float}>}>
     */
    public function parse(string $lrc): array
    {
        $section = null;
        $parsed = [];

        foreach (preg_split('/\r\n|\r|\n/', $lrc) ?: [] as $index => $line) {
            $line = trim($line);

            if ($line === '' || preg_match('/^\[(?:ti|ar|al|by|re|ve|length|offset):/iu', $line)) {
                continue;
            }

            if (preg_match('/^\[([^\]]+)\]$/u', $line, $tag)) {
                $section = $this->sectionName($tag[1]) ?? $section;

                continue;
            }

            if (! preg_match('/^\[(\d+):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/u', $line, $match)) {
                continue;
            }

            $start = $this->seconds($match[1], $match[2], $match[3] ?? '');
            $text = trim($match[4]);

            if (preg_match('/^\[([^\]]+)\]\s*(.*)$/u', $text, $inlineTag)) {
                if (preg_match('/^(?:ti|ar|al|by|re|ve|length|offset):/iu', $inlineTag[1])) {
                    continue;
                }

                $section = $this->sectionName($inlineTag[1]) ?? $section;
                $text = trim($inlineTag[2]);
            }

            if ($text === '') {
                continue;
            }

            $words = $this->parseWords($text);
            $plainText = trim(preg_replace('/<\d+:\d{2}(?:\.\d{1,3})?>/u', '', $text) ?? $text);
            $plainText = preg_replace('/\s+/u', ' ', $plainText) ?? $plainText;

            if ($plainText === '') {
                continue;
            }

            $parsed[] = [
                'source_index' => $index,
                'start' => $start,
                'text' => $plainText,
                'section' => $section,
                'words' => $words,
            ];
        }

        usort($parsed, fn (array $a, array $b) => [$a['start'], $a['source_index']] <=> [$b['start'], $b['source_index']]);

        $rows = [];
        foreach ($parsed as $index => $row) {
            $nextStart = $parsed[$index + 1]['start'] ?? null;
            $lastWordTime = $row['words'] === [] ? null : $row['words'][array_key_last($row['words'])][1];
            $end = $lastWordTime === null
                ? ($nextStart ?? $row['start'] + 3)
                : min($nextStart ?? INF, $lastWordTime + 1.2);
            $end = max($row['start'] + 0.5, $end);

            $result = [
                'id' => 'L'.($index + 1),
                'start' => round($row['start'], 2),
                'end' => round($end, 2),
                'text' => $row['text'],
                'section' => $row['section'],
            ];

            if ($row['words'] !== []) {
                $result['words'] = $row['words'];
            }

            $rows[] = $result;
        }

        return $rows;
    }

    /**
     * @return array<int, array{0: string, 1: float}>
     */
    private function parseWords(string $text): array
    {
        preg_match_all('/<(\d+):(\d{2})(?:\.(\d{1,3}))?>\s*([^<]+)/u', $text, $matches, PREG_SET_ORDER);

        $words = [];
        foreach ($matches as $match) {
            $word = trim($match[4]);
            if ($word !== '') {
                $words[] = [$word, round($this->seconds($match[1], $match[2], $match[3] ?? ''), 2)];
            }
        }

        return $words;
    }

    private function sectionName(string $tag): ?string
    {
        $normalized = Str::lower(Str::ascii(trim($tag)));

        return match ($normalized) {
            'refren' => 'refren',
            'strofa' => 'strofa',
            default => null,
        };
    }

    private function seconds(string $minutes, string $seconds, string $fraction): float
    {
        $fractionalSeconds = $fraction === ''
            ? 0
            : ((int) $fraction) / (10 ** strlen($fraction));

        return (int) $minutes * 60 + (int) $seconds + $fractionalSeconds;
    }
}
