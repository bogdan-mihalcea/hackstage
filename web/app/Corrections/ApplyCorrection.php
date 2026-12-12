<?php

namespace App\Corrections;

class ApplyCorrection
{
    /**
     * @param  array<string, mixed>  $plan
     * @param  list<array{id: int, label: string, origin?: string|null}>  $footages
     * @param  list<array<string, mixed>>  $operations
     * @return array{plan: array<string, mixed>, changed: list<string>, kept: list<string>, rejected: list<string>}
     */
    public function apply(array $plan, array $footages, array $operations): array
    {
        $originalPlan = $plan;
        $footagesById = [];
        foreach ($footages as $footage) {
            $footagesById[(string) $footage['id']] = $footage;
        }

        $changed = [];
        $rejected = [];
        $touchedShots = [];
        $touchedTexts = [];
        $touchedLyricGroup = false;

        foreach ($operations as $operation) {
            $op = $operation['op'] ?? null;
            $reason = match ($op) {
                'replace_footage' => $this->replaceFootage($plan, $footagesById, $operation, $changed, $touchedShots),
                'swap_shots' => $this->swapShots($plan, $operation, $changed, $touchedShots),
                'set_text' => $this->setText($plan, $operation, $changed, $touchedTexts),
                'set_position' => $this->setPosition($plan, $operation, $changed, $touchedTexts, $touchedLyricGroup),
                'remove_text' => $this->removeText($plan, $operation, $changed, $touchedTexts, $touchedLyricGroup),
                default => 'Operația de corectură nu este recunoscută.',
            };

            if ($reason !== null) {
                $rejected[] = $reason;
            }
        }

        $plan['ai_label'] = $this->aiLabel($plan, $footagesById);
        if ($plan === $originalPlan) {
            $changed = [];
            $touchedShots = [];
            $touchedTexts = [];
            $touchedLyricGroup = false;
        }

        return [
            'plan' => $plan,
            'changed' => array_values(array_unique($changed)),
            'kept' => $this->kept($plan, $touchedShots, $touchedTexts, $touchedLyricGroup),
            'rejected' => $rejected,
        ];
    }

    /**
     * @param  array<string, mixed>  $plan
     * @param  array<string, array{id: int, label: string, origin?: string|null}>  $footagesById
     * @param  array<string, mixed>  $operation
     * @param  list<string>  $changed
     * @param  array<string, bool>  $touchedShots
     */
    private function replaceFootage(array &$plan, array $footagesById, array $operation, array &$changed, array &$touchedShots): ?string
    {
        $shotIndex = $this->shotIndex($plan, $operation['shot_id'] ?? null);
        if ($shotIndex === null) {
            return 'Cadrul cerut nu există în montaj.';
        }

        $footageId = $operation['footage_id'] ?? null;
        if (! is_int($footageId) && ! (is_string($footageId) && ctype_digit($footageId))) {
            return 'Imaginea aleasă nu este disponibilă pentru piesa aceasta.';
        }

        $newFootage = $footagesById[(string) $footageId] ?? null;
        if (! $newFootage) {
            return 'Imaginea aleasă nu este disponibilă pentru piesa aceasta.';
        }

        $shot = $plan['shots'][$shotIndex];
        if ((string) ($shot['footage_id'] ?? '') === (string) $footageId) {
            return 'Cadrul folosește deja imaginea aleasă.';
        }

        $oldLabel = (string) ($shot['label'] ?? 'imaginea curentă');
        $plan['shots'][$shotIndex]['footage_id'] = (int) $footageId;
        $plan['shots'][$shotIndex]['label'] = $newFootage['label'];
        $plan['shots'][$shotIndex]['chosen_by'] = 'artist';
        $touchedShots[(string) $shot['id']] = true;
        $changed[] = 'Cadrul '.($shotIndex + 1).': '.$oldLabel.' → '.$newFootage['label'];

        return null;
    }

