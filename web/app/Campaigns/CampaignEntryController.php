<?php

namespace App\Campaigns;

use App\Kits\FanClip;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CampaignEntryController
{
    public function store(Request $request, int $id): JsonResponse
    {
        $fanKey = $request->header('X-Fan-Key');
        if (! is_string($fanKey) || trim($fanKey) === '') {
            return response()->json(['message' => 'Lipsește cheia de acces a fanului.'], 400);
        }

        $clip = FanClip::query()->with('kitOpen')->find($id);
        if ($clip === null || $clip->kitOpen === null
            || ! hash_equals($clip->kitOpen->key_hash, hash('sha256', $fanKey))) {
            return response()->json(['message' => 'Clipul nu există.'], 404);
        }

        if ($clip->status !== 'gata') {
            return response()->json(['message' => 'Clipul nu e gata încă.'], 409);
        }

        $postUrl = $request->input('post_url');
        if (! is_string($postUrl) || ! filter_var($postUrl, FILTER_VALIDATE_URL)
            || parse_url($postUrl, PHP_URL_SCHEME) !== 'https') {
            return response()->json(['message' => 'Linkul postării trebuie să fie o adresă HTTPS validă.'], 422);
        }

        $entry = CampaignEntry::query()->where('fan_clip_id', $clip->id)->first();
        if ($entry !== null) {
            if ($entry->status === 'trimisa' && $entry->post_url !== $postUrl) {
                $entry->forceFill([
                    'post_url' => $postUrl,
                    'platform' => self::platformFor($postUrl),
                ])->save();
            }

            return response()->json([
                ...$entry->forApi(),
                'campaign_id' => (int) $entry->campaign_id,
            ]);
        }

        $campaign = Campaign::query()
            ->where('kit_id', $clip->kit_id)
            ->where('status', 'activa')
            ->latest('id')
            ->first();

        if ($campaign === null || ($campaign->ends_at !== null && $campaign->ends_at->isBefore(now()))) {
            return response()->json(['message' => 'Înscrierile pentru acest kit nu sunt deschise.'], 409);
        }

        $entry = CampaignEntry::query()->create([
            'campaign_id' => $campaign->id,
            'fan_clip_id' => $clip->id,
            'post_url' => $postUrl,
            'platform' => self::platformFor($postUrl),
            'code' => CampaignEntry::generateCode(),
            'status' => 'trimisa',
        ]);

        return response()->json([
            ...$entry->forApi(),
            'campaign_id' => (int) $entry->campaign_id,
        ]);
    }

    private static function platformFor(string $postUrl): string
    {
        $host = strtolower((string) parse_url($postUrl, PHP_URL_HOST));

        if ($host === 'tiktok.com' || str_ends_with($host, '.tiktok.com')) {
            return 'tiktok';
        }

        if ($host === 'instagram.com' || str_ends_with($host, '.instagram.com')) {
            return 'instagram';
        }

        return 'alta';
    }
}
