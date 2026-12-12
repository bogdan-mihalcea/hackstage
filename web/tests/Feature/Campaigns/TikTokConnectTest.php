<?php

use App\Campaigns\TikTokAccount;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\URL;
use Tests\Support\CampaignFixtures;

function configureTikTok(): void
{
    config()->set('tiktok.client_key', 'sandbox-client-key');
    config()->set('tiktok.client_secret', 'sandbox-client-secret');
    config()->set('tiktok.redirect_uri', 'https://seed.test/tiktok/callback');
}

function tikTokTokenPayload(string $openId = 'open-id-123'): array
{
    return [
        'access_token' => 'raw-access-token-demo',
        'expires_in' => 7200,
        'refresh_token' => 'raw-refresh-token-demo',
        'refresh_expires_in' => 15552000,
        'open_id' => $openId,
        'scope' => 'user.info.basic,video.list',
    ];
}

function signedTikTokStartUrl(int $clipId): string
{
    return URL::temporarySignedRoute('tiktok.start', now()->addMinutes(10), ['fanClip' => $clipId]);
}

test('fan can request a signed TikTok connect URL for an owned clip before entry exists', function () {
    configureTikTok();
    $kit = CampaignFixtures::kit();
    $clip = CampaignFixtures::clip($kit, 'connect-owner-key');

    $response = $this->withHeader('X-Fan-Key', 'connect-owner-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/tiktok/connect')
        ->assertOk()
        ->assertJsonStructure(['url']);
    $url = $response->json('url');
    parse_str((string) parse_url($url, PHP_URL_QUERY), $query);

    expect($url)->toStartWith('http')
        ->and(parse_url($url, PHP_URL_PATH))->toBe('/tiktok/start')
        ->and($query)->toHaveKeys(['expires', 'signature'])
        ->and($query['expires'])->toBeGreaterThan(now()->timestamp)
        ->and($query['expires'])->toBeLessThanOrEqual(now()->addMinutes(10)->timestamp);

    $this->withHeader('X-Fan-Key', 'different-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/tiktok/connect')
        ->assertNotFound();
});

test('connect route returns a Romanian 503 when TikTok keys are missing', function () {
    config()->set('tiktok.client_key', null);
    config()->set('tiktok.client_secret', null);
    config()->set('tiktok.redirect_uri', null);
    $kit = CampaignFixtures::kit();
    $clip = CampaignFixtures::clip($kit, 'missing-config-key');

    $this->withHeader('X-Fan-Key', 'missing-config-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/tiktok/connect')
        ->assertStatus(503)
        ->assertJsonPath('message', 'Conectarea TikTok nu este configurată pe server.');
});

test('signed start redirects to TikTok with the configured client, scope and encrypted state', function () {
    configureTikTok();
    $kit = CampaignFixtures::kit();
    $clip = CampaignFixtures::clip($kit, 'start-owner-key');

    $response = $this->get(signedTikTokStartUrl($clip->id))->assertRedirect();
    $authorizeUrl = $response->headers->get('Location');
    parse_str((string) parse_url($authorizeUrl, PHP_URL_QUERY), $query);

    expect($authorizeUrl)->toStartWith('https://www.tiktok.com/v2/auth/authorize/')
        ->and($query)->toMatchArray([
            'client_key' => 'sandbox-client-key',
            'scope' => 'user.info.basic,video.list',
            'response_type' => 'code',
            'redirect_uri' => 'https://seed.test/tiktok/callback',
        ]);

    $state = json_decode(Crypt::decryptString($query['state']), true, flags: JSON_THROW_ON_ERROR);
    expect($state)->toMatchArray([
        'fan_clip_id' => $clip->id,
        'key_hash' => hash('sha256', 'start-owner-key'),
        'return' => 'aplicatie',
    ])->and($state['nonce'])->toHaveLength(48)
        ->and($state['expires_at'])->toBeGreaterThan(now()->timestamp);
});

