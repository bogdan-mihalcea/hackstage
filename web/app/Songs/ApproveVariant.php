<?php

namespace App\Songs;

use App\Kits\IssueKit;
use App\Models\Variant;
use App\Models\Version;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Throwable;

class ApproveVariant
{
    /**
     * @return array{variant_id: int, approved_version_id: int, kit: array{token: string, url: string}}
     */
    public function run(Variant $variant, int $versionId): array
    {
        return DB::transaction(function () use ($variant, $versionId): array {
            $variant = Variant::query()->lockForUpdate()->findOrFail($variant->id);
            $version = Version::query()
                ->where('variant_id', $variant->id)
                ->lockForUpdate()
                ->find($versionId);

            if (! $version) {
                throw new ApprovalRejected('Versiunea nu aparține acestei variante.');
            }

            if ($version->render_status !== 'gata') {
                throw new ApprovalRejected('Versiunea nu este încă randată.');
            }

            $version->loadMissing('variant.song', 'variant.fragment');
            $plan = $version->plan ?? [];
            $disk = Storage::disk('local');
            $token = $version->kit_token ?: $this->newToken();

            $version->forceFill([
                'kit_token' => $token,
                'approved_at' => $version->approved_at ?? now(),
            ])->save();

            try {
                IssueKit::run(
                    token: $token,
                    version_id: $version->id,
                    title: $version->variant->song->title,
                    artist: $version->variant->song->artist,
                    fan_prompt: $version->variant->fragment->fan_prompt,
                    song_audio_path: $disk->path($version->variant->song->audio_path),
                    fragment_start: (float) ($plan['fragment']['start'] ?? $version->variant->fragment->start),
                    fragment_end: (float) ($plan['fragment']['end'] ?? $version->variant->fragment->end),
                    lyrics: $plan['lyrics'] ?? [],
                    clip_video_path: $version->output_path ? $disk->path($version->output_path) : null,
                    clip_poster_path: $version->poster_path ? $disk->path($version->poster_path) : null,
                    ai_label: $plan['ai_label'] ?? 'Montaj asistat de AI',
                );
            } catch (Throwable $exception) {
                File::deleteDirectory(storage_path('app/kits/'.$token));

                throw $exception;
            }

            $variant->forceFill([
                'status' => 'aprobat',
                'approved_version_id' => $version->id,
            ])->save();

            return [
                'variant_id' => $variant->id,
                'approved_version_id' => $version->id,
                'kit' => [
                    'token' => $token,
                    'url' => url('/k/'.$token.'?e=qr'),
                ],
            ];
        });
    }

    private function newToken(): string
    {
        $alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

        do {
            $token = '';
            for ($index = 0; $index < 10; $index++) {
                $token .= $alphabet[random_int(0, strlen($alphabet) - 1)];
            }
        } while (Version::query()->where('kit_token', $token)->exists());

        return $token;
    }
}
