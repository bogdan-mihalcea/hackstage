<?php

namespace App\Songs;

use App\Models\Footage;
use App\Models\Fragment;
use Illuminate\Support\Str;
use InvalidArgumentException;

class BuildPlan
{
    private const FORMATS = ['pov', 'mesaj', 'tranzitie'];

    /**
     * @param  array{pov_text?: string|null, message_text?: string|null, shots?: list<int>}  $content
     * @return array<string, mixed>
     */
    public function build(Fragment $fragment, string $format, array $content = []): array
    {
        if (! in_array($format, self::FORMATS, true)) {
            throw new InvalidArgumentException('Formatul clipului nu este recunoscut.');
        }

        $fragment->loadMissing('song.footages');
        $song = $fragment->song;
        $duration = round((float) $fragment->end - (float) $fragment->start, 2);
        $lyrics = $this->clipLyrics($song->lyrics ?? [], $fragment->line_ids, (float) $fragment->start, (float) $fragment->end);

        if ($lyrics === []) {
            throw new InvalidArgumentException('Fragmentul nu mai are rânduri de versuri.');
        }

        $footages = $song->footages->values()->all();
        if ($footages === []) {
            throw new InvalidArgumentException('Piesa nu are imagini pentru montaj.');
        }

        $timings = $this->shotTimings($format, $duration, $lyrics);
        $shots = $this->shots($fragment, $format, $timings, $footages, $content['shots'] ?? []);
        $texts = match ($format) {
            'pov' => $this->povTexts($lyrics, $shots[0]['duration'], $duration, $content['pov_text'] ?? null),
            'mesaj' => [$this->messageText($lyrics[0]['text'], $duration, $content['message_text'] ?? null)],
            'tranzitie' => $this->lyricTexts($lyrics),
        };
        $aiLabel = collect($shots)->contains(function (array $shot) use ($footages): bool {
            return $this->footageById($footages, $shot['footage_id'])->origin === 'ai_image';
        }) ? 'Conține imagini generate cu AI' : 'Montaj asistat de AI';

        return [
            'format' => $format,
            'fragment' => [
                'start' => round((float) $fragment->start, 2),
                'end' => round((float) $fragment->end, 2),
            ],
            'duration' => $duration,
            'accent' => null,
            'ai_label' => $aiLabel,
            'shots' => $shots,
            'texts' => $texts,
            'lyrics' => $lyrics,
        ];
    }

    /**
     * @param  array<int, array<string, mixed>>  $sourceLyrics
     * @param  array<int, string>  $lineIds
     * @return array<int, array<string, mixed>>
     */
    private function clipLyrics(array $sourceLyrics, array $lineIds, float $fragmentStart, float $fragmentEnd): array
    {
        $duration = round($fragmentEnd - $fragmentStart, 2);
        $lines = [];

        foreach ($sourceLyrics as $line) {
            if (! in_array($line['id'] ?? null, $lineIds, true)) {
                continue;
            }

            $lineStart = (float) ($line['start'] ?? 0);
            $lineEnd = (float) ($line['end'] ?? $lineStart);
            if ($lineStart >= $fragmentEnd || $lineEnd <= $fragmentStart) {
                continue;
            }

            $clippedStart = max(0, $lineStart - $fragmentStart);
            $clippedEnd = min($duration, $lineEnd - $fragmentStart);
            $words = $this->clipWords($line['words'] ?? [], $fragmentStart, $fragmentEnd);
            $text = $line['text'] ?? '';

            if ($words !== [] && (count($words) !== count($line['words'] ?? []))) {
                $text = implode(' ', array_column($words, 0));
            }

            $clipped = [
                'id' => $line['id'],
                'start' => round($clippedStart, 2),
                'end' => round($clippedEnd, 2),
                'text' => $text,
            ];
            if ($words !== []) {
                $clipped['words'] = $words;
            }

            $lines[] = $clipped;
        }

        return $lines;
    }

    /**
     * @param  array<int, array{0: string, 1: float|int}>  $words
     * @return array<int, array{0: string, 1: float}>
     */
    private function clipWords(array $words, float $fragmentStart, float $fragmentEnd): array
    {
        $clipped = [];
        foreach ($words as [$word, $time]) {
            $time = (float) $time;
            if ($time < $fragmentStart - 0.1 || $time >= $fragmentEnd - 0.1) {
                continue;
            }

            $clipped[] = [$word, round($time - $fragmentStart, 2)];
        }

        return $clipped;
    }

    /**
     * @param  array<int, array<string, mixed>>  $lyrics
     * @return array<int, array{start: float, duration: float}>
     */
    private function shotTimings(string $format, float $duration, array $lyrics): array
    {
        if ($format === 'pov') {
            $first = min(5, max(2.5, $duration * 0.35));
            $remaining = $duration - $first;
            $restCount = $remaining > 6 ? 3 : 2;
            $timings = [['start' => 0.0, 'duration' => round($first, 2)]];
            $cursor = $timings[0]['duration'];

            for ($index = 0; $index < $restCount; $index++) {
                $shotDuration = $index === $restCount - 1
                    ? $duration - $cursor
                    : round($remaining / $restCount, 2);
                $timings[] = ['start' => round($cursor, 2), 'duration' => round($shotDuration, 2)];
                $cursor += $shotDuration;
            }

            return $timings;
        }

        $middle = $duration / 2;
        if ($format === 'mesaj') {
            $candidate = $this->closestLineStart($lyrics, $middle, 0.6);
            $cut = $candidate ?? $middle;
        } else {
            $eligible = array_values(array_filter($lyrics, fn (array $line) => $line['start'] >= $duration * 0.35 && $line['start'] <= $duration * 0.75));
            $candidate = $eligible === []
                ? null
                : $this->closestLineStart($eligible, $middle, null);
            $cut = $candidate ?? $middle;
        }

        $cut = min($duration - 0.1, max(0.1, round($cut, 2)));

        return [
            ['start' => 0.0, 'duration' => $cut],
            ['start' => $cut, 'duration' => round($duration - $cut, 2)],
        ];
    }

