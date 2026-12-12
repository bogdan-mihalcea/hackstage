<?php

namespace App\Campaigns;

use App\Kits\FanClip;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Symfony\Component\Process\Process;
use Throwable;

class TikTokConnectController
{
    public function connect(Request $request, int $fanClip): JsonResponse
    {
        $clip = $this->ownedClip($request, $fanClip);
        if ($clip === null) {
            return response()->json(['message' => 'Clipul nu există sau nu e al tău.'], 404);
        }

        $return = $request->json('return', 'aplicatie');
        if (! in_array($return, ['aplicatie', 'browser'], true)) {
            return response()->json(['message' => 'Alege unde te întorci după conectare.'], 422);
        }

        if (! $this->configured()) {
            return response()->json(['message' => 'Conectarea TikTok nu este configurată pe server.'], 503);
        }

        $parameters = ['fanClip' => $clip->id];
        if ($request->json()->has('return')) {
            $parameters['return'] = $return;
        }

        return response()->json([
            'url' => URL::temporarySignedRoute('tiktok.start', now()->addMinutes(10), $parameters),
        ]);
    }

    public function disconnect(Request $request, int $fanClip): JsonResponse|Response
    {
        $clip = $this->ownedClip($request, $fanClip);
        if ($clip === null) {
            return response()->json(['message' => 'Clipul nu există sau nu e al tău.'], 404);
        }

        // Ask TikTok to revoke the token before the transaction, so a slow answer
        // does not hold the database while other requests write.
        $token = TikTokAccount::query()->where('key_hash', $clip->kitOpen->key_hash)->first()?->access_token;
        if (is_string($token) && $token !== '' && $this->configured()) {
            try {
                Http::asForm()->timeout(5)->post('https://open.tiktokapis.com/v2/oauth/revoke/', [
                    'client_key' => config('tiktok.client_key'),
                    'client_secret' => config('tiktok.client_secret'),
                    'token' => $token,
                ]);
            } catch (Throwable) {
                // Revocation is best effort. Always clear the local connection.
            }
        }

        DB::transaction(function () use ($clip): void {
            $account = TikTokAccount::query()->where('key_hash', $clip->kitOpen->key_hash)->lockForUpdate()->first();
            if ($account === null) {
                return;
            }

            if (! $account->entries()->exists()) {
                $account->delete();

                return;
            }

            $account->forceFill([
                'key_hash' => hash('sha256', 'deconectat:'.$account->id.':'.Str::random(40)),
                'access_token' => '',
                'refresh_token' => null,
                'expires_at' => null,
                'refresh_expires_at' => null,
                'scopes' => null,
            ])->save();
        });

        return response()->noContent();
    }

    public function videos(Request $request, int $fanClip, TikTokMetrics $metrics): JsonResponse
    {
        $clip = $this->ownedClip($request, $fanClip);
        if ($clip === null) {
            return response()->json(['message' => 'Clipul nu există sau nu e al tău.'], 404);
        }

        $account = TikTokAccount::query()->where('key_hash', $clip->kitOpen->key_hash)->first();
        if ($account === null) {
            return response()->json(['message' => 'Conectează-ți contul TikTok ca să te înscrii.'], 409);
        }

        $result = $metrics->listVideos($account);
        if ($result['error'] !== null) {
            return response()->json([
                'message' => 'TikTok nu a putut încărca postările ('.self::safeCode($result['error']).').',
            ], 502);
        }

        $hashtag = trim((string) Campaign::query()
            ->where('kit_id', $clip->kit_id)
            ->latest('id')
            ->value('hashtag'));
        $targetDuration = $this->renderedDuration($clip);
        $candidates = [];
        $videos = array_slice($result['videos'], 0, 20);

        foreach ($videos as $video) {
            $id = $video['id'] ?? null;
            if (! is_string($id) || $id === '') {
                continue;
            }

            $duration = is_numeric($video['duration'] ?? null) ? (float) $video['duration'] : null;
            $createdAt = is_numeric($video['create_time'] ?? null)
                ? now()->setTimestamp((int) $video['create_time'])
                : null;
            $text = (string) ($video['title'] ?? '').' '.(string) ($video['video_description'] ?? '');
            $hasHashtag = $hashtag === '' || mb_stripos($text, $hashtag) !== false;
            $eligible = $createdAt !== null
                && $createdAt->greaterThanOrEqualTo($clip->updated_at)
                && $duration !== null
                && abs($duration - $targetDuration) <= 1.0;

            if ($eligible && $hasHashtag) {
                $candidates[] = $id;
            }
        }

        $suggestedId = count($candidates) === 1 ? $candidates[0] : null;
        $payload = array_map(function (array $video) use ($suggestedId): array {
            $createdAt = is_numeric($video['create_time'] ?? null)
                ? now()->setTimestamp((int) $video['create_time'])->toIso8601String()
                : null;

            return [
                'id' => (string) ($video['id'] ?? ''),
                'title' => (string) ($video['title'] ?? $video['video_description'] ?? ''),
                'cover_image_url' => $this->safeHttpsUrl($video['cover_image_url'] ?? null),
                'share_url' => ($shareUrl = $this->safeHttpsUrl($video['share_url'] ?? null)) === null ? null : strtok($shareUrl, '?'),
                'created_at' => $createdAt,
                'duration' => is_numeric($video['duration'] ?? null) ? (float) $video['duration'] : null,
                'views' => self::count($video['view_count'] ?? null),
                'likes' => self::count($video['like_count'] ?? null),
                'suggested' => $suggestedId !== null && (string) ($video['id'] ?? '') === $suggestedId,
            ];
        }, $videos);

        return response()->json(['videos' => $payload]);
    }

