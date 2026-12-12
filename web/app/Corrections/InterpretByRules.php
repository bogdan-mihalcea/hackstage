<?php

namespace App\Corrections;

use Illuminate\Support\Str;

class InterpretByRules
{
    /**
     * @param  array<string, mixed>  $plan
     * @param  list<array{id: int, label: string}>  $footages
     * @return array{summary: string, ops: list<array<string, mixed>>, unsupported: string|null}
     */
    public function interpret(array $plan, array $footages, string $instruction): array
    {
        $operations = [];
        $unknown = false;
        $clauses = $this->clauses($instruction);

        foreach ($clauses as $clause) {
            $normalized = $this->normalize($clause);
            if ($normalized === '' || preg_match('/^pastreaza restul\b/u', $normalized)) {
                continue;
            }

            $unsupported = $this->unsupportedReason($normalized);
            if ($unsupported !== null) {
                return [
                    'summary' => $this->unsupportedSummary($normalized),
                    'ops' => [],
                    'unsupported' => $unsupported,
                ];
            }

            $operation = $this->interpretClause($clause, $normalized, $plan, $footages);
            if ($operation === null) {
                $unknown = true;

                continue;
            }

            $operations[] = $operation;
        }

        if ($unknown || $operations === []) {
            return [
                'summary' => 'Nu am înțeles cererea. Încearcă, de exemplu: „Înlocuiește cadrul 1 cu …” sau „Mută versurile sus”.',
                'ops' => [],
                'unsupported' => 'Nu am înțeles cererea. Încearcă, de exemplu: „Înlocuiește cadrul 1 cu …” sau „Mută versurile sus”.',
            ];
        }

        return [
            'summary' => $this->summary($operations, $plan, $footages),
            'ops' => $operations,
            'unsupported' => null,
        ];
    }