    /**
     * @param  array<int, array<string, mixed>>  $lyrics
     */
    private function closestLineStart(array $lyrics, float $time, ?float $maxDistance): ?float
    {
        $starts = array_column($lyrics, 'start');
        usort($starts, fn (float $a, float $b) => abs($a - $time) <=> abs($b - $time));
        if ($starts === []) {
            return null;
        }

        return $maxDistance === null || abs((float) $starts[0] - $time) <= $maxDistance
            ? (float) $starts[0]
            : null;
    }

    /**
     * @param  array<int, array{start: float, duration: float}>  $timings
     * @param  array<int, Footage>  $footages
     * @param  list<int>  $preferredIds
     * @return array<int, array<string, mixed>>
     */
    private function shots(Fragment $fragment, string $format, array $timings, array $footages, array $preferredIds): array
    {
        $formatOffset = array_search($format, self::FORMATS, true) * 2;
        $startOffset = (($fragment->position - 1) * 3 + $formatOffset) % count($footages);
        $byId = collect($footages)->keyBy('id');
        $ordered = [];

        foreach ($preferredIds as $id) {
            if (is_int($id) && $byId->has($id)) {
                $ordered[$id] = $byId->get($id);
            }
        }

        foreach (array_merge(array_slice($footages, $startOffset), array_slice($footages, 0, $startOffset)) as $footage) {
            $ordered[$footage->id] = $footage;
        }

        $ordered = array_values($ordered);
        $shots = [];

        foreach ($timings as $timing) {
            $start = (int) round($timing['start'] * 100);
            $remaining = (int) round($timing['duration'] * 100);
            while ($remaining > 0) {
                $index = count($shots);
                $footage = $ordered[$index % count($ordered)];
                $duration = $remaining;
                $in = 100;
                if ($footage->origin === 'videoclip') {
                    $available = (int) round($footage->duration * 100);
                    if ($available <= 0) {
                        throw new InvalidArgumentException('Durata filmării nu este disponibilă.');
                    }
                    $parts = (int) ceil($remaining / $available);
                    $duration = intdiv($remaining, $parts);
                    $in = min($in, $available - $duration);
                }

                $shots[] = [
                    'id' => 'c'.($index + 1),
                    'footage_id' => $footage->id,
                    'label' => $footage->label,
                    'in' => $in / 100,
                    'start' => round($start / 100, 2),
                    'duration' => round($duration / 100, 2),
                    'chosen_by' => 'ai',
                ];
                $start += $duration;
                $remaining -= $duration;
            }
        }

        return $shots;
    }

    /**
     * @param  array<int, Footage>  $footages
     */
    private function footageById(array $footages, int $id): Footage
    {
        foreach ($footages as $footage) {
            if ($footage->id === $id) {
                return $footage;
            }
        }

        throw new InvalidArgumentException('Imaginea aleasă nu mai este disponibilă.');
    }

    /**
     * @param  array<int, array<string, mixed>>  $lyrics
     * @return array<int, array<string, mixed>>
     */
    private function povTexts(array $lyrics, float $firstShotDuration, float $duration, ?string $override): array
    {
        $texts = [[
            'id' => 't1',
            'role' => 'pov',
            'text' => $override ?? Str::limit('POV: '.$lyrics[0]['text'], 60, ''),
            'start' => 0.0,
            'end' => round(min($duration, max($firstShotDuration, 3)), 2),
            'position' => 'sus',
            'chosen_by' => 'ai',
        ]];

        foreach ($this->lyricTexts($lyrics) as $text) {
            $text['id'] = 't'.(count($texts) + 1);
            $texts[] = $text;
        }

        return $texts;
    }

    /**
     * @return array<string, mixed>
     */
    private function messageText(string $text, float $duration, ?string $override): array
    {
        if ($override === null) {
            $text = preg_replace('/[.!?…]+$/u', '', Str::lower($text)) ?? Str::lower($text);
        }

        return [
            'id' => 't1',
            'role' => 'mesaj',
            'text' => $override ?? Str::limit($text, 90, ''),
            'start' => round(min(0.6, $duration / 4), 2),
            'end' => round($duration, 2),
            'position' => 'dreapta',
            'chosen_by' => 'ai',
        ];
    }

    /**
     * @param  array<int, array<string, mixed>>  $lyrics
     * @return array<int, array<string, mixed>>
     */
    private function lyricTexts(array $lyrics): array
    {
        $texts = [];
        foreach ($lyrics as $index => $line) {
            $text = [
                'id' => 't'.($index + 1),
                'role' => 'vers',
                'text' => $line['text'],
                'line_id' => $line['id'],
                'start' => $line['start'],
                'end' => $line['end'],
                'position' => 'jos',
                'chosen_by' => 'ai',
            ];

            if (isset($line['words'])) {
                $text['words'] = $line['words'];
            }

            $texts[] = $text;
        }

        return $texts;
    }
}