    /**
     * @param  array<string, mixed>  $plan
     * @param  array<string, mixed>  $operation
     * @param  list<string>  $changed
     * @param  array<string, bool>  $touchedShots
     */
    private function swapShots(array &$plan, array $operation, array &$changed, array &$touchedShots): ?string
    {
        $firstIndex = $this->shotIndex($plan, $operation['a'] ?? null);
        $secondIndex = $this->shotIndex($plan, $operation['b'] ?? null);
        if ($firstIndex === null || $secondIndex === null) {
            return 'Unul dintre cadrele cerute nu există în montaj.';
        }

        if ($firstIndex === $secondIndex) {
            return 'Alege două cadre diferite pentru inversare.';
        }

        $first = $plan['shots'][$firstIndex];
        $second = $plan['shots'][$secondIndex];
        foreach (['footage_id', 'label', 'in'] as $field) {
            [$plan['shots'][$firstIndex][$field], $plan['shots'][$secondIndex][$field]] = [
                $second[$field] ?? null,
                $first[$field] ?? null,
            ];
        }
        $plan['shots'][$firstIndex]['chosen_by'] = 'artist';
        $plan['shots'][$secondIndex]['chosen_by'] = 'artist';
        $touchedShots[(string) $first['id']] = true;
        $touchedShots[(string) $second['id']] = true;
        $changed[] = 'Cadrele '.($firstIndex + 1).' și '.($secondIndex + 1).' au fost inversate';

        return null;
    }

    /**
     * @param  array<string, mixed>  $plan
     * @param  array<string, mixed>  $operation
     * @param  list<string>  $changed
     * @param  array<string, bool>  $touchedTexts
     */
    private function setText(array &$plan, array $operation, array &$changed, array &$touchedTexts): ?string
    {
        $textIndex = $this->textIndex($plan, $operation['text_id'] ?? null);
        if ($textIndex === null) {
            return 'Textul cerut nu există în montaj.';
        }

        $text = $plan['texts'][$textIndex];
        if (($text['role'] ?? null) === 'vers') {
            return 'Versurile piesei nu se rescriu; pot fi doar mutate sau ascunse.';
        }

        $role = $text['role'] ?? null;
        if (! in_array($role, ['pov', 'mesaj'], true)) {
            return 'Poți rescrie doar textul POV sau mesajul.';
        }

        if (! is_string($operation['text'] ?? null)) {
            return 'Textul nou nu este valid.';
        }

        $newText = trim($operation['text']);
        $limit = $role === 'pov' ? 60 : 90;
        if ($newText === '') {
            return 'Textul nu poate fi gol.';
        }
        if (mb_strlen($newText) > $limit) {
            return 'Textul depășește limita de '.$limit.' de caractere.';
        }

        $oldText = (string) ($text['text'] ?? '');
        if ($oldText === $newText) {
            return null;
        }

        $plan['texts'][$textIndex]['text'] = $newText;
        $plan['texts'][$textIndex]['chosen_by'] = 'artist';
        $touchedTexts[(string) $text['id']] = true;
        $changed[] = $this->textGroupLabel($role).': „'.$oldText.'” → „'.$newText.'”';

        return null;
    }

    /**
     * @param  array<string, mixed>  $plan
     * @param  array<string, mixed>  $operation
     * @param  list<string>  $changed
     * @param  array<string, bool>  $touchedTexts
     */
    private function setPosition(array &$plan, array $operation, array &$changed, array &$touchedTexts, bool &$touchedLyricGroup): ?string
    {
        $textIndex = $this->textIndex($plan, $operation['text_id'] ?? null);
        if ($textIndex === null) {
            return 'Textul cerut nu există în montaj.';
        }

        $position = $operation['position'] ?? null;
        if (! in_array($position, ['sus', 'centru', 'jos'], true)) {
            return 'Poziția textului trebuie să fie sus, centru sau jos.';
        }

        $target = $plan['texts'][$textIndex];
        if (($target['role'] ?? null) === 'vers') {
            $lyrics = array_values(array_filter($plan['texts'], fn (array $text) => ($text['role'] ?? null) === 'vers'));
            $oldPosition = $lyrics[0]['position'] ?? null;
            if ($oldPosition === $position && collect($lyrics)->every(fn (array $text) => ($text['position'] ?? null) === $position)) {
                return null;
            }

            foreach ($plan['texts'] as &$text) {
                if (($text['role'] ?? null) === 'vers') {
                    $text['position'] = $position;
                    $text['chosen_by'] = 'artist';
                    $touchedTexts[(string) $text['id']] = true;
                }
            }
            unset($text);
            $touchedLyricGroup = true;
            $changed[] = 'Versurile: '.$this->positionLabel($oldPosition).' → '.$position;

            return null;
        }

        if (! in_array($target['role'] ?? null, ['pov', 'mesaj'], true)) {
            return 'Poziția acestui text nu poate fi modificată.';
        }

        $oldPosition = $target['position'] ?? null;
        if ($oldPosition === $position) {
            return null;
        }

        $plan['texts'][$textIndex]['position'] = $position;
        $plan['texts'][$textIndex]['chosen_by'] = 'artist';
        $touchedTexts[(string) $target['id']] = true;
        $changed[] = $this->textGroupLabel($target['role']).': '.$this->positionLabel($oldPosition).' → '.$position;

        return null;
    }

