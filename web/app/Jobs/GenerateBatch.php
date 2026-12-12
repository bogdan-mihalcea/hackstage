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
use App\Songs\FragmentsFromAi;
use App\Songs\PickFragments;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Throwable;

class GenerateBatch implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $timeout = 180;

    public int $tries = 1;

    public function __construct(
        public int $songId,
        public ?int $apiRequestId = null,
        public ?string $requestId = null,
    ) {}

    public function handle(PickFragments $picker, BuildPlan $buildPlan): void
    {
        $song = Song::query()->find($this->songId);
        if (! $song) {
            return;
        }

        try {
            $lyrics = $song->lyrics ?? [];
            $answer = $this->chooseFragments($song, $lyrics);

            [$batch, $versions] = DB::transaction(function () use ($picker, $buildPlan, $lyrics, $answer): array {
                $song = Song::query()->lockForUpdate()->findOrFail($this->songId);
                $song->forceFill([
                    'status' => 'analiza',
                    'error' => null,
                ])->save();

                $aiFragments = $answer !== null && ($song->lyrics ?? []) === $lyrics
                    ? (new FragmentsFromAi($picker))->normalize($song, $answer)
                    : null;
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
                    ApiRequest::query()->whereKey($this->apiRequestId)->update([
                        'status' => 'gata',
                        'response' => json_encode([
                            'status' => 'gata',
                            'request_id' => $this->requestId,
                            'batch_id' => $batch->id,
                        ], JSON_UNESCAPED_UNICODE),
                    ]);
                }

                return [$batch, $versions];
            });
        } catch (Throwable $exception) {
            $message = $exception->getMessage();
            if ($message === '' || ! preg_match('/[ăâîșț]/iu', $message)) {
                $message = 'Nu am putut pregăti lotul. Încearcă din nou.';
            }

            Song::query()->whereKey($this->songId)->update([
                'status' => 'eroare',
                'error' => $message,
            ]);

            if ($this->apiRequestId !== null) {
                ApiRequest::query()->whereKey($this->apiRequestId)->update([
                    'status' => 'gata',
                    'response' => json_encode(['message' => $message], JSON_UNESCAPED_UNICODE),
                ]);
            }

            return;
        }

        foreach ($versions as $index => $version) {
            RenderVersion::dispatch($version->id)->onQueue($index === 0 ? 'priority' : 'default');
        }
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
        } catch (Throwable) {
            return null;
        }
    }

    public function failed(?Throwable $exception): void
    {
        $message = 'Nu am putut pregăti lotul. Încearcă din nou.';

        Song::query()->whereKey($this->songId)->update([
            'status' => 'eroare',
            'error' => $message,
        ]);

        if ($this->apiRequestId !== null) {
            ApiRequest::query()->whereKey($this->apiRequestId)->update([
                'status' => 'gata',
                'response' => json_encode(['message' => $message], JSON_UNESCAPED_UNICODE),
            ]);
        }
    }
}