test('callback exchanges code, stores encrypted tokens and binds TikTok account to fan key', function () {
    configureTikTok();
    Http::fake([
        'https://open.tiktokapis.com/v2/oauth/token/' => Http::response(tikTokTokenPayload(), 200),
        'https://open.tiktokapis.com/v2/user/info/*' => Http::response([
            'data' => ['user' => ['open_id' => 'open-id-123', 'display_name' => 'Cont demo']],
            'error' => ['code' => 'ok'],
        ], 200),
    ]);
    $kit = CampaignFixtures::kit();
    $clip = CampaignFixtures::clip($kit, 'callback-owner-key');
    $startUrl = $this->withHeader('X-Fan-Key', 'callback-owner-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/tiktok/connect')
        ->assertOk()
        ->json('url');
    $start = $this->get($startUrl)->assertRedirect();
    parse_str((string) parse_url($start->headers->get('Location'), PHP_URL_QUERY), $authorizeQuery);

    $response = $this->get('/tiktok/callback?'.http_build_query([
        'code' => 'authorization-code-demo',
        'state' => $authorizeQuery['state'],
    ]))->assertOk();

    $account = TikTokAccount::query()->where('key_hash', hash('sha256', 'callback-owner-key'))->firstOrFail();
    expect($response->getContent())->toContain('Contul TikTok e conectat.')
        ->toContain('Cont demo')
        ->toContain('seed://tiktok-conectat?clip='.$clip->id)
        ->and($account->access_token)->toBe('raw-access-token-demo')
        ->and($account->refresh_token)->toBe('raw-refresh-token-demo')
        ->and(DB::table('tiktok_accounts')->where('id', $account->id)->value('access_token'))
        ->not->toBe('raw-access-token-demo');
});

test('browser connect signs the return destination and takes the callback back to its kit', function () {
    configureTikTok();
    Http::fake([
        'https://open.tiktokapis.com/v2/oauth/token/' => Http::response(tikTokTokenPayload()),
        'https://open.tiktokapis.com/v2/user/info/*' => Http::response([
            'data' => ['user' => ['open_id' => 'open-id-123', 'display_name' => 'Cont browser']],
        ]),
    ]);
    $kit = CampaignFixtures::kit();
    $clip = CampaignFixtures::clip($kit, 'browser-return-key');

    $url = $this->withHeader('X-Fan-Key', 'browser-return-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/tiktok/connect', ['return' => 'browser'])
        ->assertOk()
        ->json('url');
    parse_str((string) parse_url($url, PHP_URL_QUERY), $startQuery);
    expect($startQuery['return'])->toBe('browser');

    $this->get(str_replace('return=browser', 'return=aplicatie', $url))->assertForbidden();
    $start = $this->get($url)->assertRedirect();
    parse_str((string) parse_url($start->headers->get('Location'), PHP_URL_QUERY), $authorizeQuery);
    $state = json_decode(Crypt::decryptString($authorizeQuery['state']), true, flags: JSON_THROW_ON_ERROR);
    expect($state['return'])->toBe('browser');

    $this->get('/tiktok/callback?'.http_build_query([
        'code' => 'authorization-code-demo',
        'state' => $authorizeQuery['state'],
        'return' => 'aplicatie',
        'token' => 'query-token',
        'tiktok' => 'esec',
    ]))->assertOk()
        ->assertSee('Cont browser')
        ->assertSee('Înapoi la clipul tău')
        ->assertSee('href="'.url('/k/'.$kit->token).'?tiktok=conectat"', false)
        ->assertDontSee('seed://');
});

test('browser callback returns the fan to the kit after a failed connection', function (bool $denied) {
    configureTikTok();
    Http::fake([
        'https://open.tiktokapis.com/v2/oauth/token/' => Http::response(['error' => 'invalid_grant'], 400),
    ]);
    $kit = CampaignFixtures::kit();
    $clip = CampaignFixtures::clip($kit, 'browser-failure-key');
    $url = URL::temporarySignedRoute('tiktok.start', now()->addMinutes(10), [
        'fanClip' => $clip->id,
        'return' => 'browser',
    ]);
    $start = $this->get($url)->assertRedirect();
    parse_str((string) parse_url($start->headers->get('Location'), PHP_URL_QUERY), $authorizeQuery);
    $query = $denied ? ['error' => 'access_denied'] : ['code' => 'authorization-code-demo'];

    $this->get('/tiktok/callback?'.http_build_query($query + ['state' => $authorizeQuery['state']]))
        ->assertOk()
        ->assertSee($denied ? 'Ai anulat conectarea contului TikTok.' : 'TikTok nu a putut confirma accesul (invalid_grant).')
        ->assertSee('Înapoi la clipul tău')
        ->assertSee('href="'.url('/k/'.$kit->token).'?tiktok=esec"', false)
        ->assertDontSee('seed://');

    expect(TikTokAccount::query()->count())->toBe(0);
    Http::assertSentCount($denied ? 0 : 1);
})->with([
    'access denied' => true,
    'code exchange failed' => false,
]);

test('connect rejects invalid return destinations', function (mixed $return) {
    configureTikTok();
    $kit = CampaignFixtures::kit();
    $clip = CampaignFixtures::clip($kit, 'invalid-return-key');

    $this->withHeader('X-Fan-Key', 'invalid-return-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/tiktok/connect', ['return' => $return])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Alege unde te întorci după conectare.');
})->with([
    'external URL' => ['https://example.test/'],
    'null' => [null],
    'array' => [['browser']],
]);