    public function start(Request $request): RedirectResponse|Response
    {
        if (! $this->configured()) {
            return $this->failed('Conectarea TikTok nu este disponibilă acum.');
        }

        $return = $request->query('return', 'aplicatie');
        $clip = FanClip::query()->with('kitOpen')->find((int) $request->query('fanClip'));
        if ($clip === null || $clip->kitOpen === null || ! in_array($return, ['aplicatie', 'browser'], true)) {
            return $this->failed('Linkul de conectare nu mai este valid.');
        }

        $state = Crypt::encryptString(json_encode([
            'fan_clip_id' => (int) $clip->id,
            'key_hash' => $clip->kitOpen->key_hash,
            'nonce' => bin2hex(random_bytes(24)),
            'expires_at' => now()->addMinutes(10)->timestamp,
            'return' => $return,
        ], JSON_THROW_ON_ERROR));

        $authorizeUrl = 'https://www.tiktok.com/v2/auth/authorize/?'.http_build_query([
            'client_key' => config('tiktok.client_key'),
            'scope' => 'user.info.basic,video.list',
            'response_type' => 'code',
            'redirect_uri' => config('tiktok.redirect_uri'),
            'state' => $state,
        ], '', '&', PHP_QUERY_RFC3986);

        return redirect()->away($authorizeUrl);
    }

