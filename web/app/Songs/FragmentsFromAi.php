<?php

namespace App\Songs;

use App\Models\Song;

class FragmentsFromAi
{
    public function __construct(private PickFragments $picker) {}

    /**
     * @return list<array{attributes: array<string, mixed>, content: array<string, array<string, mixed>>}>|null
     */
    public function normalize(Song $song, array $answer): ?array
    {
        $fragments = $answer['fragments'] ?? null;
        if (! is_array($fragments) || ! array_is_list($fragments) || count($fragments) < 2) {
            return null;
        }

        // The chorus may reuse the line right before it: that line belongs to the chorus, not the verse.
        $lineIds = array_column(array_filter($fragments, 'is_array'), 'line_ids', 'kind');
        if (is_array($lineIds['vers'] ?? null) && is_array($lineIds['refren'] ?? null)) {
            $verseOnly = array_values(array_diff($lineIds['vers'], $lineIds['refren']));
            foreach ($fragments as &$fragment) {
                if (is_array($fragment) && ($fragment['kind'] ?? null) === 'vers' && $verseOnly !== []) {
                    $fragment['line_ids'] = $verseOnly;
                }
            }
            unset($fragment);
        }

        $lyrics = array_values($song->lyrics ?? []);
        $positions = array_flip(array_column($lyrics, 'id'));
        $footageIds = $song->loadMissing('footages')->footages->modelKeys();
        $normalized = [];
        $usedPositions = [];
        $chosen = [];

        foreach (array_slice($fragments, 0, 2) as $fragment) {
            if (! is_array($fragment)) {
                return null;
            }

            $kind = $fragment['kind'] ?? null;
            if (! in_array($kind, ['vers', 'refren'], true) || isset($normalized[$kind])) {
                return null;
            }

            $lineIds = $fragment['line_ids'] ?? null;
            if (! is_array($lineIds) || ! array_is_list($lineIds)) {
                return null;
            }

            $selection = [];
            foreach ($lineIds as $id) {
                if (is_string($id) && isset($positions[$id])) {
                    $selection[] = $positions[$id];
                }
            }

            if ($selection === [] || $selection !== range($selection[0], $selection[0] + count($selection) - 1)
                || array_intersect($selection, $usedPositions) !== []) {
                return null;
            }

            $attributes = $this->picker->fitSelection($lyrics, $kind, $selection[0], count($selection));
            if ($attributes === null) {
                return null;
            }

            $reason = $this->text($fragment['reason'] ?? null);
            $reason = preg_split('/(?<=[.!?…]) /u', $reason, 2)[0];
            $fanPrompt = $this->text($fragment['fan_prompt'] ?? null);

            $attributes['author'] = 'ai';
            $attributes['reason'] = $reason === '' ? $attributes['reason'] : rtrim(mb_substr($reason, 0, 200));
            $attributes['fan_prompt'] = $fanPrompt === '' ? $attributes['fan_prompt'] : rtrim(mb_substr($fanPrompt, 0, 60));

            $normalized[$kind] = [
                'attributes' => $attributes,
                'content' => $this->content($fragment, $footageIds),
            ];
            $usedPositions = $selection;
            $chosen[$kind] = [$selection[0], count($selection)];
        }

        $verse = $normalized['vers']['attributes'];
        $chorus = $normalized['refren']['attributes'];
        $overlap = fn (array $chorus): bool => max($verse['start'], $chorus['start']) < min($verse['end'], $chorus['end']);
        if ($overlap($chorus)) {
            // The chorus lead-in line can be the last line of a verse chosen right before it:
            // keep the chorus exactly as chosen instead of dropping the whole AI answer.
            $plain = $this->picker->fitSelection($lyrics, 'refren', ...$chosen['refren'], leadIn: false);
            if ($plain === null) {
                return null;
            }
            $chorus = array_replace($plain, array_intersect_key($chorus, array_flip(['author', 'reason', 'fan_prompt'])));
            if ($overlap($chorus)) {
                return null;
            }
            $normalized['refren']['attributes'] = $chorus;
        }

        return [$normalized['vers'], $normalized['refren']];
    }

    /**
     * @param  list<int>  $footageIds
     * @return array<string, array<string, mixed>>
     */
    private function content(array $fragment, array $footageIds): array
    {
        $pov = $this->text($fragment['pov_text'] ?? null);
        if (strncasecmp($pov, 'POV:', 4) === 0) {
            $pov = ltrim(substr($pov, 4));
        }

        $message = mb_strtolower($this->text($fragment['message_text'] ?? null));
        $message = rtrim(mb_substr($message, 0, 90), ' .');

        return [
            'pov' => [
                'pov_text' => $pov === '' ? null : rtrim(mb_substr('POV: '.$pov, 0, 60)),
                'shots' => $this->shots($fragment['shots_pov'] ?? null, $footageIds),
            ],
            'mesaj' => [
                'message_text' => $message === '' ? null : $message,
                'shots' => $this->shots($fragment['shots_mesaj'] ?? null, $footageIds),
            ],
            'tranzitie' => [
                'shots' => $this->shots($fragment['shots_tranzitie'] ?? null, $footageIds),
            ],
        ];
    }

    private function text(mixed $value): string
    {
        return is_string($value) ? trim(preg_replace('/\s+/u', ' ', $value) ?? '') : '';
    }

    /**
     * @param  list<int>  $footageIds
     * @return list<int>
     */
    private function shots(mixed $value, array $footageIds): array
    {
        if (! is_array($value) || ! array_is_list($value)) {
            return [];
        }

        return array_values(array_filter($value, fn (mixed $id): bool => in_array($id, $footageIds, true)));
    }
}