    /** @return list<string> */
    private function clauses(string $instruction): array
    {
        $sentences = preg_split('/[.!?]+/u', $instruction, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $clauses = [];
        $nextAction = '(?:înlocuiește|înlocuieste|schimbă|schimba|pune|inversează|inverseaza|mută|muta|șterge|sterge|scoate|ascunde|scrie|scurtează|scurteaza|păstrează|pastreaza)';

        foreach ($sentences as $sentence) {
            $parts = preg_split('/\s+și\s+(?='.$nextAction.'\b)/iu', trim($sentence)) ?: [];
            foreach ($parts as $part) {
                if (trim($part) !== '') {
                    $clauses[] = trim($part);
                }
            }
        }

        return $clauses;
    }

    /** @param  array<string, mixed>  $plan
     * @param  list<array{id: int, label: string}>  $footages
     * @return array<string, mixed>|null
     */
    private function interpretClause(string $clause, string $normalized, array $plan, array $footages): ?array
    {
        if (preg_match('/\b(inverseaza|schimba locul)\b/u', $normalized)) {
            $shotIndexes = $this->swapIndexes($normalized, $plan);
            if ($shotIndexes === null) {
                return null;
            }

            return [
                'op' => 'swap_shots',
                'a' => $plan['shots'][$shotIndexes[0]]['id'],
                'b' => $plan['shots'][$shotIndexes[1]]['id'],
            ];
        }

        if (preg_match('/\b(mut[ae]|aseaza|pune)\b/u', $normalized)
            && preg_match('/\b(sus|jos|centru|mijloc)\b/u', $normalized, $positionMatch)) {
            $position = match ($positionMatch[1]) {
                'mijloc' => 'centru',
                default => $positionMatch[1],
            };
            $text = $this->targetText($plan['texts'] ?? [], $normalized);
            if (! $text) {
                return null;
            }

            return ['op' => 'set_position', 'text_id' => $text['id'], 'position' => $position];
        }

        if (preg_match('/\b(s[țt]erge|scoate|ascunde)\b/u', $clause)
            || preg_match('/\b(sterge|scoate|ascunde)\b/u', $normalized)) {
            $text = $this->targetText($plan['texts'] ?? [], $normalized);
            if (! $text) {
                return null;
            }

            return ['op' => 'remove_text', 'text_id' => $text['id']];
        }

        $quotedText = $this->quotedText($clause);
        if ($quotedText !== null && preg_match('/\b(text(?:ul)?|scrie|schimba|rescrie)\b/u', $normalized)) {
            $text = $this->targetEditableText($plan['texts'] ?? [], $normalized);
            if (! $text) {
                return null;
            }

            return ['op' => 'set_text', 'text_id' => $text['id'], 'text' => trim($quotedText)];
        }

        if (preg_match('/\bscurteaza mesajul\b/u', $normalized)) {
            $text = $this->findTextByRole($plan['texts'] ?? [], 'mesaj');
            if (! $text) {
                return null;
            }

            return ['op' => 'set_text', 'text_id' => $text['id'], 'text' => $this->shorter((string) ($text['text'] ?? ''))];
        }

        if (preg_match('/\b(inlocuieste|schimba|pune)\b/u', $normalized)) {
            return $this->replaceOperation($normalized, $plan, $footages);
        }

        return null;
    }

    /**
     * @param  array<string, mixed>  $plan
     * @param  list<array{id: int, label: string}>  $footages
     * @return array<string, mixed>|null
     */
    private function replaceOperation(string $normalized, array $plan, array $footages): ?array
    {
        $shots = $plan['shots'] ?? [];
        if ($shots === []) {
            return null;
        }

        $ordinal = $this->ordinalIndex($normalized, $plan);
        if (preg_match('/\b(inlocuieste|schimba|pune)\s+(.+?)\s+cu\s+(.+)$/u', $normalized, $matches)) {
            $oldWords = $this->words($matches[2]);
            $newWords = $this->words($matches[3]);
            $shotIndex = $ordinal ?? $this->bestShotIndex($oldWords, $shots);
            $footage = $this->bestFootage($newWords, $footages);
        } elseif (preg_match('/\bpune\s+(.+)$/u', $normalized, $matches)) {
            $footagePhrase = preg_replace('/\s+(?:in|la)\s+(?:primul|prima|al doilea|a doua|al treilea|a treia|ultimul|ultima)?\s*cadru(?:l)?\s+\d+.*$/u', '', $matches[1]) ?? $matches[1];
            $footagePhrase = preg_replace('/\s+la\s+(?:inceput|final).*$/u', '', $footagePhrase) ?? $footagePhrase;
            $newWords = $this->words($footagePhrase);
            $shotIndex = $ordinal;
            $footage = $this->bestFootage($newWords, $footages);
        } else {
            return null;
        }

        if ($shotIndex === null || ! isset($shots[$shotIndex]) || ! $footage) {
            return null;
        }

        return [
            'op' => 'replace_footage',
            'shot_id' => $shots[$shotIndex]['id'],
            'footage_id' => (int) $footage['id'],
        ];
    }

    /** @param  array<string, mixed>  $plan
     * @return array{0: int, 1: int}|null
     */
    private function swapIndexes(string $normalized, array $plan): ?array
    {
        $shots = $plan['shots'] ?? [];
        if (count($shots) < 2) {
            return null;
        }

        if (preg_match('/\bcadre(?:le)?\s+(\d+)\s+si\s+(\d+)\b/u', $normalized, $matches)) {
            $first = (int) $matches[1] - 1;
            $second = (int) $matches[2] - 1;
            if (isset($shots[$first], $shots[$second]) && $first !== $second) {
                return [$first, $second];
            }
        }

        $ordinals = $this->ordinalIndexes($normalized, $plan);
        if (count($ordinals) >= 2 && $ordinals[0] !== $ordinals[1]) {
            return [$ordinals[0], $ordinals[1]];
        }

        return [0, 1];
    }

    /** @param  array<string, mixed>  $plan */
    private function ordinalIndex(string $normalized, array $plan): ?int
    {
        if (preg_match('/\bla inceput\b/u', $normalized)) {
            return isset($plan['shots'][0]) ? 0 : null;
        }
        if (preg_match('/\bla final\b/u', $normalized)) {
            return isset($plan['shots']) ? count($plan['shots']) - 1 : null;
        }

        return $this->ordinalIndexes($normalized, $plan)[0] ?? null;
    }

    /** @param  array<string, mixed>  $plan
     * @return list<int>
     */
    private function ordinalIndexes(string $normalized, array $plan): array
    {
        $matches = [];
        if (preg_match_all('/\b(primul|prima|al doilea|a doua|al treilea|a treia|ultimul|ultima)\s+cadru\b/u', $normalized, $ordinalMatches, PREG_OFFSET_CAPTURE)) {
            foreach ($ordinalMatches[1] as [$ordinal]) {
                $index = match ($ordinal) {
                    'primul', 'prima' => 0,
                    'al doilea', 'a doua' => 1,
                    'al treilea', 'a treia' => 2,
                    'ultimul', 'ultima' => count($plan['shots'] ?? []) - 1,
                };
                if ($index >= 0 && isset($plan['shots'][$index])) {
                    $matches[] = $index;
                }
            }
        }

        if (preg_match_all('/\bcadru(?:l)?\s+(\d+)\b/u', $normalized, $numberMatches)) {
            foreach ($numberMatches[1] as $number) {
                $index = (int) $number - 1;
                if (isset($plan['shots'][$index])) {
                    $matches[] = $index;
                }
            }
        }

        if (preg_match('/\bcadre\s+(\d+)\s+si\s+(\d+)\b/u', $normalized, $pair)) {
            foreach ([$pair[1], $pair[2]] as $number) {
                $index = (int) $number - 1;
                if (isset($plan['shots'][$index])) {
                    $matches[] = $index;
                }
            }
        }

        return array_values(array_unique($matches));
    }

    /** @param  list<array<string, mixed>>  $texts
     * @return array<string, mixed>|null
     */
    private function targetText(array $texts, string $normalized): ?array
    {
        if (preg_match('/\bversur(?:i|ile)\b/u', $normalized)) {
            return $this->findTextByRole($texts, 'vers');
        }
        if (preg_match('/\bmesaj(?:ul|ului)?\b/u', $normalized)) {
            return $this->findTextByRole($texts, 'mesaj');
        }

        return $this->findTextByRole($texts, 'pov') ?? $this->findTextByRole($texts, 'mesaj');
    }

    /** @param  list<array<string, mixed>>  $texts
     * @return array<string, mixed>|null
     */
    private function targetEditableText(array $texts, string $normalized): ?array
    {
        if (preg_match('/\bversur(?:i|ile)\b/u', $normalized)) {
            return null;
        }
        if (preg_match('/\bmesaj(?:ul|ului)?\b/u', $normalized)) {
            return $this->findTextByRole($texts, 'mesaj');
        }
        if (preg_match('/\bpov\b/u', $normalized)) {
            return $this->findTextByRole($texts, 'pov');
        }

        return $this->findTextByRole($texts, 'pov') ?? $this->findTextByRole($texts, 'mesaj');
    }

    /** @param  list<array<string, mixed>>  $texts
     * @return array<string, mixed>|null
     */
    private function findTextByRole(array $texts, string $role): ?array
    {
        foreach ($texts as $text) {
            if (($text['role'] ?? null) === $role) {
                return $text;
            }
        }

        return null;
    }

    private function quotedText(string $clause): ?string
    {
        if (preg_match('/«([^»]+)»|„([^”]+)”|"([^"]+)"|\'([^\']+)\'/u', $clause, $matches)) {
            foreach (array_slice($matches, 1) as $match) {
                if ($match !== '') {
                    return $match;
                }
            }
        }

        return null;
    }

    private function shorter(string $text): string
    {
        $words = preg_split('/\s+/u', trim($text), -1, PREG_SPLIT_NO_EMPTY) ?: [];
        if (count($words) > 1) {
            array_pop($words);

            return implode(' ', $words);
        }

        $length = mb_strlen($text);
        if ($length > 3) {
            return rtrim(mb_substr($text, 0, (int) floor($length * 0.7))).'…';
        }

        return $text;
    }

    /** @param  list<array{id: int, label: string}>  $footages
     * @return array{id: int, label: string}|null
     */
    private function bestFootage(array $words, array $footages): ?array
    {
        $best = null;
        $bestScore = 0;
        foreach ($footages as $footage) {
            $score = count(array_intersect($words, $this->words($footage['label'])));
            if ($score > $bestScore) {
                $best = $footage;
                $bestScore = $score;
            }
        }

        return $best;
    }

    /** @param  list<array<string, mixed>>  $shots */
    private function bestShotIndex(array $words, array $shots): ?int
    {
        $bestIndex = null;
        $bestScore = 0;
        foreach ($shots as $index => $shot) {
            $score = count(array_intersect($words, $this->words((string) ($shot['label'] ?? ''))));
            if ($score > $bestScore) {
                $bestIndex = $index;
                $bestScore = $score;
            }
        }

        return $bestIndex;
    }

    /** @return list<string> */
    private function words(string $value): array
    {
        $stopWords = [
            'a', 'al', 'al', 'alta', 'alt', 'am', 'apoi', 'asa', 'cu', 'de', 'din', 'dupa', 'in', 'la', 'mai',
            'pe', 'pentru', 'primul', 'prima', 'doilea', 'doua', 'treilea', 'treia', 'ultimul', 'ultima',
            'cadr', 'cadru', 'cadre', 'cadrel', 'imagine', 'imagini', 'poza', 'poze', 'schimb', 'schimba',
            'inlocuieste', 'pune', 'te rog', 'si', 'un', 'una', 'unui', 'unei', 'foloseste',
        ];
        $words = preg_split('/[^\pL\pN]+/u', $this->normalize($value), -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $stems = [];

        foreach ($words as $word) {
            $stem = $this->stem($word);
            if (mb_strlen($stem) < 3 || in_array($stem, $stopWords, true)) {
                continue;
            }
            $stems[] = $stem;
        }

        return array_values(array_unique($stems));
    }

    private function stem(string $word): string
    {
        $suffixes = ['urilor', 'ului', 'elor', 'iilor', 'iile', 'ului', 'urile', 'ilor', 'ele', 'ile', 'uri', 'ul', 'le', 'ii', 'ea', 'a', 'e', 'i', 'ă'];
        foreach ($suffixes as $suffix) {
            if (mb_strlen($word) > mb_strlen($suffix) + 2 && str_ends_with($word, $suffix)) {
                return mb_substr($word, 0, mb_strlen($word) - mb_strlen($suffix));
            }
        }

        return $word;
    }

    private function normalize(string $value): string
    {
        return trim(preg_replace('/\s+/u', ' ', Str::ascii(Str::lower($value))) ?? '');
    }

    private function unsupportedReason(string $normalized): ?string
    {
        if (preg_match('/\b(piesa|melodia|cantecul)\b/u', $normalized)
            && preg_match('/\b(schimba|inlocuieste|pune|alt|alta)\b/u', $normalized)) {
            return 'Poți modifica montajul și textul, dar nu poți înlocui piesa.';
        }

        if (preg_match('/\b(versur(?:i|ile)|textul versurilor)\b/u', $normalized)
            && preg_match('/\b(scrie|rescrie|schimba|inlocuieste|corecteaza)\b/u', $normalized)
            && ! preg_match('/\b(mut[ae]|ascunde|scoate|sterge)\b/u', $normalized)) {
            return 'Versurile piesei nu se rescriu; pot fi doar mutate sau ascunse.';
        }

        if (preg_match('/\b(durata|mai lung|mai scurt|lungeste|scurteaza clipul)\b/u', $normalized)) {
            return 'Poți modifica montajul și textul, dar nu poți schimba durata clipului.';
        }

        if (preg_match('/\b(taieturile|taieturi|ritmul montajului|ritmul)\b/u', $normalized)) {
            return 'Poți modifica montajul și textul, dar nu poți schimba tăieturile sau ritmul.';
        }

        return null;
    }

    private function unsupportedSummary(string $normalized): string
    {
        if (preg_match('/\b(piesa|melodia|cantecul)\b/u', $normalized)) {
            return 'Corectura nu poate schimba piesa.';
        }
        if (preg_match('/\b(versur(?:i|ile)|textul versurilor)\b/u', $normalized)) {
            return 'Versurile piesei nu se rescriu.';
        }
        if (preg_match('/\b(durata|mai lung|mai scurt|lungeste|scurteaza clipul)\b/u', $normalized)) {
            return 'Corectura nu poate schimba durata clipului.';
        }

        return 'Corectura nu poate schimba tăieturile sau ritmul.';
    }

    /**
     * @param  list<array<string, mixed>>  $operations
     * @param  array<string, mixed>  $plan
     * @param  list<array{id: int, label: string}>  $footages
     */
    private function summary(array $operations, array $plan, array $footages): string
    {
        $descriptions = [];
        foreach ($operations as $operation) {
            $descriptions[] = match ($operation['op']) {
                'replace_footage' => $this->replacementSummary($operation, $plan, $footages),
                'swap_shots' => 'inversez cadrele '.$this->shotNumber($plan, $operation['a']).' și '.$this->shotNumber($plan, $operation['b']),
                'set_position' => 'mut '.$this->textSummaryLabel($plan, $operation['text_id']).' '.$operation['position'],
                'set_text' => 'schimb '.$this->textSummaryLabel($plan, $operation['text_id']),
                'remove_text' => 'ascund '.$this->textSummaryLabel($plan, $operation['text_id']),
                default => 'aplic modificarea cerută',
            };
        }

        return 'Am înțeles că '.$this->joinRomanian($descriptions).'.';
    }

    /** @param  array<string, mixed>  $operation
     * @param  array<string, mixed>  $plan
     * @param  list<array{id: int, label: string}>  $footages
     */
    private function replacementSummary(array $operation, array $plan, array $footages): string
    {
        $shotNumber = $this->shotNumber($plan, $operation['shot_id']);
        foreach ($footages as $footage) {
            if ((int) $footage['id'] === (int) $operation['footage_id']) {
                return 'înlocuiesc imaginea cadrului '.$shotNumber.' cu '.$footage['label'];
            }
        }

        return 'înlocuiesc imaginea cadrului '.$shotNumber;
    }

    /** @param  array<string, mixed>  $plan */
    private function shotNumber(array $plan, mixed $id): int
    {
        foreach ($plan['shots'] ?? [] as $index => $shot) {
            if ((string) ($shot['id'] ?? '') === (string) $id) {
                return $index + 1;
            }
        }

        return 1;
    }

    /** @param  array<string, mixed>  $plan */
    private function textSummaryLabel(array $plan, mixed $id): string
    {
        foreach ($plan['texts'] ?? [] as $text) {
            if ((string) ($text['id'] ?? '') === (string) $id) {
                return match ($text['role'] ?? null) {
                    'vers' => 'versurile',
                    'mesaj' => 'mesajul',
                    default => 'textul POV',
                };
            }
        }

        return 'textul';
    }

    /** @param  list<string>  $parts */
    private function joinRomanian(array $parts): string
    {
        if (count($parts) < 2) {
            return $parts[0] ?? 'aplic modificarea cerută';
        }

        $last = array_pop($parts);

        return implode(', ', $parts).' și '.$last;
    }
}