    public function callback(Request $request): Response
    {
        $error = $this->callbackError($request);
        $state = $request->query('state');
        $code = $request->query('code');
        $invalid = 'Linkul de conectare a expirat sau nu este valid.';
        $cannotExchange = ! is_string($code) || $code === '' || ! $this->configured();
        if (! is_string($state)) {
            return $this->failed($error ?? $invalid);
        }

        $kitToken = null;
        $failure = $error ?? ($cannotExchange ? $invalid : 'Nu am putut finaliza conectarea la TikTok.');
        try {
            $payload = json_decode(Crypt::decryptString($state), true, flags: JSON_THROW_ON_ERROR);
            if (! is_array($payload)) {
                return $this->failed($error ?? $invalid);
            }
            $payload += ['return' => 'aplicatie'];
            if (! is_numeric($payload['fan_clip_id'] ?? null)
                || ! is_string($payload['key_hash'] ?? null)
                || preg_match('/^[a-f0-9]{64}$/', $payload['key_hash']) !== 1
                || ! is_string($payload['nonce'] ?? null)
                || preg_match('/^[a-f0-9]{48}$/', $payload['nonce']) !== 1
                || ! is_numeric($payload['expires_at'] ?? null)
                || ! in_array($payload['return'], ['aplicatie', 'browser'], true)) {
                return $this->failed($error ?? $invalid);
            }

            $expired = (int) $payload['expires_at'] < now()->timestamp;
            if ($payload['return'] === 'aplicatie' && ($error !== null || $cannotExchange || $expired)) {
                return $this->failed($error ?? $invalid);
            }

            $clip = FanClip::query()->with('kitOpen')->find((int) $payload['fan_clip_id']);
            if ($clip === null || $clip->kitOpen === null
                || ! hash_equals($clip->kitOpen->key_hash, $payload['key_hash'])) {
                return $this->failed($error ?? ($cannotExchange || $expired ? $invalid : 'Nu am găsit clipul legat de acest cont.'));
            }
            if ($payload['return'] === 'browser') {
                $kitToken = $clip->kit?->token;
            }

            if ($error !== null || $cannotExchange || $expired) {
                return $this->failed($error ?? $invalid, $kitToken);
            }

            $tokenResponse = Http::asForm()->timeout(5)->post('https://open.tiktokapis.com/v2/oauth/token/', [
                'client_key' => config('tiktok.client_key'),
                'client_secret' => config('tiktok.client_secret'),
                'code' => $code,
                'grant_type' => 'authorization_code',
                'redirect_uri' => config('tiktok.redirect_uri'),
            ]);
            $tokens = $tokenResponse->json();
            if (! $tokenResponse->successful() || ! is_array($tokens)
                || ! is_string($tokens['access_token'] ?? null)
                || ! is_string($tokens['refresh_token'] ?? null)
                || ! is_string($tokens['open_id'] ?? null)) {
                $code = self::safeCode(is_array($tokens) ? ($tokens['error'] ?? null) : null);

                return $this->failed('TikTok nu a putut confirma accesul ('.$code.').', $kitToken);
            }

            $userResponse = Http::withToken($tokens['access_token'])->timeout(5)
                ->get('https://open.tiktokapis.com/v2/user/info/', ['fields' => 'open_id,display_name']);
            $userData = $userResponse->json();
            $user = is_array($userData) ? ($userData['data']['user'] ?? null) : null;
            if (! $userResponse->successful() || ! is_array($user)
                || ! is_string($user['open_id'] ?? null) || ! is_string($user['display_name'] ?? null)
                || $user['open_id'] !== $tokens['open_id']) {
                $apiCode = is_array($userData) ? ($userData['error']['code'] ?? null) : null;

                return $this->failed('Nu am putut citi numele contului TikTok ('.self::safeCode($apiCode).').', $kitToken);
            }

            $account = DB::transaction(function () use ($payload, $tokens, $user): TikTokAccount {
                $forKey = TikTokAccount::query()->where('key_hash', $payload['key_hash'])->lockForUpdate()->first();
                $forOpenId = TikTokAccount::query()->where('open_id', $tokens['open_id'])->lockForUpdate()->first();

                if ($forKey !== null && $forOpenId !== null && $forKey->id !== $forOpenId->id) {
                    $forKey->delete();
                }

                $account = $forOpenId ?? $forKey ?? new TikTokAccount;
                $account->forceFill([
                    'key_hash' => $payload['key_hash'],
                    'open_id' => $tokens['open_id'],
                    'display_name' => $user['display_name'],
                    'access_token' => $tokens['access_token'],
                    'refresh_token' => $tokens['refresh_token'],
                    'expires_at' => now()->addSeconds((int) ($tokens['expires_in'] ?? 0)),
                    'refresh_expires_at' => now()->addSeconds((int) ($tokens['refresh_expires_in'] ?? 0)),
                    'scopes' => self::scopeList($tokens['scope'] ?? ''),
                ])->save();

                return $account;
            });

            return $this->page('Contul TikTok e conectat.', (int) $clip->id, $account->display_name, $kitToken);
        } catch (Throwable) {
            return $this->failed($failure, $kitToken);
        }
    }

    private function callbackError(Request $request): ?string
    {
        $error = $request->query('error');
        if (! is_string($error) || $error === '') {
            return null;
        }

        $description = $request->query('error_description');
        $description = is_string($description) ? strtolower($description) : '';
        $denied = $error === 'access_denied'
            || str_contains($description, 'denied')
            || str_contains($description, 'cancel');

        return $denied
            ? 'Ai anulat conectarea contului TikTok.'
            : 'TikTok nu a aprobat conectarea ('.self::safeCode($error).').';
    }

    private function ownedClip(Request $request, int $id): ?FanClip
    {
        $fanKey = $request->header('X-Fan-Key');
        if (! is_string($fanKey) || trim($fanKey) === '') {
            return null;
        }

        return FanClip::query()
            ->with('kitOpen')
            ->whereKey($id)
            ->whereHas('kitOpen', fn ($query) => $query->where('key_hash', hash('sha256', $fanKey)))
            ->first();
    }

