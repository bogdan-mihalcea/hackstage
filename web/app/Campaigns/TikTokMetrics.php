<?php

namespace App\Campaigns;

use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Throwable;

class TikTokMetrics
{
    private const FIELDS = 'id,title,video_description,duration,cover_image_url,share_url,create_time,view_count,like_count,comment_count,share_count';

    /** @return array{videos: list<array<string, mixed>>, error: ?string} */
    public function listVideos(TikTokAccount $account): array
    {
        try {
            $token = $this->accessToken($account);
        } catch (Throwable) {
            return ['videos' => [], 'error' => 'network_error'];
        }
        if ($token === null) {
            return ['videos' => [], 'error' => $this->lastError];
        }

        try {
            $response = Http::withToken($token)->timeout(5)->post(
                'https://open.tiktokapis.com/v2/video/list/?fields='.self::FIELDS,
                ['max_count' => 20],
            );

            return $this->videosFromResponse($response);
        } catch (Throwable) {
            return ['videos' => [], 'error' => 'network_error'];
        }
    }

    /** @return array{videos: list<array<string, mixed>>, error: ?string} */
    public function queryVideos(TikTokAccount $account, array $videoIds): array
    {
        try {
            $token = $this->accessToken($account);
        } catch (Throwable) {
            return ['videos' => [], 'error' => 'network_error'];
        }
        if ($token === null) {
            return ['videos' => [], 'error' => $this->lastError];
        }

        try {
            $response = Http::withToken($token)->timeout(5)->post(
                'https://open.tiktokapis.com/v2/video/query/?fields='.self::FIELDS,
                ['filters' => ['video_ids' => array_slice($videoIds, 0, 20)]],
            );

            return $this->videosFromResponse($response);
        } catch (Throwable) {
            return ['videos' => [], 'error' => 'network_error'];
        }
    }

    public function refresh(CampaignEntry $entry): bool
    {
        try {
            $entry->forceFill(['metrics_checked_at' => now()])->save();
            $account = $entry->tiktokAccount()->first();
            if ($account === null
                || ($account->access_token === '' && ($account->refresh_token ?? '') === '')
                || ! is_string($entry->video_id) || $entry->video_id === '') {
                return false;
            }

            $result = $this->queryVideos($account, [$entry->video_id]);
            if ($result['error'] !== null) {
                if ($account->fresh()?->key_hash !== $account->key_hash) {
                    return false;
                }

                return $this->fail($entry, $result['error']);
            }

            foreach ($result['videos'] as $video) {
                if ((string) ($video['id'] ?? '') !== $entry->video_id) {
                    continue;
                }

                $entry->forceFill([
                    'views' => self::count($video['view_count'] ?? null),
                    'likes' => self::count($video['like_count'] ?? null),
                    'comments' => self::count($video['comment_count'] ?? null),
                    'shares' => self::count($video['share_count'] ?? null),
                    'metrics_at' => now(),
                    'note' => null,
                    'status' => $entry->status === 'trimisa' ? 'verificata' : $entry->status,
                ])->save();

                return true;
            }

            $entry->forceFill(['note' => 'Postarea nu apare în contul TikTok conectat.'])->save();

            return false;
        } catch (Throwable) {
            try {
                if ($entry->exists) {
                    $entry->forceFill(['note' => 'Eroare TikTok: network_error.'])->save();
                }
            } catch (Throwable) {
                // Keep refresh safe for organizer page and scheduled runs.
            }

            return false;
        }
    }

    private ?string $lastError = null;

    private function accessToken(TikTokAccount $account): ?string
    {
        $this->lastError = null;
        $expiresSoon = $account->expires_at !== null && $account->expires_at->lessThanOrEqualTo(now()->addMinutes(5));
        if ((! is_string($account->access_token) || $account->access_token === '' || $expiresSoon)
            && ! $this->refreshToken($account)) {
            return null;
        }

        if (is_string($account->access_token) && $account->access_token !== '') {
            return $account->access_token;
        }

        $this->lastError = 'token_missing';

        return null;
    }

