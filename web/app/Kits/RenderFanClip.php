<?php

namespace App\Kits;

use App\Kits\Render\FanClipInput;
use App\Kits\Render\FanClipRenderer;
use App\Kits\Render\FanClipRenderException;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Throwable;

class RenderFanClip implements ShouldQueue
{
    use Dispatchable;
    use InteractsWithQueue;
    use Queueable;
    use SerializesModels;

    public int $tries = 1;

    public int $timeout = 180;

    public function __construct(public int $fanClipId)
    {
        $this->onQueue('priority');
    }

    public function handle(): void
    {
        $fanClip = FanClip::query()->with('kit')->find($this->fanClipId);
        if ($fanClip === null) {
            return;
        }

        $fanClip->forceFill(['status' => 'randare', 'error' => null])->save();

        try {
            $uploadPath = storage_path('app/'.$fanClip->upload_path);
            $kit = $fanClip->kit;
            if ($kit === null || ! is_file($uploadPath)) {
                throw new FanClipRenderException('Filmarea sau fragmentul audio nu este disponibil.');
            }

            $result = app(FanClipRenderer::class)->render(new FanClipInput(
                footagePath: $uploadPath,
                fragmentAudioPath: storage_path('app/'.$kit->audio_path),
                lyrics: $kit->lyrics ?? [],
                maxSeconds: min(8, $kit->duration),
                // The fan clip holds only the fan's own footage, so it never carries the
                // "contains AI-generated images" label of the approved clip (plan/05).
                aiLabel: 'Montaj asistat de AI',
                outputDirectory: storage_path('app/fan-clips/'.$fanClip->id),
                audioOffsetMs: $fanClip->audio_offset_ms,
            ));

            $fanClip->forceFill([
                'status' => 'gata',
                'output_path' => $this->relativePath($result->outputPath),
                'poster_path' => $this->relativePath($result->posterPath),
                'render_ms' => $result->renderMs,
                'warning' => $result->warning,
                'error' => null,
            ])->save();
        } catch (FanClipRenderException $exception) {
            $this->markFailed($fanClip, $exception->getMessage());
        } catch (Throwable) {
            $this->markFailed($fanClip, 'Nu am putut monta clipul. Filmarea rămâne pe telefon pentru o nouă încercare.');
        }
    }

    public function failed(?Throwable $exception): void
    {
        $fanClip = FanClip::query()->find($this->fanClipId);
        if ($fanClip === null) {
            return;
        }

        $message = $exception instanceof FanClipRenderException && trim($exception->getMessage()) !== ''
            ? $exception->getMessage()
            : 'Nu am putut monta clipul. Filmarea rămâne pe telefon pentru o nouă încercare.';

        $this->markFailed($fanClip, $message);
    }

    private function markFailed(FanClip $fanClip, string $message): void
    {
        // The fan sees `error` as it is. Only messages about their own footage pass;
        // FFmpeg output and server paths go to the log.
        $forFan = [
            'Fișierul nu conține o filmare video.',
            'Filmarea are sub 3 secunde. Filmează puțin mai mult.',
        ];
        if (! in_array($message, $forFan, true)) {
            Log::warning('Fan clip render failed', ['fan_clip_id' => $fanClip->id, 'detail' => $message]);
            $message = 'Nu am putut monta clipul. Filmarea rămâne pe telefon pentru o nouă încercare.';
        }

        $fanClip->forceFill(['status' => 'eroare', 'error' => $message])->save();
    }

    private function relativePath(string $absolutePath): string
    {
        $root = rtrim(storage_path('app'), DIRECTORY_SEPARATOR).DIRECTORY_SEPARATOR;

        return str_starts_with($absolutePath, $root)
            ? substr($absolutePath, strlen($root))
            : $absolutePath;
    }
}
