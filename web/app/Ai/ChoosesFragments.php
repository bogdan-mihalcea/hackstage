<?php

namespace App\Ai;

/**
 * The real AI behind "alegerea fragmentelor" (plan/06, section 1).
 *
 * Bind an implementation in the container to switch it on. When nothing is
 * bound, or when it returns null (no key, timeout, invalid answer), the
 * rule-based picker works instead and the batch is marked "simulat".
 */
interface ChoosesFragments
{
    /**
     * @param  list<array<string, mixed>>  $lyrics  the song's lyric rows (plan/03, "Versurile piesei")
     * @param  list<array{id: int, label: string, duration: float|null}>  $footages  ids and text labels only, never the files
     * @return array{fragments: list<array{kind: string, line_ids: list<string>, reason: string, fan_prompt: string, pov_text: string, message_text: string, shots_pov: list<int>, shots_mesaj: list<int>, shots_tranzitie: list<int>}>}|null
     */
    public function choose(array $lyrics, array $footages): ?array;
}