test('callback validates the return destination in decrypted state', function () {
    configureTikTok();
    Http::fake();
    $kit = CampaignFixtures::kit();
    $clip = CampaignFixtures::clip($kit, 'invalid-state-return-key');
    $state = Crypt::encryptString(json_encode([
        'fan_clip_id' => $clip->id,
        'key_hash' => hash('sha256', 'invalid-state-return-key'),
        'nonce' => str_repeat('a', 48),
        'expires_at' => now()->addMinutes(10)->timestamp,
        'return' => 'https://example.test/',
    ], JSON_THROW_ON_ERROR));

    $this->get('/tiktok/callback?'.http_build_query(['code' => 'code', 'state' => $state]))
        ->assertOk()
        ->assertSee('Linkul de conectare a expirat sau nu este valid.')
        ->assertSee('Înapoi în Seed')
        ->assertDontSee($kit->token);
    Http::assertNothingSent();
});

test('a new login on the same fan key replaces its previous TikTok account binding', function () {
    configureTikTok();
    TikTokAccount::query()->create([
        'key_hash' => hash('sha256', 'replace-account-key'),
        'open_id' => 'previous-open-id',
        'display_name' => 'Cont vechi',
        'access_token' => 'old-access-token',
        'refresh_token' => 'old-refresh-token',
    ]);
    Http::fake([
        'https://open.tiktokapis.com/v2/oauth/token/' => Http::response(tikTokTokenPayload('new-open-id'), 200),
        'https://open.tiktokapis.com/v2/user/info/*' => Http::response([
            'data' => ['user' => ['open_id' => 'new-open-id', 'display_name' => 'Cont nou']],
            'error' => ['code' => 'ok'],
        ], 200),
    ]);
    $kit = CampaignFixtures::kit();
    $clip = CampaignFixtures::clip($kit, 'replace-account-key');
    $start = $this->get(signedTikTokStartUrl($clip->id))->assertRedirect();
    parse_str((string) parse_url($start->headers->get('Location'), PHP_URL_QUERY), $authorizeQuery);

    $this->get('/tiktok/callback?'.http_build_query([
        'code' => 'authorization-code-demo',
        'state' => $authorizeQuery['state'],
    ]))->assertOk()->assertSee('Cont nou');

    expect(TikTokAccount::query()->count())->toBe(1)
        ->and(TikTokAccount::query()->where('key_hash', hash('sha256', 'replace-account-key'))->value('open_id'))
        ->toBe('new-open-id');
});

test('callback rejects tampered and expired state without storing an account', function () {
    configureTikTok();
    Http::fake();
    $kit = CampaignFixtures::kit();
    $clip = CampaignFixtures::clip($kit, 'expired-state-key');
    $payload = [
        'fan_clip_id' => $clip->id,
        'key_hash' => hash('sha256', 'expired-state-key'),
        'nonce' => str_repeat('a', 48),
        'expires_at' => now()->subSecond()->timestamp,
    ];
    $expired = Crypt::encryptString(json_encode($payload, JSON_THROW_ON_ERROR));

    $this->get('/tiktok/callback?'.http_build_query(['code' => 'code', 'state' => $expired]))
        ->assertOk()
        ->assertSee('Linkul de conectare a expirat sau nu este valid.')
        ->assertSee('Încearcă din nou din aplicație.');
    $this->get('/tiktok/callback?'.http_build_query(['code' => 'code', 'state' => 'tampered-state']))
        ->assertOk()
        ->assertSee('Încearcă din nou din aplicație.');

    expect(TikTokAccount::query()->count())->toBe(0);
    Http::assertNothingSent();
});

test('callback shows a friendly message when the user denies TikTok access', function () {
    $this->get('/tiktok/callback?'.http_build_query([
        'error' => 'access_denied',
        'error_description' => 'The user cancelled.',
    ]))->assertOk()
        ->assertSee('Ai anulat conectarea contului TikTok.')
        ->assertSee('Încearcă din nou din aplicație.')
        ->assertSee('Înapoi în Seed');

    expect(TikTokAccount::query()->count())->toBe(0);
});

test('fan clip status returns the account connected to the requesting key', function () {
    $kit = CampaignFixtures::kit();
    $clip = CampaignFixtures::clip($kit, 'status-owner-key');
    TikTokAccount::query()->create([
        'key_hash' => hash('sha256', 'status-owner-key'),
        'open_id' => 'status-open-id',
        'display_name' => 'Cont status',
        'access_token' => 'access-token-demo',
        'refresh_token' => 'refresh-token-demo',
    ]);

    $this->withHeader('X-Fan-Key', 'status-owner-key')
        ->getJson('/api/fan-clips/'.$clip->id)
        ->assertOk()
        ->assertJsonPath('tiktok.display_name', 'Cont status');
});