    private function configured(): bool
    {
        return is_string(config('tiktok.client_key')) && config('tiktok.client_key') !== ''
            && is_string(config('tiktok.client_secret')) && config('tiktok.client_secret') !== ''
            && is_string(config('tiktok.redirect_uri')) && config('tiktok.redirect_uri') !== '';
    }

    private function failed(string $message, ?string $kitToken = null): Response
    {
        return $this->page($kitToken === null ? $message.' Încearcă din nou din aplicație.' : $message, null, kitToken: $kitToken);
    }

    private function page(string $message, ?int $clipId, ?string $displayName = null, ?string $kitToken = null): Response
    {
        $heading = $message === 'Contul TikTok e conectat.' ? $message : 'Conectarea nu a fost finalizată.';
        $content = $displayName === null ? '<p class="muted">'.e($message).'</p>' : '<p class="muted">'.e($displayName).'</p>';
        $backUrl = $clipId === null ? 'seed://tiktok-conectat' : 'seed://tiktok-conectat?clip='.$clipId;
        $backLabel = 'Înapoi în Seed';
        if ($kitToken !== null) {
            $backUrl = route('kits.show', ['token' => $kitToken, 'tiktok' => $clipId === null ? 'esec' : 'conectat']);
            $backLabel = 'Înapoi la clipul tău';
        }
        $html = '<!doctype html><html lang="ro"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'.e($heading).'</title><style>body{margin:0;min-height:100vh;background:#101014;color:#f8f7f4;font:16px/1.5 system-ui,-apple-system,sans-serif;display:grid;place-items:center;padding:24px;box-sizing:border-box}.card{width:min(100%,390px);box-sizing:border-box;background:#1a1a20;border:1px solid #34343d;border-radius:28px;padding:28px}.brand{color:#c6ff6b;font-size:12px;font-weight:800;letter-spacing:.18em}h1{font-size:28px;line-height:1.15;margin:18px 0 10px}.muted{color:#b5b3c0}a{display:block;text-align:center;background:#c6ff6b;color:#171719;text-decoration:none;font-weight:800;border-radius:999px;padding:14px;margin-top:24px}</style></head><body><main class="card"><p class="brand">SEED · TIKTOK</p><h1>'.e($heading).'</h1>'.$content.'<a href="'.e($backUrl).'">'.$backLabel.'</a></main></body></html>';

        return response($html)->header('Content-Type', 'text/html; charset=UTF-8');
    }

    /** @return list<string> */
    private static function scopeList(mixed $scopes): array
    {
        return is_string($scopes) && $scopes !== ''
            ? array_values(array_filter(array_map('trim', explode(',', $scopes))))
            : [];
    }

    private static function safeCode(mixed $code): string
    {
        $safe = is_string($code) ? preg_replace('/[^A-Za-z0-9_]/', '', $code) : '';

        return is_string($safe) && $safe !== '' ? mb_substr($safe, 0, 60) : 'eroare';
    }

    private static function count(mixed $value): ?int
    {
        return is_int($value) || (is_string($value) && ctype_digit($value)) ? (int) $value : null;
    }

    private function renderedDuration(FanClip $clip): float
    {
        if (is_string($clip->output_path) && is_file(storage_path('app/'.$clip->output_path))) {
            $ffprobe = getenv('FFPROBE_BINARY') ?: '/opt/homebrew/bin/ffprobe';
            try {
                $process = new Process([
                    $ffprobe, '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1',
                    storage_path('app/'.$clip->output_path),
                ]);
                $process->setTimeout(5);
                $process->run();
                $duration = trim($process->getOutput());
                if ($process->isSuccessful() && is_numeric($duration) && (float) $duration > 0) {
                    return (float) $duration;
                }
            } catch (Throwable) {
                // Fall back to the kit's maximum allowed duration below.
            }
        }

        $kit = $clip->kit;

        return min(8.0, (float) ($kit?->duration ?? 8.0));
    }

    private function safeHttpsUrl(mixed $url): ?string
    {
        return is_string($url) && filter_var($url, FILTER_VALIDATE_URL)
            && parse_url($url, PHP_URL_SCHEME) === 'https' ? $url : null;
    }
}
