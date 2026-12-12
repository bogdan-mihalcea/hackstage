<?php

use App\Campaigns\CampaignEntry;
use App\Campaigns\CampaignEntryController;
use App\Campaigns\TikTokAccount;
use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Support\Facades\Http;
use Tests\Support\CampaignFixtures;

function campaignTikTokAccount(string $fanKey, array $overrides = []): TikTokAccount
{
    return TikTokAccount::query()->create(array_merge([
        'key_hash' => hash('sha256', $fanKey),
        'open_id' => 'open-'.substr(hash('sha256', $fanKey), 0, 20),
        'display_name' => 'creator-demo',
        'access_token' => 'access-token-demo',
        'refresh_token' => 'refresh-token-demo',
        'expires_at' => now()->addHour(),
        'refresh_expires_at' => now()->addDays(30),
        'scopes' => ['user.info.basic', 'video.list'],
    ], $overrides));
}

function campaignVideo(string $id = '7312345678901234567', array $overrides = []): array
{
    return array_merge([
        'id' => $id,
        'title' => 'Clipul meu #seedfest',
        'video_description' => 'Clipul meu #seedfest',
        'duration' => 8,
        'cover_image_url' => 'https://p16-sign.tiktokcdn.example/cover.jpg',
        'share_url' => 'https://www.tiktok.com/@demo/video/'.$id,
        'create_time' => now()->timestamp,
        'view_count' => 123,
        'like_count' => 24,
        'comment_count' => 5,
        'share_count' => 7,
    ], $overrides);
}

function campaignTikTokResponse(array $videos, string $code = 'ok'): array
{
    return ['data' => ['videos' => $videos], 'error' => ['code' => $code, 'message' => '']];
}

test('entry presenter exposes the fan contract without invented metrics', function () {
    $kit = CampaignFixtures::kit();
    $campaign = CampaignFixtures::campaign($kit);
    $clip = CampaignFixtures::clip($kit);
    $entry = CampaignFixtures::entry($campaign, $clip, ['status' => 'trimisa']);

    expect($entry->forApi())->toBe([
        'code' => $entry->code,
        'status' => 'trimisa',
        'post_url' => 'https://www.tiktok.com/@demo/video/7312345678901234567',
        'post' => [
            'author' => 'demo',
            'title' => 'Clip demo #seedfest',
            'thumbnail_url' => null,
        ],
        'metrics' => null,
        'tiktok_connected' => false,
    ]);
});

test('kit open includes an active campaign and marks an expired campaign closed for entry', function () {
    $kit = CampaignFixtures::kit();
    $campaign = CampaignFixtures::campaign($kit, ['ends_at' => now()->addHour()]);

    $active = $this->withHeader('X-Fan-Key', 'campaign-open-active')
        ->postJson('/api/k/'.$kit->token.'/open')
        ->assertOk()
        ->json('campaign');

    expect($active)->toMatchArray([
        'id' => $campaign->id,
        'partner_name' => 'Festival demo',
        'title' => 'Fă-ți clipul și câștigă',
        'reward' => '2 abonamente de 3 zile',
        'rules' => null,
        'hashtag' => '#seedfest',
        'entry_open' => true,
    ]);

    $campaign->update(['ends_at' => now()->subMinute()]);
    $expired = $this->withHeader('X-Fan-Key', 'campaign-open-expired')
        ->postJson('/api/k/'.$kit->token.'/open')
        ->assertOk()
        ->json('campaign');

    expect($expired['entry_open'])->toBeFalse();
});

