<?php

namespace App\Campaigns;

use App\Kits\FanClip;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Throwable;

class CampaignEntryController
{
    public function store(Request $request, int $id, TikTokMetrics $metrics): JsonResponse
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

        $campaign = Campaign::query()
            ->where('kit_id', $clip->kit_id)
            ->where('status', 'activa')
            ->where(fn ($query) => $query->whereNull('ends_at')->orWhere('ends_at', '>=', now()))
            ->latest('id')
            ->first();
        if ($campaign === null) {
            return response()->json(['message' => 'Înscrierile pentru acest kit nu sunt deschise.'], 409);
        }

        $account = TikTokAccount::query()->where('key_hash', $clip->kitOpen->key_hash)->first();
        if ($account === null) {
            return response()->json(['message' => 'Conectează-ți contul TikTok ca să te înscrii.'], 409);
        }

        $existing = CampaignEntry::query()->where('fan_clip_id', $clip->id)->first();
        if ($existing !== null) {
            if ($existing->status === 'trimisa') {
                $existing->forceFill(['tiktok_account_id' => $account->id])->save();
                $metrics->refresh($existing);
            }

            return response()->json($existing->fresh()->forApi());
        }

        $postUrl = null;
        $videoId = $request->input('video_id');
        if (is_string($videoId) && $videoId !== '') {
            if (preg_match('/^\d{1,32}$/', $videoId) !== 1) {
                return response()->json(['message' => 'Alege o postare TikTok validă.'], 422);
            }
        } else {
            $inputUrl = $request->input('post_url');
            if (! is_string($inputUrl) || ! filter_var($inputUrl, FILTER_VALIDATE_URL)
                || parse_url($inputUrl, PHP_URL_SCHEME) !== 'https'
                || ! is_string(parse_url($inputUrl, PHP_URL_HOST))
                || self::platformFor($inputUrl) !== 'tiktok') {
                return response()->json(['message' => 'Linkul trebuie să fie o postare TikTok HTTPS validă.'], 422);
            }

            $postUrl = $inputUrl;
            if (self::hostFor($inputUrl) === 'vm.tiktok.com') {
                $postUrl = $this->resolveShortUrl($inputUrl);
                if ($postUrl === null) {
                    return response()->json(['message' => 'Nu am putut citi linkul scurt TikTok. Verifică linkul și încearcă din nou.'], 422);
                }
            }

            $videoId = self::videoIdFromUrl($postUrl);
            if ($videoId === null) {
                return response()->json(['message' => 'Linkul nu conține o postare TikTok validă.'], 422);
            }
        }

        $lookup = $metrics->queryVideos($account, [$videoId]);
        if ($lookup['error'] === null) {
            $video = collect($lookup['videos'])->first(fn (array $candidate): bool => (string) ($candidate['id'] ?? '') === $videoId);
            if (! is_array($video)) {
                return response()->json(['message' => 'Postarea asta nu e de pe contul TikTok conectat.'], 422);
            }
        } else {
            $video = null;
        }

        if (CampaignEntry::query()->where('campaign_id', $campaign->id)->where('video_id', $videoId)->exists()) {
            return response()->json(['message' => 'Postarea asta e deja înscrisă.'], 409);
        }

        $shareUrl = is_array($video) ? $this->httpsUrl($video['share_url'] ?? null) : null;
        // TikTok appends tracking parameters that carry our client key; keep the bare post link.
        $shareUrl = $shareUrl === null ? null : strtok($shareUrl, '?');
        $postUrl ??= $shareUrl ?? 'https://www.tiktok.com/@post/video/'.$videoId;
        $postUrl = $shareUrl ?? $postUrl;
        $metadata = $this->oEmbed($postUrl);
        $title = is_array($video)
            ? trim((string) ($video['video_description'] ?? $video['title'] ?? ''))
            : '';
        $hashtag = trim((string) $campaign->hashtag);
        $hashtagFound = $hashtag === '' || ! is_array($metadata)
            || ! is_string($metadata['title'] ?? null)
            || mb_stripos($metadata['title'], $hashtag) !== false;

        try {
            $entry = DB::transaction(fn (): CampaignEntry => CampaignEntry::query()->create([
                'campaign_id' => $campaign->id,
                'fan_clip_id' => $clip->id,
                'post_url' => $postUrl,
                'platform' => 'tiktok',
                'video_id' => $videoId,
                'code' => CampaignEntry::generateCode(),
                'status' => is_array($video) ? 'verificata' : 'trimisa',
                'post_author' => is_array($metadata) && is_string($metadata['author_name'] ?? null)
                    ? $metadata['author_name']
                    : $account->display_name,
                'post_title' => $title !== '' ? $title : null,
                'post_thumbnail_url' => (is_array($metadata) ? $this->httpsUrl($metadata['thumbnail_url'] ?? null) : null)
                    ?? (is_array($video) ? $this->httpsUrl($video['cover_image_url'] ?? null) : null),
                'tiktok_account_id' => $account->id,
                'views' => is_array($video) ? self::count($video['view_count'] ?? null) : null,
                'likes' => is_array($video) ? self::count($video['like_count'] ?? null) : null,
                'comments' => is_array($video) ? self::count($video['comment_count'] ?? null) : null,
                'shares' => is_array($video) ? self::count($video['share_count'] ?? null) : null,
                'metrics_at' => is_array($video) ? now() : null,
                'metrics_checked_at' => is_array($video) ? now() : null,
                'note' => ! is_array($video)
                    ? 'Nu am putut verifica postarea acum.'
                    : (! $hashtagFound ? 'Descrierea nu are hashtag-ul campaniei.' : null),
            ]));
        } catch (QueryException) {
            $existing = CampaignEntry::query()->where('fan_clip_id', $clip->id)->first();
            if ($existing !== null) {
                return response()->json($existing->forApi());
            }

            if (CampaignEntry::query()->where('campaign_id', $campaign->id)->where('video_id', $videoId)->exists()) {
                return response()->json(['message' => 'Postarea asta e deja înscrisă.'], 409);
            }

            return response()->json(['message' => 'Nu am putut înregistra înscrierea. Încearcă din nou.'], 500);
        }

        return response()->json($entry->forApi());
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

    private function resolveShortUrl(string $url): ?string
    {
        try {
            $response = Http::timeout(5)->withOptions(['allow_redirects' => false])->get($url);
        } catch (Throwable) {
            return null;
        }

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

        return filter_var($resolved, FILTER_VALIDATE_URL)
            && parse_url($resolved, PHP_URL_SCHEME) === 'https'
            && self::platformFor($resolved) === 'tiktok'
            ? $resolved
            : null;
    }

    /** @return array<string, mixed>|null */
    private function oEmbed(string $url): ?array
    {
        try {
            $response = Http::timeout(5)->get('https://www.tiktok.com/oembed', ['url' => $url]);
            $data = $response->json();

            return $response->successful() && is_array($data) ? $data : null;
        } catch (Throwable) {
            return null;
        }
    }

    private function httpsUrl(mixed $url): ?string
    {
        return is_string($url) && filter_var($url, FILTER_VALIDATE_URL)
            && parse_url($url, PHP_URL_SCHEME) === 'https' ? $url : null;
    }

    private static function hostFor(string $url): string
    {
        return strtolower((string) parse_url($url, PHP_URL_HOST));
    }

    private static function count(mixed $value): ?int
    {
        return is_int($value) || (is_string($value) && ctype_digit($value)) ? (int) $value : null;
    }
}
