<?php

use App\Campaigns\TikTokAccount;
use App\Campaigns\TikTokMetrics;
use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Support\Facades\Http;
use Tests\Support\CampaignFixtures;

const TIKTOK_DISCONNECT_REVOKE_URL = 'https://open.tiktokapis.com/v2/oauth/revoke/';

function disconnectTestAccount(string $fanKey): TikTokAccount
{
    return TikTokAccount::query()->create([
        'key_hash' => hash('sha256', $fanKey),
        'open_id' => 'disconnect-open-id',
        'display_name' => 'Cont demo',
        'access_token' => 'disconnect-access-token',
        'refresh_token' => 'disconnect-refresh-token',
        'expires_at' => now()->addHour(),
        'refresh_expires_at' => now()->addDays(30),
        'scopes' => ['user.info.basic', 'video.list'],
    ]);
}

beforeEach(function () {
    config()->set([
        'tiktok.client_key' => 'disconnect-client-key',
        'tiktok.client_secret' => 'disconnect-client-secret',
        'tiktok.redirect_uri' => 'https://seed.test/tiktok/callback',
    ]);
    Http::preventStrayRequests();
});

test('disconnect revokes and deletes a TikTok account with no entries', function () {
    Http::fake([TIKTOK_DISCONNECT_REVOKE_URL => Http::response()]);
    $clip = CampaignFixtures::clip(CampaignFixtures::kit(), 'disconnect-owner');
    $account = disconnectTestAccount('disconnect-owner');
    $clipUrl = '/api/fan-clips/'.$clip->id;

    $this->withHeader('X-Fan-Key', 'disconnect-owner')
        ->deleteJson($clipUrl.'/tiktok')->assertNoContent();
    $this->assertModelMissing($account);
    $this->getJson($clipUrl)->assertOk()->assertJsonPath('tiktok', null);
    $this->getJson($clipUrl.'/tiktok/videos')->assertConflict();
    $this->deleteJson($clipUrl.'/tiktok')->assertNoContent();

    Http::assertSent(fn (ClientRequest $request): bool => $request->url() === TIKTOK_DISCONNECT_REVOKE_URL
        && $request->method() === 'POST'
        && $request->hasHeader('Content-Type', 'application/x-www-form-urlencoded')
        && $request->data() === [
            'client_key' => 'disconnect-client-key',
            'client_secret' => 'disconnect-client-secret',
            'token' => $account->access_token,
        ]);
    Http::assertSentCount(1);
});

test('disconnect retains the TikTok account identity and saved metrics for campaign entries', function () {
    Http::fake([TIKTOK_DISCONNECT_REVOKE_URL => Http::response()]);
    $kit = CampaignFixtures::kit();
    $clip = CampaignFixtures::clip($kit, 'disconnect-owner');
    $account = disconnectTestAccount('disconnect-owner');
    $entry = CampaignFixtures::entry(CampaignFixtures::campaign($kit), $clip, [
        'tiktok_account_id' => $account->id,
        'views' => 930,
        'likes' => 88,
        'metrics_at' => now()->subHour()->startOfSecond(),
    ]);
    $clipUrl = '/api/fan-clips/'.$clip->id;

    $this->withHeader('X-Fan-Key', 'disconnect-owner')
        ->getJson($clipUrl)->assertOk()->assertJsonPath('entry.tiktok_connected', true);
    $this->deleteJson($clipUrl.'/tiktok')->assertNoContent();

    $detached = $account->fresh();
    expect($detached->open_id)->toBe($account->open_id)
        ->and($detached->display_name)->toBe($account->display_name)
        ->and($detached->key_hash)->not->toBe($account->key_hash)
        ->and($detached->access_token)->toBe('')
        ->and($detached->refresh_token)->toBeNull()
        ->and($detached->expires_at)->toBeNull()
        ->and($detached->refresh_expires_at)->toBeNull()
        ->and($detached->scopes)->toBeNull();
    $this->getJson($clipUrl)->assertOk()
        ->assertJsonPath('tiktok', null)
        ->assertJsonPath('entry.tiktok_connected', false)
        ->assertJsonPath('entry.metrics.views', 930);

    expect(app(TikTokMetrics::class)->refresh($entry))->toBeFalse();
    $measured = $entry->fresh();
    expect($measured->tiktok_account_id)->toBe($account->id)
        ->and($measured->views)->toBe(930)
        ->and($measured->likes)->toBe(88)
        ->and($measured->metrics_at->equalTo($entry->metrics_at))->toBeTrue()
        ->and($measured->metrics_checked_at)->not->toBeNull()
        ->and($measured->note)->toBeNull();
    Http::assertSentCount(1);
});

test('disconnect requires the clip owner key', function (array $headers) {
    Http::fake();
    $clip = CampaignFixtures::clip(CampaignFixtures::kit(), 'disconnect-owner');
    $account = disconnectTestAccount('disconnect-owner');

    $this->deleteJson('/api/fan-clips/'.$clip->id.'/tiktok', headers: $headers)
        ->assertNotFound()
        ->assertExactJson(['message' => 'Clipul nu există sau nu e al tău.']);

    expect($account->fresh()->getAttributes())->toEqual($account->getAttributes());
    Http::assertNothingSent();
})->with([
    'wrong key' => [['X-Fan-Key' => 'another-fan']],
    'missing key' => [[]],
]);

