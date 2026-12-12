<?php

namespace App\Kits;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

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

        KitOpen::query()->firstOrCreate(
            ['kit_id' => $kit->id, 'key_hash' => hash('sha256', $fanKey)],
            ['version_id' => $kit->version_id, 'source' => 'aplicatie', 'entry' => $entry],
        );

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
            'campaign' => null,
        ]);
    }

    private function mediaUrl(Request $request, string $token, string $type, ?string $relativePath): ?string
    {
        if ($relativePath === null || ! is_file(storage_path('app/'.$relativePath))) {
            return null;
        }

        return $request->getSchemeAndHttpHost().'/api/k/'.rawurlencode($token).'/'.$type;
    }
}