    /**
     * @param  array<string, mixed>  $plan
     * @param  array<string, mixed>  $operation
     * @param  list<string>  $changed
     * @param  array<string, bool>  $touchedTexts
     */
    private function removeText(array &$plan, array $operation, array &$changed, array &$touchedTexts, bool &$touchedLyricGroup): ?string
    {
        $textIndex = $this->textIndex($plan, $operation['text_id'] ?? null);
        if ($textIndex === null) {
            return 'Textul cerut nu există în montaj.';
        }

        $target = $plan['texts'][$textIndex];
        if (($target['role'] ?? null) === 'vers') {
            $plan['texts'] = array_values(array_filter($plan['texts'], fn (array $text) => ($text['role'] ?? null) !== 'vers'));
            $touchedLyricGroup = true;
            $changed[] = 'Versurile au fost ascunse';

            return null;
        }

        $role = $target['role'] ?? null;
        $plan['texts'] = array_values(array_filter(
            $plan['texts'],
            fn (array $text) => (string) ($text['id'] ?? '') !== (string) $target['id'],
        ));
        $touchedTexts[(string) $target['id']] = true;
        $changed[] = $role === 'pov'
            ? 'Textul POV a fost ascuns'
            : ($role === 'mesaj' ? 'Mesajul a fost ascuns' : 'Textul a fost ascuns');

        return null;
    }

    /** @param  array<string, mixed>  $plan */
    private function shotIndex(array $plan, mixed $id): ?int
    {
        foreach ($plan['shots'] ?? [] as $index => $shot) {
            if ((string) ($shot['id'] ?? '') === (string) $id) {
                return $index;
            }
        }

        return null;
    }

    /** @param  array<string, mixed>  $plan */
    private function textIndex(array $plan, mixed $id): ?int
    {
        foreach ($plan['texts'] ?? [] as $index => $text) {
            if ((string) ($text['id'] ?? '') === (string) $id) {
                return $index;
            }
        }

        return null;
    }

    /**
     * @param  array<string, mixed>  $plan
     * @param  array<string, bool>  $touchedShots
     * @param  array<string, bool>  $touchedTexts
     * @return list<string>
     */
    private function kept(array $plan, array $touchedShots, array $touchedTexts, bool $touchedLyricGroup): array
    {
        $kept = ['Piesa și fragmentul', 'Durata clipului', 'Tăieturile și ritmul montajului'];

        foreach ($plan['shots'] ?? [] as $index => $shot) {
            if (! isset($touchedShots[(string) ($shot['id'] ?? '')])) {
                $kept[] = 'Cadrul '.($index + 1).': '.($shot['label'] ?? 'imaginea').'.';
            }
        }

        $groups = [];
        foreach ($plan['texts'] ?? [] as $text) {
            $role = $text['role'] ?? 'text';
            if ($role === 'vers') {
                if ($touchedLyricGroup) {
                    continue;
                }
                $groups['vers'] = 'Versurile piesei';

                continue;
            }

            if (isset($touchedTexts[(string) ($text['id'] ?? '')])) {
                continue;
            }

            $groups[$role] = $this->textGroupLabel($role);
        }

        foreach ($groups as $group) {
            $kept[] = $group;
        }

        return $kept;
    }

    /**
     * @param  array<string, mixed>  $plan
     * @param  array<string, array{id: int, label: string, origin?: string|null}>  $footagesById
     */
    private function aiLabel(array $plan, array $footagesById): string
    {
        $hasOrigin = false;
        foreach ($plan['shots'] ?? [] as $shot) {
            $footage = $footagesById[(string) ($shot['footage_id'] ?? '')] ?? null;
            if (! $footage || ! array_key_exists('origin', $footage)) {
                continue;
            }

            $hasOrigin = true;
            if ($footage['origin'] === 'ai_image') {
                return 'Conține imagini generate cu AI';
            }
        }

        return $hasOrigin ? 'Montaj asistat de AI' : ($plan['ai_label'] ?? 'Montaj asistat de AI');
    }

    private function textRoleLabel(string $role): string
    {
        return match ($role) {
            'pov' => 'POV',
            'mesaj' => 'mesaj',
            default => $role,
        };
    }

    private function textGroupLabel(string $role): string
    {
        return $role === 'mesaj' ? 'Mesajul' : 'Textul '.$this->textRoleLabel($role);
    }

    private function positionLabel(mixed $position): string
    {
        return is_string($position) && in_array($position, ['sus', 'centru', 'jos'], true)
            ? $position
            : 'poziția curentă';
    }
}
