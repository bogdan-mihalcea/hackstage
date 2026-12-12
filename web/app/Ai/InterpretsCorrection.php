<?php

namespace App\Ai;

/**
 * The real AI behind "corectura în cuvinte" (plan/06, section 2).
 *
 * Bind an implementation in the container to switch it on. When nothing is
 * bound, or when it returns null (no key, timeout, invalid answer), the
 * rule-based interpreter works instead and the version is marked "simulat".
 * The server validates and applies the operations; the AI never writes times.
 */
interface InterpretsCorrection
{
    /**
     * Allowed operations (the only ones):
     *   ['op' => 'replace_footage', 'shot_id' => 'c1', 'footage_id' => 12]
     *   ['op' => 'swap_shots', 'a' => 'c1', 'b' => 'c2']
     *   ['op' => 'set_text', 'text_id' => 't1', 'text' => '...']
     *   ['op' => 'set_position', 'text_id' => 't2', 'position' => 'sus'|'centru'|'jos']
     *   ['op' => 'remove_text', 'text_id' => 't1']
     *
     * @param  array<string, mixed>  $plan  the current edit plan (plan/03, "Planul de montaj")
     * @param  list<array{id: int, label: string}>  $footages  ids and text labels only, never the files
     * @return array{summary: string, ops: list<array<string, mixed>>, unsupported: string|null}|null
     */
    public function interpret(array $plan, array $footages, string $instruction): ?array;
}
