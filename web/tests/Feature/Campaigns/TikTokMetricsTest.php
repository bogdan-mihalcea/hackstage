<?php

use App\Campaigns\Campaign;
use App\Campaigns\CampaignEntry;
use App\Campaigns\TikTokAccount;
use App\Campaigns\TikTokMetrics;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\CampaignFixtures;

function metricsTestAccount(string $fanKey, array $overrides = []): TikTokAccount
{
    return TikTokAccount::query()->create(array_merge([
        'key_hash' => hash('sha256', $fanKey),
        'open_id' => 'metrics-open-'.substr(hash('sha256', $fanKey), 0, 20),
        'display_name' => 'Cont pentru cifre',
        'access_token' => 'metrics-access-token',
        'refresh_token' => 'metrics-refresh-token',
        'expires_at' => now()->addHour(),
        'refresh_expires_at' => now()->addDays(30),
        'scopes' => ['user.info.basic', 'video.list'],
    ], $overrides));
}

function metricsTestVideo(string $id, array $overrides = []): array
{
    return array_merge([
        'id' => $id,
        'view_count' => 930,
        'like_count' => 88,
        'comment_count' => 14,
        'share_count' => 12,
    ], $overrides);
}

function metricsTestResponse(array $videos, string $code = 'ok'): array
{
    return ['data' => ['videos' => $videos], 'error' => ['code' => $code, 'message' => '']];
}

function metricsTestEntry(Campaign $campaign, string $fanKey, TikTokAccount $account, array $overrides = []): CampaignEntry
{
    $clip = CampaignFixtures::clip($campaign->kit, $fanKey);

    return CampaignFixtures::entry($campaign, $clip, array_merge([
        'video_id' => '7312345678901234567',
        'tiktok_account_id' => $account->id,
    ], $overrides));
}

test('expired access token is refreshed before querying metrics and rotated tokens are stored encrypted', function () {
    config()->set('tiktok.client_key', 'metrics-client-key');
    config()->set('tiktok.client_secret', 'metrics-client-secret');
    Http::fake([
        'https://open.tiktokapis.com/v2/oauth/token/' => Http::response([
            'access_token' => 'rotated-access-token',
            'expires_in' => 7200,
            'refresh_token' => 'rotated-refresh-token',
            'refresh_expires_in' => 15552000,
            'scope' => 'user.info.basic,video.list',
        ], 200),
        'https://open.tiktokapis.com/v2/video/query/*' => Http::response(metricsTestResponse([
            metricsTestVideo('7312345678901234567'),
        ]), 200),
    ]);
    $kit = CampaignFixtures::kit();
    $campaign = CampaignFixtures::campaign($kit);
    $account = metricsTestAccount('expired-token-key', ['expires_at' => now()->subMinute()]);
    $entry = metricsTestEntry($campaign, 'expired-token-key', $account);

    expect(app(TikTokMetrics::class)->refresh($entry))->toBeTrue()
        ->and($entry->fresh()->views)->toBe(930)
        ->and($entry->fresh()->likes)->toBe(88)
        ->and($entry->fresh()->metrics_at)->not->toBeNull()
        ->and($account->fresh()->access_token)->toBe('rotated-access-token')
        ->and(DB::table('tiktok_accounts')->where('id', $account->id)->value('access_token'))
        ->not->toBe('rotated-access-token');
    Http::assertSent(fn ($request): bool => str_contains($request->url(), '/oauth/token/'));
    Http::assertSent(fn ($request): bool => str_contains($request->url(), '/video/query/'));
});

test('metrics refresh keeps old counts and stores TikTok error code on API failure', function () {
    Http::fake(['https://open.tiktokapis.com/v2/video/query/*' => Http::response(metricsTestResponse([], 'scope_not_authorized'), 403)]);
    $kit = CampaignFixtures::kit();
    $campaign = CampaignFixtures::campaign($kit);
    $account = metricsTestAccount('failed-metrics-key');
    $entry = metricsTestEntry($campaign, 'failed-metrics-key', $account, [
        'views' => 10,
        'likes' => 2,
        'comments' => 1,
        'shares' => 0,
        'metrics_at' => now()->subHour(),
    ]);

    expect(app(TikTokMetrics::class)->refresh($entry))->toBeFalse()
        ->and($entry->fresh()->views)->toBe(10)
        ->and($entry->fresh()->likes)->toBe(2)
        ->and($entry->fresh()->metrics_at->diffInMinutes(now()))->toBeGreaterThanOrEqual(59)
        ->and($entry->fresh()->note)->toBe('Eroare TikTok: scope_not_authorized.');
});

test('organizer page refreshes stale measurements and shows the account name and read time', function () {
    Http::fake(['https://open.tiktokapis.com/v2/video/query/*' => Http::response(metricsTestResponse([
        metricsTestVideo('7312345678901234567', ['view_count' => 777]),
    ]), 200)]);
    $kit = CampaignFixtures::kit();
    $campaign = CampaignFixtures::campaign($kit);
    $account = metricsTestAccount('organizer-metrics-key');
    $entry = metricsTestEntry($campaign, 'organizer-metrics-key', $account, [
        'views' => 12,
        'metrics_at' => now()->subMinutes(5),
        'metrics_checked_at' => now()->subMinutes(5),
    ]);

    $this->get('/campaigns/'.$campaign->id)->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('campaigns/Show')
        ->where('entries.0.id', $entry->id)
        ->where('entries.0.views', 777)
        ->where('entries.0.tiktok_account_name', 'Cont pentru cifre')
        ->where('entries.0.metrics_at', fn ($value) => is_string($value)));

    expect($entry->fresh()->views)->toBe(777)
        ->and($entry->fresh()->metrics_at)->not->toBeNull();
});

test('refresh command updates entries in the requested campaign and prints a table', function () {
    Http::fake(['https://open.tiktokapis.com/v2/video/query/*' => Http::response(metricsTestResponse([
        metricsTestVideo('7312345678901234567', ['view_count' => 456]),
    ]), 200)]);
    $kit = CampaignFixtures::kit();
    $campaign = CampaignFixtures::campaign($kit);
    $account = metricsTestAccount('command-metrics-key');
    $entry = metricsTestEntry($campaign, 'command-metrics-key', $account);
    expect($entry->tiktokAccount?->id)->toBe($account->id);

    $this->artisan('campaigns:refresh-metrics', ['campaign' => (string) $campaign->id])
        ->expectsOutputToContain($entry->code)
        ->assertExitCode(0);

    expect($entry->fresh()->views)->toBe(456)
        ->and($entry->fresh()->metrics_at)->not->toBeNull();
});
