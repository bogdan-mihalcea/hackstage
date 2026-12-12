<?php

namespace App\Jobs;

use App\Ai\ChoosesFragments;
use App\Models\ApiRequest;
use App\Models\Batch;
use App\Models\Footage;
use App\Models\Fragment;
use App\Models\Song;
use App\Models\Variant;
use App\Models\Version;
use App\Songs\BuildPlan;
use App\Songs\ExpireStaleWork;
use App\Songs\FragmentsFromAi;
use App\Songs\PickFragments;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use InvalidArgumentException;
use RuntimeException;
use Throwable;

class GenerateBatch implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    private const ERROR = 'Nu am putut pregăti lotul. Încearcă din nou.';

    public int $timeout = 180;

    public int $tries = 1;

    public bool $failOnTimeout = true;

    public ?int $enqueuedAt = null;

    public function __construct(
        public int $songId,
        public ?int $apiRequestId = null,
        public ?string $requestId = null,
    ) {}

    public function enqueue(): void
    {
        try {
            $this->enqueuedAt = now()->timestamp;
            Bus::dispatch($this->onQueue('priority'));
        } catch (Throwable $exception) {
            report($exception);
            $this->failed($exception);
        }
    }

    public function handle(PickFragments $picker, BuildPlan $buildPlan): void
    {
        try {
            if ($this->enqueuedAt !== null && $this->enqueuedAt < ExpireStaleWork::cutoff()->timestamp) {
                app(ExpireStaleWork::class)->run(Song::query()->whereKey($this->songId));

                return;
            }

            $song = Song::query()->find($this->songId);
            if (! $song || ! $this->canGenerate($song)) {
                $this->failRequest(self::ERROR);

                return;
            }

            if ($song->status !== 'analiza') {
                Song::query()->whereKey($song->id)->where('status', $song->status)
                    ->update(['status' => 'analiza', 'error' => null]);
            }

            // The stale-work window counts from the moment the job really starts, not from
            // the request: a job that waited in the queue must not expire during its AI call.
            Song::query()->whereKey($song->id)->update(['updated_at' => now()]);
            if ($this->apiRequestId !== null) {
                ApiRequest::query()->whereKey($this->apiRequestId)->update(['updated_at' => now()]);
            }

            $lyrics = $song->lyrics ?? [];
            $answer = $this->chooseFragments($song, $lyrics);

            $versions = DB::transaction(function () use ($picker, $buildPlan, $lyrics, $answer): array {
                $song = Song::query()->lockForUpdate()->find($this->songId);
                if (! $song || ! $this->canGenerate($song)) {
                    $this->failRequest(self::ERROR);

                    return [];
                }

                $aiFragments = $answer !== null && ($song->lyrics ?? []) === $lyrics
                    ? (new FragmentsFromAi($picker))->normalize($song, $answer)
                    : null;
                if ($answer !== null && $aiFragments === null) {
                    // Say why the batch is "simulat" although the AI answered.
                    Log::warning('AI fragment choice rejected by validation; using rules', [
                        'lyrics_changed' => ($song->lyrics ?? []) !== $lyrics,
                        'fragments' => array_map(
                            fn ($fragment): array => is_array($fragment)
                                ? ['kind' => $fragment['kind'] ?? null, 'line_ids' => $fragment['line_ids'] ?? null]
                                : [],
                            is_array($answer['fragments'] ?? null) ? $answer['fragments'] : [],
                        ),
                    ]);
                }

                $selections = $aiFragments === null ? $picker->pick($song) : array_column($aiFragments, 'attributes');

                $batch = Batch::query()->create([
                    'song_id' => $song->id,
                    'number' => ((int) $song->batches()->max('number')) + 1,
                    'ai_mode' => $aiFragments === null ? 'simulat' : config('seed.ai.mode'),
                    'started_at' => now(),
                ]);

                $fragments = [];
                foreach ($selections as $attributes) {
                    $fragments[] = Fragment::query()->create([
                        ...$attributes,
                        'batch_id' => $batch->id,
                        'song_id' => $song->id,
                    ])->setRelation('song', $song);
                }

                $versions = [];
                foreach ($fragments as $index => $fragment) {
                    foreach (['pov', 'mesaj', 'tranzitie'] as $format) {
                        $variant = Variant::query()->create([
                            'song_id' => $song->id,
                            'fragment_id' => $fragment->id,
                            'format' => $format,
                            'status' => 'propus',
                        ]);
                        $versions[] = Version::query()->create([
                            'variant_id' => $variant->id,
                            'number' => 1,
                            'author' => 'ai',
                            'plan' => $buildPlan->build($fragment, $format, $aiFragments[$index]['content'][$format] ?? []),
                            'render_status' => 'in_coada',
                        ]);
                    }
                }

                $song->forceFill([
                    'batch_id' => $batch->id,
                    'status' => 'gata',
                    'error' => null,
                ])->save();

                if ($this->apiRequestId !== null) {
                    ApiRequest::query()->whereKey($this->apiRequestId)->where('status', 'in_lucru')->update([
                        'status' => 'gata',
                        'response' => json_encode([
                            'status' => 'gata',
                            'request_id' => $this->requestId,
                            'batch_id' => $batch->id,
                        ], JSON_UNESCAPED_UNICODE),
                    ]);
                }

                return $versions;
            });
        } catch (Throwable $exception) {
            $message = in_array($exception::class, [RuntimeException::class, InvalidArgumentException::class], true)
                && preg_match('/[ăâîșț]/iu', $exception->getMessage())
                ? $exception->getMessage()
                : self::ERROR;
            $this->markError($message);

            return;
        }

        foreach ($versions as $index => $version) {
            (new RenderVersion($version->id))->enqueue($index === 0 ? 'priority' : 'default');
        }
    }

    private function canGenerate(Song $song): bool
    {
        $canGenerate = in_array($song->status, ['versuri', 'analiza', 'gata'], true)
            || ($song->status === 'nou' && ! empty($song->lyrics));

        return $canGenerate && $this->hasPendingRequest();
    }

    private function chooseFragments(Song $song, array $lyrics): ?array
    {
        if (! app()->bound(ChoosesFragments::class)) {
            return null;
        }

        try {
            $footages = $song->footages()->get(['id', 'label', 'duration'])
                ->map(fn (Footage $footage): array => $footage->only(['id', 'label', 'duration']))
                ->all();

            return app(ChoosesFragments::class)->choose($lyrics, $footages);
        } catch (Throwable $exception) {
            Log::warning('AI fragment choice failed; using rules', ['error' => $exception::class.': '.$exception->getMessage()]);

            return null;
        }
    }

    public function failed(?Throwable $exception): void
    {
        $this->markError(self::ERROR);
    }

    private function markError(string $message): void
    {
        DB::transaction(function () use ($message): void {
            if (! $this->hasPendingRequest()) {
                return;
            }

            Song::query()->whereKey($this->songId)->where('status', 'analiza')->update([
                'status' => 'eroare',
                'error' => $message,
            ]);
            $this->failRequest($message);
        });
    }

    private function hasPendingRequest(): bool
    {
        return $this->apiRequestId === null
            || ApiRequest::query()->whereKey($this->apiRequestId)->where('status', 'in_lucru')->exists();
    }

    private function failRequest(string $message): void
    {
        if ($this->apiRequestId !== null) {
            ApiRequest::query()->whereKey($this->apiRequestId)->where('status', 'in_lucru')->update([
                'status' => 'eroare',
                'response' => json_encode(['message' => $message], JSON_UNESCAPED_UNICODE),
            ]);
        }
    }
}
