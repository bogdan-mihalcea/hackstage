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
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Throwable;

class RenderVersion implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $timeout = 180;

    public int $tries = 1;

    public function __construct(public int $versionId) {}

    public function handle(RenderPlan $engine): void
    {
        $version = Version::query()->with('variant.song', 'variant.fragment.batch')->find($this->versionId);
        if (! $version) {
            return;
        }

        $startedAt = hrtime(true);
        $version->forceFill([
            'render_status' => 'randare',
            'error' => null,
        ])->save();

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
            $result = $engine->run($version->plan, $audioPath, $footagePaths, $outputBase);

            $version->forceFill([
                'render_status' => 'gata',
                'output_path' => $relativeBase.'.mp4',
                'poster_path' => $relativeBase.'.jpg',
                'render_ms' => (int) ($result['render_ms'] ?? round((hrtime(true) - $startedAt) / 1_000_000)),
                'error' => null,
            ])->save();

            $this->updateBatchProgress($version);
        } catch (Throwable $exception) {
            $message = $exception instanceof RenderFailed
                ? $exception->getMessage()
                : 'Nu am putut randa clipul. Încearcă din nou.';

            $version->forceFill([
                'render_status' => 'eroare',
                'render_ms' => (int) round((hrtime(true) - $startedAt) / 1_000_000),
                'error' => $message,
            ])->save();

            $this->updateBatchProgress($version);
        }
    }

    public function failed(?Throwable $exception): void
    {
        $version = Version::query()->with('variant.fragment.batch')->find($this->versionId);
        if (! $version) {
            return;
        }

        $version->forceFill([
            'render_status' => 'eroare',
            'error' => 'Nu am putut randa clipul. Încearcă din nou.',
        ])->save();

        $this->updateBatchProgress($version);
    }

    private function updateBatchProgress(Version $version): void
    {
        $batchId = $version->variant->fragment->batch_id;

        DB::transaction(function () use ($batchId, $version): void {
            $batch = Batch::query()->lockForUpdate()->find($batchId);
            if (! $batch) {
                return;
            }

            if ($version->render_status === 'gata' && $batch->first_clip_ready_at === null) {
                $batch->first_clip_ready_at = now();
            }

            $hasPendingVersions = Version::query()
                ->whereHas('variant.fragment', fn ($query) => $query->where('batch_id', $batch->id))
                ->whereNotIn('render_status', ['gata', 'eroare'])
                ->exists();

            if (! $hasPendingVersions && $batch->ready_at === null) {
                $batch->ready_at = now();
            }

            $batch->save();
        });
    }
}
