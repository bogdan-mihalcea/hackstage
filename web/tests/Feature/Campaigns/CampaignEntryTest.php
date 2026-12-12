<?php

use App\Campaigns\CampaignEntry;
use App\Campaigns\CampaignEntryController;
use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Support\Facades\Http;
use Tests\Support\CampaignFixtures;

function campaignOEmbedResponse(string $title = 'Postare demo #seedfest'): array
{
    return [
        'author_name' => 'creator-demo',
        'title' => $title,
        'thumbnail_url' => 'https://p16-sign.tiktokcdn.example/thumb.jpg',
    ];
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

    expect($active)
        ->toMatchArray([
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

test('a valid TikTok oEmbed creates a verified entry with a readable code', function () {
    Http::fake(['https://www.tiktok.com/oembed*' => Http::response(campaignOEmbedResponse(), 200)]);
    $kit = CampaignFixtures::kit();
    CampaignFixtures::campaign($kit);
    $clip = CampaignFixtures::clip($kit, 'valid-entry-key');

    $entry = $this->withHeader('X-Fan-Key', 'valid-entry-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/entry', [
            'post_url' => 'https://www.tiktok.com/@demo/video/7312345678901234567',
        ])
        ->assertOk()
        ->assertJsonPath('entry.status', 'verificata')
        ->assertJsonPath('entry.post.author', 'creator-demo')
        ->assertJsonPath('entry.post.title', 'Postare demo #seedfest')
        ->assertJsonPath('entry.post.thumbnail_url', 'https://p16-sign.tiktokcdn.example/thumb.jpg')
        ->json('entry');

    expect($entry['code'])->toMatch('/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{3}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{3}$/')
        ->and(CampaignEntry::query()->where('fan_clip_id', $clip->id)->value('video_id'))->toBe('7312345678901234567');
});

test('an oEmbed title without the campaign hashtag stays pending with a note', function () {
    Http::fake(['https://www.tiktok.com/oembed*' => Http::response(campaignOEmbedResponse('Postare demo'), 200)]);
    $kit = CampaignFixtures::kit();
    CampaignFixtures::campaign($kit);
    $clip = CampaignFixtures::clip($kit, 'missing-hashtag-key');

    $this->withHeader('X-Fan-Key', 'missing-hashtag-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/entry', [
            'post_url' => 'https://www.tiktok.com/@demo/video/7312345678901234567',
        ])
        ->assertOk()
        ->assertJsonPath('entry.status', 'trimisa')
        ->assertJsonPath('entry.post.title', 'Postare demo');

    expect(CampaignEntry::query()->where('fan_clip_id', $clip->id)->value('note'))
        ->toBe('Descrierea nu are hashtag-ul campaniei.');
});

test('an oEmbed failure leaves the entry pending and returns success', function () {
    Http::fake(['https://www.tiktok.com/oembed*' => Http::response(['message' => 'unavailable'], 503)]);
    $kit = CampaignFixtures::kit();
    CampaignFixtures::campaign($kit);
    $clip = CampaignFixtures::clip($kit, 'oembed-failure-key');

    $this->withHeader('X-Fan-Key', 'oembed-failure-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/entry', [
            'post_url' => 'https://www.tiktok.com/@demo/video/7312345678901234567',
        ])
        ->assertOk()
        ->assertJsonPath('entry.status', 'trimisa');

    expect(CampaignEntry::query()->where('fan_clip_id', $clip->id)->value('note'))
        ->toBe('Nu am putut verifica postarea acum.');
});

test('a clip owned by another fan key is indistinguishable from a missing clip', function () {
    $kit = CampaignFixtures::kit();
    CampaignFixtures::campaign($kit);
    $clip = CampaignFixtures::clip($kit, 'owner-key');

    $this->withHeader('X-Fan-Key', 'different-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/entry', ['post_url' => 'https://www.tiktok.com/@demo/video/123'])
        ->assertNotFound()
        ->assertExactJson(['message' => 'Clipul nu există.']);
});

test('a fan clip must be ready before it can enter', function () {
    $kit = CampaignFixtures::kit();
    CampaignFixtures::campaign($kit);
    $clip = CampaignFixtures::clip($kit, 'not-ready-key', 'randare');

    $this->withHeader('X-Fan-Key', 'not-ready-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/entry', ['post_url' => 'https://www.tiktok.com/@demo/video/123'])
        ->assertStatus(409)
        ->assertExactJson(['message' => 'Clipul nu e gata încă.']);
});

test('closed and expired campaigns reject new entries', function (array $campaignOverrides) {
    $kit = CampaignFixtures::kit();
    CampaignFixtures::campaign($kit, $campaignOverrides);
    $clip = CampaignFixtures::clip($kit, 'closed-campaign-key');

    $this->withHeader('X-Fan-Key', 'closed-campaign-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/entry', ['post_url' => 'https://www.tiktok.com/@demo/video/123'])
        ->assertStatus(409)
        ->assertExactJson(['message' => 'Înscrierile pentru acest kit nu sunt deschise.']);
})->with([
    'closed' => [['status' => 'inchisa']],
    'expired' => [['ends_at' => now()->subMinute()]],
]);

test('resubmitting a pending entry rechecks it and preserves the contest code', function () {
    Http::fake(['https://www.tiktok.com/oembed*' => Http::response(campaignOEmbedResponse('Postare fără etichetă'), 200)]);
    $kit = CampaignFixtures::kit();
    CampaignFixtures::campaign($kit);
    $clip = CampaignFixtures::clip($kit, 'resend-entry-key');
    $payload = ['post_url' => 'https://www.tiktok.com/@demo/video/7312345678901234567'];

    $first = $this->withHeader('X-Fan-Key', 'resend-entry-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/entry', $payload)
        ->assertOk()
        ->json('entry');
    $second = $this->withHeader('X-Fan-Key', 'resend-entry-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/entry', $payload)
        ->assertOk()
        ->json('entry');

    expect($second['code'])->toBe($first['code'])
        ->and(CampaignEntry::query()->where('fan_clip_id', $clip->id)->count())->toBe(1);
    Http::assertSentCount(2);
});

test('platform and video ID helpers recognise supported links and one short-link redirect', function () {
    expect(CampaignEntryController::platformFor('https://vm.tiktok.com/ZM123/'))->toBe('tiktok')
        ->and(CampaignEntryController::platformFor('https://m.tiktok.com/@demo/video/7'))->toBe('tiktok')
        ->and(CampaignEntryController::platformFor('https://instagram.com/p/demo'))->toBe('instagram')
        ->and(CampaignEntryController::platformFor('https://example.com/post'))->toBe('alta')
        ->and(CampaignEntryController::videoIdFromUrl('https://www.tiktok.com/@demo/video/7312345678901234567?lang=ro'))->toBe('7312345678901234567');

    Http::fake(function (ClientRequest $request) {
        if (str_contains($request->url(), 'vm.tiktok.com')) {
            return Http::response('', 302, ['Location' => 'https://www.tiktok.com/@demo/video/7312345678901234567']);
        }

        return Http::response(campaignOEmbedResponse(), 200);
    });
    $kit = CampaignFixtures::kit();
    CampaignFixtures::campaign($kit);
    $clip = CampaignFixtures::clip($kit, 'short-link-key');

    $this->withHeader('X-Fan-Key', 'short-link-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/entry', ['post_url' => 'https://vm.tiktok.com/ZM123/'])
        ->assertOk()
        ->assertJsonPath('entry.status', 'verificata');

    Http::assertSentCount(2);
    Http::assertSent(fn (ClientRequest $request): bool => $request->method() === 'GET'
        && str_contains($request->url(), 'vm.tiktok.com'));
    expect(CampaignEntry::query()->where('fan_clip_id', $clip->id)->value('video_id'))->toBe('7312345678901234567');
});

test('non-HTTPS post links are rejected as JSON', function () {
    $kit = CampaignFixtures::kit();
    CampaignFixtures::campaign($kit);
    $clip = CampaignFixtures::clip($kit, 'http-link-key');

    $this->withHeader('X-Fan-Key', 'http-link-key')
        ->postJson('/api/fan-clips/'.$clip->id.'/entry', ['post_url' => 'http://www.tiktok.com/@demo/video/123'])
        ->assertUnprocessable()
        ->assertJsonStructure(['message']);
});