    private function refreshToken(TikTokAccount $account): bool
    {
        if (! is_string($account->refresh_token) || $account->refresh_token === '') {
            $this->lastError = 'refresh_token_missing';

            return false;
        }

        if (! is_string(config('tiktok.client_key')) || config('tiktok.client_key') === ''
            || ! is_string(config('tiktok.client_secret')) || config('tiktok.client_secret') === '') {
            $this->lastError = 'configuration_missing';

            return false;
        }

        try {
            $response = Http::asForm()->timeout(5)->post('https://open.tiktokapis.com/v2/oauth/token/', [
                'client_key' => config('tiktok.client_key'),
                'client_secret' => config('tiktok.client_secret'),
                'grant_type' => 'refresh_token',
                'refresh_token' => $account->refresh_token,
            ]);
            $tokens = $response->json();
            if (! $response->successful() || ! is_array($tokens)
                || ! is_string($tokens['access_token'] ?? null)
                || ! is_string($tokens['refresh_token'] ?? null)) {
                $this->lastError = self::errorCode($tokens, 'refresh_failed');

                return false;
            }

            $updated = DB::transaction(function () use ($account, $tokens): bool {
                $current = TikTokAccount::query()->whereKey($account->id)->lockForUpdate()->first();
                // A disconnect or a new login may have replaced the credentials during renewal.
                if ($current === null || $current->key_hash !== $account->key_hash
                    || $current->getRawOriginal('refresh_token') !== $account->getRawOriginal('refresh_token')) {
                    return false;
                }

                return $account->forceFill([
                    'access_token' => $tokens['access_token'],
                    'refresh_token' => $tokens['refresh_token'],
                    'expires_at' => now()->addSeconds((int) ($tokens['expires_in'] ?? 0)),
                    'refresh_expires_at' => now()->addSeconds((int) ($tokens['refresh_expires_in'] ?? 0)),
                    'scopes' => isset($tokens['scope']) ? self::scopeList($tokens['scope']) : $account->scopes,
                ])->save();
            });

            $this->lastError = $updated ? null : 'refresh_failed';

            return $updated;
        } catch (Throwable) {
            $this->lastError = 'network_error';

            return false;
        }
    }

    /** @return array{videos: list<array<string, mixed>>, error: ?string} */
    private function videosFromResponse(Response $response): array
    {
        $data = $response->json();
        if (! $response->successful() || ! is_array($data) || ($data['error']['code'] ?? null) !== 'ok') {
            return ['videos' => [], 'error' => self::errorCode($data, 'api_error')];
        }

        $videos = $data['data']['videos'] ?? null;
        if (! is_array($videos)) {
            return ['videos' => [], 'error' => 'invalid_response'];
        }

        return [
            'videos' => array_values(array_filter($videos, 'is_array')),
            'error' => null,
        ];
    }

    private function fail(CampaignEntry $entry, string $code): bool
    {
        $entry->forceFill(['note' => 'Eroare TikTok: '.self::safeCode($code).'.'])->save();

        return false;
    }

    private static function count(mixed $value): ?int
    {
        return is_int($value) || (is_string($value) && ctype_digit($value)) ? (int) $value : null;
    }

    private static function errorCode(mixed $data, string $fallback): string
    {
        $code = is_array($data) ? ($data['error']['code'] ?? $data['error'] ?? null) : null;

        return self::safeCode($code, $fallback);
    }

    private static function safeCode(mixed $code, string $fallback = 'api_error'): string
    {
        $safe = is_string($code) ? preg_replace('/[^A-Za-z0-9_]/', '', $code) : '';

        return is_string($safe) && $safe !== '' ? mb_substr($safe, 0, 60) : $fallback;
    }

    /** @return list<string> */
    private static function scopeList(mixed $scopes): array
    {
        return is_string($scopes) && $scopes !== ''
            ? array_values(array_filter(array_map('trim', explode(',', $scopes))))
            : [];
    }
}
