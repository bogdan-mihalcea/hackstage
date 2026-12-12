<?php

namespace App\Corrections;

use App\Ai\InterpretsCorrection;
use App\Jobs\RenderVersion;
use App\Models\Variant;
use App\Models\Version;
use Illuminate\Support\Facades\DB;
use Throwable;

class CorrectVariant
{
    public function __construct(
        private readonly ApplyCorrection $applyCorrection,
        private readonly InterpretByRules $interpretByRules,
    ) {}

    /**
     * @return array{version_id: int|null, rejected: array{mode: string, summary: string, reasons: list<string>}|null}
     */
    public function run(Variant $variant, int $baseVersionId, string $instruction): array
    {
        $variant->loadMissing('song.footages');
        $baseVersion = Version::query()
            ->where('variant_id', $variant->id)
            ->find($baseVersionId);

        if (! $baseVersion) {
            throw new \InvalidArgumentException('Versiunea de bază nu aparține acestei variante.');
        }

        $plan = $baseVersion->plan ?? [];
        $footages = $variant->song->footages->map(fn ($footage) => [
            'id' => (int) $footage->id,
            'label' => $footage->label,
            'origin' => $footage->origin,
        ])->all();
        $aiFootages = array_map(fn (array $footage) => [
            'id' => $footage['id'],
            'label' => $footage['label'],
        ], $footages);
        [$interpretation, $mode] = $this->interpret($plan, $aiFootages, $instruction);

        if ($interpretation['unsupported'] !== null) {
            return [
                'version_id' => null,
                'rejected' => [
                    'mode' => $mode,
                    'summary' => $interpretation['summary'],
                    'reasons' => [$interpretation['unsupported']],
                ],
            ];
        }

        $result = $this->applyCorrection->apply($plan, $footages, $interpretation['ops']);
        if ($result['changed'] === []) {
            $reasons = $result['rejected'] !== []
                ? $result['rejected']
                : ['Corectura nu a produs modificări în montaj.'];

            return [
                'version_id' => null,
                'rejected' => [
                    'mode' => $mode,
                    'summary' => $interpretation['summary'],
                    'reasons' => $reasons,
                ],
            ];
        }

        $versionId = DB::transaction(function () use ($variant, $baseVersion, $instruction, $interpretation, $mode, $result): int {
            $lockedVariant = Variant::query()->lockForUpdate()->findOrFail($variant->id);
            $number = (int) $lockedVariant->versions()->max('number') + 1;

            $version = $lockedVariant->versions()->create([
                'number' => $number,
                'parent_id' => $baseVersion->id,
                'author' => 'artist',
                'instruction' => $instruction,
                'plan' => $result['plan'],
                'changes' => [
                    'author' => 'artist',
                    'mode' => $mode,
                    'summary' => $interpretation['summary'],
                    'changed' => $result['changed'],
                    'kept' => $result['kept'],
                    'rejected' => $result['rejected'],
                ],
                'render_status' => 'in_coada',
            ]);

            return $version->id;
        });

        RenderVersion::dispatch($versionId)->onQueue('priority');

        return ['version_id' => $versionId, 'rejected' => null];
    }

    /**
     * @param  array<string, mixed>  $plan
     * @param  list<array{id: int, label: string}>  $footages
     * @return array{0: array{summary: string, ops: list<array<string, mixed>>, unsupported: string|null}, 1: string}
     */
    private function interpret(array $plan, array $footages, string $instruction): array
    {
        if (app()->bound(InterpretsCorrection::class)) {
            try {
                $interpretation = app(InterpretsCorrection::class)->interpret($plan, $footages, $instruction);
                if ($this->validInterpretation($interpretation)) {
                    return [$interpretation, config('seed.ai.mode')];
                }
            } catch (Throwable $exception) {
                report($exception);
            }
        }

        return [$this->interpretByRules->interpret($plan, $footages, $instruction), 'simulat'];
    }

    private function validInterpretation(mixed $interpretation): bool
    {
        return is_array($interpretation)
            && is_string($interpretation['summary'] ?? null)
            && is_array($interpretation['ops'] ?? null)
            && (array_is_list($interpretation['ops']) || $interpretation['ops'] === [])
            && (($interpretation['unsupported'] ?? null) === null || is_string($interpretation['unsupported']));
    }
}
