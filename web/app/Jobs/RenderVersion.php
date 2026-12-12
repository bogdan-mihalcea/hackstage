<?php

namespace App\Jobs;

use App\Models\Batch;
use App\Models\Footage;
use App\Models\Version;
use App\Video\RenderFailed;
use App\Video\RenderPlan;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Throwable;

class RenderVersion implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $timeout = 180;

    public int $tries = 1;

    public bool $failOnTimeout = true;

    public function __construct(public int $versionId) {}

    public function enqueue(string $queue): void
    {
        try {
            Bus::dispatch($this->onQueue($queue));
        } catch (Throwable $exception) {
            report($exception);
            $this->failed($exception);
        }
    }

    public function handle(RenderPlan $engine): void
    {
        $version = Version::query()->with('variant.song', 'variant.fragment.batch')->find($this->versionId);
        if (! $version || ! Version::query()->whereKey($version->id)->where('render_status', 'in_coada')
            ->update(['render_status' => 'randare', 'error' => null])) {
            return;
        }

        $startedAt = hrtime(true);

        try {
            $song = $version->variant->song;
            $disk = Storage::disk('local');
            $audioPath = $disk->path($song->audio_path);
            if (! is_file($audioPath)) {
                throw new RenderFailed('Fișierul audio al piesei nu mai este disponibil.');
            }

            $footageIds = collect($version->plan['shots'] ?? [])
                ->pluck('footage_id')
                ->unique()
                ->all();
            $footages = Footage::query()->whereIn('id', $footageIds)->get()->keyBy('id');
            $footagePaths = [];

            foreach ($footageIds as $footageId) {
                $footage = $footages->get($footageId);
                if (! $footage) {
                    throw new RenderFailed('O imagine din montaj nu mai este disponibilă.');
                }

                $path = $disk->path($footage->path);
                if (! is_file($path)) {
                    throw new RenderFailed('Fișierul unei imagini din montaj nu mai este disponibil.');
                }

                $footagePaths[$footage->id] = $path;
            }

            $relativeBase = 'media/versions/'.$version->id;
            $outputBase = storage_path('app/private/'.$relativeBase);
            File::ensureDirectoryExists(dirname($outputBase));
            $rendered = $engine->run($version->plan, $audioPath, $footagePaths, $outputBase);

            $result = [
                'render_status' => 'gata',
                'output_path' => $relativeBase.'.mp4',
                'poster_path' => $relativeBase.'.jpg',
                'render_ms' => (int) ($rendered['render_ms'] ?? round((hrtime(true) - $startedAt) / 1_000_000)),
                'error' => null,
            ];
        } catch (Throwable $exception) {
            $message = $exception instanceof RenderFailed ? trim($exception->getMessage()) : '';

            $result = [
                'render_status' => 'eroare',
                'render_ms' => (int) round((hrtime(true) - $startedAt) / 1_000_000),
                'error' => $message !== '' ? $message : Version::RENDER_ERROR,
            ];
        }

        $this->finish($version, $result);
    }

    public function failed(?Throwable $exception): void
    {
        $version = Version::query()->with('variant.fragment.batch')->find($this->versionId);
        if (! $version) {
            return;
        }

        $this->finish($version, [
            'render_status' => 'eroare',
            'error' => Version::RENDER_ERROR,
        ]);
    }

    private function finish(Version $version, array $result): void
    {
        $batchId = $version->variant->fragment->batch_id;

        DB::transaction(function () use ($batchId, $version, $result): void {
            $batch = Batch::query()->lockForUpdate()->find($batchId);
            if (! $batch) {
                return;
            }

            $finished = Version::query()->whereKey($version->id)
                ->whereIn('render_status', Version::PENDING_RENDER_STATUSES)->update($result);
            if ($finished && $result['render_status'] === 'gata' && $batch->first_clip_ready_at === null) {
                $batch->update(['first_clip_ready_at' => now()]);
            }

            Batch::awaitingRenderCompletion()->whereKey($batchId)->update(['ready_at' => now()]);
        }, attempts: 3);
    }
}
