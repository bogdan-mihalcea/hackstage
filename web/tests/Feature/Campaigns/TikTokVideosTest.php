<?php

use App\Campaigns\TikTokAccount;
use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Support\Facades\Http;
use Tests\Support\CampaignFixtures;

function videoTestAccount(string $fanKey): TikTokAccount
{
    return TikTokAccount::query()->create([
        'key_hash' => hash('sha256', $fanKey),
        'open_id' => 'video-open-'.substr(hash('sha256', $fanKey), 0, 20),
        'display_name' => 'Cont videoclipuri',
        'access_token' => 'videos-access-token',
        'refresh_token' => 'videos-refresh-token',
        'expires_at' => now()->addHour(),
        'refresh_expires_at' => now()->addDays(30),
        'scopes' => ['user.info.basic', 'video.list'],
    ]);
}

function videoTestItem(string $id, array $overrides = []): array
{
    return array_merge([
        'id' => $id,
        'title' => 'Postarea mea',
        'video_description' => 'Descriere #seedfest',
        'duration' => 8,
        'cover_image_url' => 'https://p16-sign.tiktokcdn.example/'.$id.'.jpg',
        'share_url' => 'https://www.tiktok.com/@demo/video/'.$id,
        'create_time' => now()->subMinutes(2)->timestamp,
        'view_count' => 56,
        'like_count' => 7,
    ], $overrides);
}

function videoTestResponse(array $videos, string $code = 'ok'): array
{
    return ['data' => ['videos' => $videos, 'cursor' => 0, 'has_more' => false], 'error' => ['code' => $code]];
}

function setClipReadyAt($clip): void
{
    $clip->forceFill(['updated_at' => now()->subMinutes(3)])->save();
}

test('videos endpoint lists the connected account own videos and suggests one clear match', function () {
    Http::fake(['https://open.tiktokapis.com/v2/video/list/*' => Http::response(videoTestResponse([
        videoTestItem('7312345678901234567'),
        videoTestItem('7312345678901234568', ['duration' => 3, 'video_description' => 'Alt clip']),
    ]), 200)]);
    $kit = CampaignFixtures::kit();
    CampaignFixtures::campaign($kit);
    $clip = CampaignFixtures::clip($kit, 'videos-key');
    setClipReadyAt($clip);
    videoTestAccount('videos-key');

    $response = $this->withHeader('X-Fan-Key', 'videos-key')
        ->getJson('/api/fan-clips/'.$clip->id.'/tiktok/videos')
        ->assertOk()
        ->assertJsonCount(2, 'videos')
        ->assertJsonPath('videos.0.id', '7312345678901234567')
        ->assertJsonPath('videos.0.title', 'Postarea mea')
        ->assertJsonPath('videos.0.views', 56)
        ->assertJsonPath('videos.0.likes', 7)
        ->assertJsonPath('videos.0.suggested', true)
        ->assertJsonPath('videos.1.suggested', false);

    expect($response->json('videos.0.created_at'))->toBeString()
        ->and($response->json('videos.0.cover_image_url'))->toContain('7312345678901234567.jpg');
    Http::assertSent(fn (ClientRequest $request): bool => str_contains($request->url(), '/video/list/')
        && str_contains($request->url(), 'fields=')
        && $request['max_count'] === 20);
});

test('videos endpoint suggests none when two equally suitable videos have no hashtag to break the tie', function () {
    Http::fake(['https://open.tiktokapis.com/v2/video/list/*' => Http::response(videoTestResponse([
        videoTestItem('7312345678901234567', ['video_description' => 'Prima postare']),
        videoTestItem('7312345678901234568', ['video_description' => 'A doua postare']),
    ]), 200)]);
    $kit = CampaignFixtures::kit();
    CampaignFixtures::campaign($kit, ['hashtag' => null]);
    $clip = CampaignFixtures::clip($kit, 'video-tie-key');
    setClipReadyAt($clip);
    videoTestAccount('video-tie-key');

    $response = $this->withHeader('X-Fan-Key', 'video-tie-key')
        ->getJson('/api/fan-clips/'.$clip->id.'/tiktok/videos')
        ->assertOk();

    expect(collect($response->json('videos'))->where('suggested', true))->toHaveCount(0);
});

test('campaign hashtag selects the only matching video among equal duration candidates', function () {
    Http::fake(['https://open.tiktokapis.com/v2/video/list/*' => Http::response(videoTestResponse([
        videoTestItem('7312345678901234567', ['video_description' => 'Fără eticheta cerută']),
        videoTestItem('7312345678901234568', ['video_description' => 'Postarea #SeEdFeSt']),
    ]), 200)]);
    $kit = CampaignFixtures::kit();
    CampaignFixtures::campaign($kit, ['hashtag' => '#seedfest']);
    $clip = CampaignFixtures::clip($kit, 'video-hashtag-key');
    setClipReadyAt($clip);
    videoTestAccount('video-hashtag-key');

    $response = $this->withHeader('X-Fan-Key', 'video-hashtag-key')
        ->getJson('/api/fan-clips/'.$clip->id.'/tiktok/videos')
        ->assertOk();

    expect($response->json('videos.0.suggested'))->toBeFalse()
        ->and($response->json('videos.1.suggested'))->toBeTrue();
});

test('videos endpoint requires a connected account and forwards TikTok error code', function () {
    $kit = CampaignFixtures::kit();
    $clip = CampaignFixtures::clip($kit, 'videos-no-account');
    $this->withHeader('X-Fan-Key', 'different-videos-key')
        ->getJson('/api/fan-clips/'.$clip->id.'/tiktok/videos')
        ->assertNotFound()
        ->assertExactJson(['message' => 'Clipul nu există sau nu e al tău.']);

    $this->withHeader('X-Fan-Key', 'videos-no-account')
        ->getJson('/api/fan-clips/'.$clip->id.'/tiktok/videos')
        ->assertStatus(409)
        ->assertExactJson(['message' => 'Conectează-ți contul TikTok ca să te înscrii.']);

    Http::fake(['https://open.tiktokapis.com/v2/video/list/*' => Http::response(videoTestResponse([], 'scope_not_authorized'), 403)]);
    videoTestAccount('videos-no-account');
    $this->withHeader('X-Fan-Key', 'videos-no-account')
        ->getJson('/api/fan-clips/'.$clip->id.'/tiktok/videos')
        ->assertStatus(502)
        ->assertJsonPath('message', 'TikTok nu a putut încărca postările (scope_not_authorized).');
});
