<?php

namespace App\Campaigns;

use App\Kits\FanClip;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Throwable;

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
            || parse_url($postUrl, PHP_URL_SCHEME) !== 'https'
            || ! is_string(parse_url($postUrl, PHP_URL_HOST))) {
            return response()->json(['message' => 'Linkul postării trebuie să fie o adresă HTTPS validă.'], 422);
        }

        $entry = CampaignEntry::query()->where('fan_clip_id', $clip->id)->first();
        if ($entry !== null) {
            if ($entry->status === 'trimisa') {
                $this->verifyPost($entry);
            }

            return response()->json(['entry' => $entry->fresh()->forApi()]);
        }

        $campaign = Campaign::query()
            ->where('kit_id', $clip->kit_id)
            ->where('status', 'activa')
            ->latest('id')
            ->first();

        if ($campaign === null || ($campaign->ends_at !== null && $campaign->ends_at->isPast())) {
            return response()->json(['message' => 'Înscrierile pentru acest kit nu sunt deschise.'], 409);
        }

        $entry = CampaignEntry::query()->create([
            'campaign_id' => $campaign->id,
            'fan_clip_id' => $clip->id,
            'post_url' => $postUrl,
            'platform' => self::platformFor($postUrl),
            'video_id' => self::videoIdFromUrl($postUrl),
            'code' => CampaignEntry::generateCode(),
            'status' => 'trimisa',
        ]);

        $this->verifyPost($entry);

        return response()->json(['entry' => $entry->fresh()->forApi()]);
    }

    public static function platformFor(string $postUrl): string
    {
        $host = strtolower((string) parse_url($postUrl, PHP_URL_HOST));

        if (in_array($host, ['tiktok.com', 'www.tiktok.com', 'm.tiktok.com', 'vm.tiktok.com'], true)) {
            return 'tiktok';
        }

        if ($host === 'instagram.com') {
            return 'instagram';
        }

        return 'alta';
    }

    public static function videoIdFromUrl(string $postUrl): ?string
    {
        $path = (string) parse_url($postUrl, PHP_URL_PATH);

        return preg_match('~(?:^|/)@[^/]+/video/(\d+)(?:/|$)~', $path, $matches) === 1
            ? $matches[1]
            : null;
    }

    private function verifyPost(CampaignEntry $entry): void
    {
        if ($entry->platform !== 'tiktok') {
            $entry->forceFill([
                'status' => 'trimisa',
                'note' => 'Verificarea automată este disponibilă doar pentru TikTok.',
            ])->save();

            return;
        }

        try {
            $url = $entry->post_url;
            if (self::hostFor($url) === 'vm.tiktok.com') {
                $url = $this->resolveShortUrl($url);
                if ($url === null) {
                    $this->markUnverified($entry);

                    return;
                }
            }

            if (self::platformFor($url) !== 'tiktok') {
                $this->markUnverified($entry);

                return;
            }

            $videoId = self::videoIdFromUrl($url);
            if ($videoId !== null && $entry->video_id !== $videoId) {
                $entry->forceFill(['video_id' => $videoId])->save();
            }

            $canonicalUrl = $this->canonicalUrl($url, $videoId);
            $response = Http::timeout(5)->get('https://www.tiktok.com/oembed', ['url' => $canonicalUrl]);
            $data = $response->json();

            if (! $response->successful() || ! is_array($data)
                || ! is_string($data['author_name'] ?? null)
                || ! is_string($data['title'] ?? null)
                || ! is_string($data['thumbnail_url'] ?? null)) {
                $this->markUnverified($entry);

                return;
            }

            $campaign = $entry->campaign;
            $hashtag = trim((string) $campaign?->hashtag);
            $hashtagFound = $hashtag === '' || mb_stripos($data['title'], $hashtag) !== false;

            $entry->forceFill([
                'video_id' => $videoId,
                'post_author' => $data['author_name'],
                'post_title' => $data['title'],
                'post_thumbnail_url' => $data['thumbnail_url'],
                'status' => $hashtagFound ? 'verificata' : 'trimisa',
                'note' => $hashtagFound ? null : 'Descrierea nu are hashtag-ul campaniei.',
            ])->save();
        } catch (Throwable) {
            $this->markUnverified($entry);
        }
    }

    private function resolveShortUrl(string $url): ?string
    {
        $response = Http::timeout(5)
            ->withOptions(['allow_redirects' => false])
            ->get($url);

        $location = $response->header('Location');
        if (! is_string($location) || $location === '') {
            return null;
        }

        if (str_starts_with($location, '//')) {
            $resolved = 'https:'.$location;
        } elseif (str_starts_with($location, '/')) {
            $resolved = 'https://vm.tiktok.com'.$location;
        } else {
            $resolved = $location;
        }

        if (filter_var($resolved, FILTER_VALIDATE_URL)
            && parse_url($resolved, PHP_URL_SCHEME) === 'https') {
            return $resolved;
        }

        return null;
    }

    private function canonicalUrl(string $url, ?string $videoId): string
    {
        $path = (string) parse_url($url, PHP_URL_PATH);
        if ($videoId !== null && preg_match('~(?:^|/)(@[^/]+)/video/\d+~', $path, $matches) === 1) {
            return 'https://www.tiktok.com/'.$matches[1].'/video/'.$videoId;
        }

        return $url;
    }

    private function markUnverified(CampaignEntry $entry): void
    {
        $entry->forceFill([
            'status' => 'trimisa',
            'note' => 'Nu am putut verifica postarea acum.',
        ])->save();
    }

    private static function hostFor(string $url): string
    {
        return strtolower((string) parse_url($url, PHP_URL_HOST));
    }
}