test('disconnect is a no-op when the fan has no TikTok account', function () {
    Http::fake();
    $clip = CampaignFixtures::clip(CampaignFixtures::kit(), 'disconnect-owner');

    $this->withHeader('X-Fan-Key', 'disconnect-owner')
        ->deleteJson('/api/fan-clips/'.$clip->id.'/tiktok')->assertNoContent();

    Http::assertNothingSent();
});

test('disconnect clears the local connection even when TikTok revocation fails', function (bool $connectionFails) {
    Http::fake([
        TIKTOK_DISCONNECT_REVOKE_URL => $connectionFails
            ? Http::failedConnection()
            : Http::response(['error' => 'server_error'], 500),
    ]);
    $clip = CampaignFixtures::clip(CampaignFixtures::kit(), 'disconnect-owner');
    $account = disconnectTestAccount('disconnect-owner');

    $this->withHeader('X-Fan-Key', 'disconnect-owner')
        ->deleteJson('/api/fan-clips/'.$clip->id.'/tiktok')->assertNoContent();

    $this->assertModelMissing($account);
})->with([
    'connection exception' => true,
    'server error' => false,
]);

test('reconnecting the same TikTok account resumes metrics for an existing entry', function () {
    $kit = CampaignFixtures::kit();
    $clip = CampaignFixtures::clip($kit, 'disconnect-owner');
    $account = disconnectTestAccount('disconnect-owner');
    $entry = CampaignFixtures::entry(CampaignFixtures::campaign($kit), $clip, [
        'tiktok_account_id' => $account->id,
        'views' => 930,
    ]);
    Http::fake([
        TIKTOK_DISCONNECT_REVOKE_URL => Http::response(),
        'https://open.tiktokapis.com/v2/oauth/token/' => Http::response([
            'open_id' => $account->open_id,
            'access_token' => 'reconnected-access-token',
            'refresh_token' => 'reconnected-refresh-token',
            'expires_in' => 7200,
        ]),
        'https://open.tiktokapis.com/v2/user/info/*' => Http::response([
            'data' => ['user' => ['open_id' => $account->open_id, 'display_name' => $account->display_name]],
        ]),
        'https://open.tiktokapis.com/v2/video/query/*' => Http::response([
            'data' => ['videos' => [['id' => $entry->video_id, 'view_count' => 950]]],
            'error' => ['code' => 'ok'],
        ]),
    ]);
    $clipUrl = '/api/fan-clips/'.$clip->id;

    $this->withHeader('X-Fan-Key', 'disconnect-owner')
        ->deleteJson($clipUrl.'/tiktok')->assertNoContent();
    $startUrl = $this->postJson($clipUrl.'/tiktok/connect')->assertOk()->json('url');
    $start = $this->get($startUrl)->assertRedirect();
    parse_str((string) parse_url($start->headers->get('Location'), PHP_URL_QUERY), $authorizeQuery);
    $this->get('/tiktok/callback?'.http_build_query([
        'code' => 'reconnect-code',
        'state' => $authorizeQuery['state'],
    ]))->assertOk()->assertSee('Contul TikTok e conectat.');

    expect(app(TikTokMetrics::class)->refresh($entry))->toBeTrue()
        ->and($entry->fresh()->tiktok_account_id)->toBe($account->id);
    $this->getJson($clipUrl)->assertOk()
        ->assertJsonPath('tiktok.display_name', $account->display_name)
        ->assertJsonPath('entry.tiktok_connected', true)
        ->assertJsonPath('entry.metrics.views', 950);
});

test('a token renewal already in flight cannot restore disconnected credentials', function () {
    $kit = CampaignFixtures::kit();
    $clip = CampaignFixtures::clip($kit, 'disconnect-owner');
    $account = disconnectTestAccount('disconnect-owner');
    $account->update(['expires_at' => now()->subMinute()]);
    $entry = CampaignFixtures::entry(CampaignFixtures::campaign($kit), $clip, [
        'tiktok_account_id' => $account->id,
        'views' => 930,
    ]);
    Http::fake([
        TIKTOK_DISCONNECT_REVOKE_URL => Http::response(),
        'https://open.tiktokapis.com/v2/oauth/token/' => function () use ($clip) {
            $this->withHeader('X-Fan-Key', 'disconnect-owner')
                ->deleteJson('/api/fan-clips/'.$clip->id.'/tiktok')->assertNoContent();

            return Http::response([
                'access_token' => 'renewed-access-token',
                'refresh_token' => 'renewed-refresh-token',
            ]);
        },
    ]);

    expect(app(TikTokMetrics::class)->refresh($entry))->toBeFalse();
    $detached = $account->fresh();
    $measured = $entry->fresh();
    expect($detached->access_token)->toBe('')
        ->and($detached->refresh_token)->toBeNull()
        ->and($measured->views)->toBe(930)
        ->and($measured->note)->toBeNull();
    Http::assertSentCount(2);
});