test('entry by video id stores verified metrics and uses the display cover as thumbnail fallback', function () {
    Http::fake([
        'https://open.tiktokapis.com/v2/video/query/*' => Http::response(campaignTikTokResponse([campaignVideo()]), 200),
        'https://www.tiktok.com/oembed*' => Http::response(['author_name' => 'creator-demo', 'title' => 'Clipul meu #seedfest'], 200),
    ]);
    $kit = CampaignFixtures::kit();
    CampaignFixtures::campaign($kit);
    $clip = CampaignFixtures::clip($kit, 'valid-entry-key');
    $account = campaignTikTokAccount('valid-entry-key');

    $entry = $this->withHeader('X-Fan-Key', 'valid-entry-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/entry', ['video_id' => '7312345678901234567'])
        ->assertOk()
        ->assertJsonPath('status', 'verificata')
        ->assertJsonPath('post.author', 'creator-demo')
        ->assertJsonPath('post.title', 'Clipul meu #seedfest')
        ->assertJsonPath('post.thumbnail_url', 'https://p16-sign.tiktokcdn.example/cover.jpg')
        ->assertJsonPath('metrics.views', 123)
        ->assertJsonPath('metrics.likes', 24)
        ->json();

    $stored = CampaignEntry::query()->where('fan_clip_id', $clip->id)->firstOrFail();
    expect($entry['code'])->toMatch('/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{3}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{3}$/')
        ->and($stored->video_id)->toBe('7312345678901234567')
        ->and($stored->tiktok_account_id)->toBe($account->id)
        ->and($stored->metrics_at)->not->toBeNull()
        ->and($stored->metrics_checked_at)->not->toBeNull();
});

test('entry without a TikTok account is rejected before post validation', function () {
    $kit = CampaignFixtures::kit();
    CampaignFixtures::campaign($kit);
    $clip = CampaignFixtures::clip($kit, 'no-account-key');

    $this->withHeader('X-Fan-Key', 'no-account-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/entry', ['video_id' => '123'])
        ->assertStatus(409)
        ->assertExactJson(['message' => 'Conectează-ți contul TikTok ca să te înscrii.']);
});

test('a post not returned by the connected account is rejected without creating an entry', function () {
    Http::fake(['https://open.tiktokapis.com/v2/video/query/*' => Http::response(campaignTikTokResponse([]), 200)]);
    $kit = CampaignFixtures::kit();
    CampaignFixtures::campaign($kit);
    $clip = CampaignFixtures::clip($kit, 'foreign-post-key');
    campaignTikTokAccount('foreign-post-key');

    $this->withHeader('X-Fan-Key', 'foreign-post-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/entry', ['video_id' => '7312345678901234567'])
        ->assertUnprocessable()
        ->assertExactJson(['message' => 'Postarea asta nu e de pe contul TikTok conectat.']);

    expect(CampaignEntry::query()->count())->toBe(0);
});

test('a TikTok API failure leaves a pending entry with a retry note', function () {
    Http::fake([
        'https://open.tiktokapis.com/v2/video/query/*' => Http::response(campaignTikTokResponse([], 'server_error'), 503),
        'https://www.tiktok.com/oembed*' => Http::response([], 503),
    ]);
    $kit = CampaignFixtures::kit();
    CampaignFixtures::campaign($kit);
    $clip = CampaignFixtures::clip($kit, 'api-down-key');
    campaignTikTokAccount('api-down-key');

    $this->withHeader('X-Fan-Key', 'api-down-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/entry', ['video_id' => '7312345678901234567'])
        ->assertOk()
        ->assertJsonPath('status', 'trimisa');

    expect(CampaignEntry::query()->where('fan_clip_id', $clip->id)->value('note'))
        ->toBe('Nu am putut verifica postarea acum.');
});

test('a video can be entered once per campaign and a clip resubmission returns its existing entry', function () {
    Http::fake([
        'https://open.tiktokapis.com/v2/video/query/*' => Http::response(campaignTikTokResponse([campaignVideo()]), 200),
        'https://www.tiktok.com/oembed*' => Http::response(['author_name' => 'creator-demo', 'title' => '#seedfest'], 200),
    ]);
    $kit = CampaignFixtures::kit();
    CampaignFixtures::campaign($kit);
    $open = CampaignFixtures::open($kit, 'same-owner-key');
    $first = CampaignFixtures::clipForOpen($open);
    $second = CampaignFixtures::clipForOpen($open);
    campaignTikTokAccount('same-owner-key');

    $firstResult = $this->withHeader('X-Fan-Key', 'same-owner-key')
        ->postJson('/api/fan-clips/'.$first->id.'/entry', ['video_id' => '7312345678901234567'])
        ->assertOk()->json();
    $this->withHeader('X-Fan-Key', 'same-owner-key')
        ->postJson('/api/fan-clips/'.$second->id.'/entry', ['video_id' => '7312345678901234567'])
        ->assertStatus(409)
        ->assertExactJson(['message' => 'Postarea asta e deja înscrisă.']);
    $resubmitted = $this->withHeader('X-Fan-Key', 'same-owner-key')
        ->postJson('/api/fan-clips/'.$first->id.'/entry', ['video_id' => '9999999999999999999'])
        ->assertOk()->json();

    expect($resubmitted['code'])->toBe($firstResult['code'])
        ->and(CampaignEntry::query()->count())->toBe(1);
});

