<?php

namespace App\Kits;

use App\Campaigns\Campaign;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class KitController
{
    public function open(Request $request, string $token): JsonResponse
    {
        $fanKey = $request->header('X-Fan-Key');
        if (! is_string($fanKey) || trim($fanKey) === '') {
            return response()->json(['message' => 'Lipsește cheia de acces a fanului.'], 400);
        }

        $kit = Kit::query()->where('token', $token)->first();
        if ($kit === null) {
            return response()->json(['message' => 'Kitul nu există sau nu mai e valabil.'], 404);
        }

        $entry = $request->input('entry', 'link');
        if (! is_string($entry) || ! in_array($entry, ['qr', 'buton', 'link'], true)) {
            return response()->json(['message' => 'Alege o cale validă pentru deschiderea kitului.'], 422);
        }

        $source = $request->input('source', 'aplicatie');
        if (! is_string($source) || ! in_array($source, ['aplicatie', 'browser'], true)) {
            return response()->json(['message' => 'Alege o sursă validă pentru deschiderea kitului.'], 422);
        }

        KitOpen::query()->firstOrCreate(
            ['kit_id' => $kit->id, 'key_hash' => hash('sha256', $fanKey)],
            ['version_id' => $kit->version_id, 'source' => $source, 'entry' => $entry],
        );

        $campaign = Campaign::query()
            ->where('kit_id', $kit->id)
            ->latest('id')
            ->first();

        return response()->json([
            'version_id' => $kit->version_id === null ? null : (int) $kit->version_id,
            'title' => $kit->title,
            'artist' => $kit->artist,
            'fan_prompt' => $kit->fan_prompt ?? '',
            'duration' => (float) $kit->duration,
            'limits' => [
                'min_seconds' => 3,
                'max_seconds' => (float) min(8, $kit->duration),
            ],
            'audio_url' => $this->mediaUrl($request, $token, 'audio', $kit->audio_path),
            'lyrics' => $kit->lyrics,
            'clip' => [
                'video_url' => $this->mediaUrl($request, $token, 'clip', $kit->clip_video_path),
                'poster_url' => $this->mediaUrl($request, $token, 'poster', $kit->clip_poster_path),
            ],
            'layout' => [
                'center_y' => 0.66,
                'max_width' => 0.70,
                'font_size' => 0.052,
            ],
            'ai_label' => $kit->ai_label,
            'campaign' => $campaign === null ? null : [
                'id' => (int) $campaign->id,
                'partner_name' => $campaign->partner_name,
                'title' => $campaign->title,
                'reward' => $campaign->reward,
                'rules' => $campaign->rules,
                'hashtag' => $campaign->hashtag,
                'ends_at' => $campaign->ends_at?->toIso8601String(),
                'entry_open' => $campaign->status === 'activa'
                    && ($campaign->ends_at === null || $campaign->ends_at->greaterThanOrEqualTo(now())),
            ],
        ]);
    }

    public function audio(string $token): BinaryFileResponse|JsonResponse
    {
        return $this->fileResponse($token, 'audio_path', 'audio/mp4');
    }

    public function clip(string $token): BinaryFileResponse|JsonResponse
    {
        return $this->fileResponse($token, 'clip_video_path', 'video/mp4');
    }

    public function poster(string $token): BinaryFileResponse|JsonResponse
    {
        return $this->fileResponse($token, 'clip_poster_path', 'image/jpeg');
    }

    private function mediaUrl(Request $request, string $token, string $type, ?string $relativePath): ?string
    {
        if ($relativePath === null || ! is_file(storage_path('app/'.$relativePath))) {
            return null;
        }

        return $request->getSchemeAndHttpHost().'/api/k/'.rawurlencode($token).'/'.$type;
    }

    /**
     * @param  'audio_path'|'clip_video_path'|'clip_poster_path'  $column
     */
    private function fileResponse(string $token, string $column, string $contentType): BinaryFileResponse|JsonResponse
    {
        $kit = Kit::query()->where('token', $token)->first();
        if ($kit === null) {
            return response()->json(['message' => 'Kitul nu există sau nu mai e valabil.'], 404);
        }

        $relativePath = match ($column) {
            'audio_path' => $kit->audio_path,
            'clip_video_path' => $kit->clip_video_path,
            'clip_poster_path' => $kit->clip_poster_path,
        };
        if (! is_string($relativePath) || ! is_file(storage_path('app/'.$relativePath))) {
            return response()->json(['message' => 'Fișierul media nu este disponibil.'], 404);
        }

        return response()->file(storage_path('app/'.$relativePath), [
            'Content-Type' => $contentType,
            'Accept-Ranges' => 'bytes',
        ]);
    }
}