test('a short TikTok link is resolved before querying the connected account', function () {
    Http::fake(function (ClientRequest $request) {
        if (str_contains($request->url(), 'vm.tiktok.com')) {
            return Http::response('', 302, ['Location' => 'https://www.tiktok.com/@demo/video/7312345678901234567']);
        }
        if (str_contains($request->url(), '/video/query/')) {
            return Http::response(campaignTikTokResponse([campaignVideo()]), 200);
        }

        return Http::response(['author_name' => 'creator-demo', 'title' => '#seedfest'], 200);
    });
    $kit = CampaignFixtures::kit();
    CampaignFixtures::campaign($kit);
    $clip = CampaignFixtures::clip($kit, 'short-link-key');
    campaignTikTokAccount('short-link-key');

    $this->withHeader('X-Fan-Key', 'short-link-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/entry', ['post_url' => 'https://vm.tiktok.com/ZM123/'])
        ->assertOk()
        ->assertJsonPath('status', 'verificata');

    Http::assertSent(fn (ClientRequest $request): bool => $request->method() === 'GET'
        && str_contains($request->url(), 'vm.tiktok.com'));
    expect(CampaignEntry::query()->where('fan_clip_id', $clip->id)->value('video_id'))
        ->toBe('7312345678901234567');
});

test('platform and video ID helpers recognise supported links', function () {
    expect(CampaignEntryController::platformFor('https://vm.tiktok.com/ZM123/'))->toBe('tiktok')
        ->and(CampaignEntryController::platformFor('https://m.tiktok.com/@demo/video/7'))->toBe('tiktok')
        ->and(CampaignEntryController::platformFor('https://instagram.com/p/demo'))->toBe('instagram')
        ->and(CampaignEntryController::videoIdFromUrl('https://www.tiktok.com/@demo/video/7312345678901234567?lang=ro'))
        ->toBe('7312345678901234567');
});

test('entry rules still hide clips owned by another fan key and reject clips that are not ready', function () {
    $kit = CampaignFixtures::kit();
    CampaignFixtures::campaign($kit);
    campaignTikTokAccount('other-owner');
    $clip = CampaignFixtures::clip($kit, 'owner-key');

    $this->withHeader('X-Fan-Key', 'different-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/entry', ['video_id' => '123'])
        ->assertNotFound()
        ->assertExactJson(['message' => 'Clipul nu există.']);

    $notReady = CampaignFixtures::clip($kit, 'not-ready-key', 'randare');
    $this->withHeader('X-Fan-Key', 'not-ready-key')
        ->postJson('/api/fan-clips/'.$notReady->id.'/entry', ['video_id' => '123'])
        ->assertStatus(409)
        ->assertExactJson(['message' => 'Clipul nu e gata încă.']);
});

test('closed and expired campaigns reject new entries before account lookup', function (array $campaignOverrides) {
    $kit = CampaignFixtures::kit();
    CampaignFixtures::campaign($kit, $campaignOverrides);
    $clip = CampaignFixtures::clip($kit, 'closed-campaign-key');

    $this->withHeader('X-Fan-Key', 'closed-campaign-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/entry', ['video_id' => '123'])
        ->assertStatus(409)
        ->assertExactJson(['message' => 'Înscrierile pentru acest kit nu sunt deschise.']);
})->with([
    'closed' => [['status' => 'inchisa']],
    'expired' => [['ends_at' => now()->subMinute()]],
]);

test('non-HTTPS and non-TikTok fallback links are rejected as JSON', function () {
    $kit = CampaignFixtures::kit();
    CampaignFixtures::campaign($kit);
    $clip = CampaignFixtures::clip($kit, 'invalid-link-key');
    campaignTikTokAccount('invalid-link-key');

    $this->withHeader('X-Fan-Key', 'invalid-link-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/entry', ['post_url' => 'http://www.tiktok.com/@demo/video/123'])
        ->assertUnprocessable()
        ->assertJsonStructure(['message']);
});
