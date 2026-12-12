<?php

use Illuminate\Support\Arr;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\CampaignFixtures;

it('returns 404 for an unknown live kit', function () {
    $this->get('/kits/nope/live')->assertNotFound();
    $this->getJson('/kits/nope/live?json=1')->assertNotFound();
});

it('counts kit activity and keeps QR scans, browser opens, and share taps separate', function () {
    $kit = CampaignFixtures::kit();
    $kit->update(['share_count' => 6]);
    $appOpen = CampaignFixtures::open($kit, 'app-qr');
    CampaignFixtures::open($kit, 'web-qr')->update(['source' => 'browser']);
    CampaignFixtures::open($kit, 'web-link', 'link')->update(['source' => 'browser']);
    CampaignFixtures::open($kit, 'web-link-two', 'link')->update(['source' => 'browser']);

    CampaignFixtures::clipForOpen($appOpen, 'gata', 3);
    CampaignFixtures::clipForOpen($appOpen);
    CampaignFixtures::clipForOpen($appOpen, 'in_coada');
    CampaignFixtures::clipForOpen($appOpen, 'eroare');
    CampaignFixtures::clip(CampaignFixtures::kit('otherKit001'));

    $this->get('/kits/'.$kit->token.'/live')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('kit/Live')
        ->where('kit', $kit->only(['title', 'artist', 'ai_label']))
        ->where('campaign', null)
        ->where('path', [
            'opens' => 4,
            'uploads' => 4,
            'ready' => 2,
            'saved' => 1,
            'qr_opens' => 2,
            'browser_opens' => 3,
            'shares' => 6,
        ])
        ->has('wall', 0)
        ->has('top', 0));
});

it('lists at most twelve ready consenting clips from this kit, newest first', function () {
    $this->freezeSecond();
    $kit = CampaignFixtures::kit();
    $open = CampaignFixtures::open($kit, 'wall-fan');
    $newest = CampaignFixtures::clipForOpen($open);
    $newest->forceFill(['display_consent_at' => now(), 'created_at' => now()->addSecond()])->save();

    $otherIds = [];
    foreach (range(1, 12) as $index) {
        $clip = CampaignFixtures::clipForOpen($open);
        $clip->update(['display_consent_at' => now()]);
        $otherIds[] = $clip->id;
    }

    CampaignFixtures::clipForOpen($open);
    CampaignFixtures::clipForOpen($open, 'in_coada')->update(['display_consent_at' => now()]);
    CampaignFixtures::clip(CampaignFixtures::kit('otherKit001'))->update(['display_consent_at' => now()]);

    $wall = $this->getJson('/kits/'.$kit->token.'/live?json=1')->assertOk()->json('wall');

    expect(array_column($wall, 'id'))->toBe([$newest->id, ...array_slice(array_reverse($otherIds), 0, 11)]);
    foreach (['video_url', 'poster_url'] as $field) {
        parse_str(parse_url($wall[0][$field], PHP_URL_QUERY), $query);
        expect((int) $query['expires'])->toBe(now()->addMinutes(30)->timestamp)
            ->and($query['signature'])->toHaveLength(64);
    }
});

it('serves only signed finished media and checks consent again on every request', function () {
    $kit = CampaignFixtures::kit();
    $clip = CampaignFixtures::clip($kit, 'projector-fan');
    $directory = 'fan-clips/wall-test-'.Str::uuid();
    File::ensureDirectoryExists(storage_path('app/'.$directory));

    try {
        $clip->update([
            'display_consent_at' => now(),
            'upload_path' => $directory.'/upload.mp4',
            'output_path' => $directory.'/ready.mp4',
            'poster_path' => $directory.'/ready.jpg',
        ]);
        File::put(storage_path('app/'.$clip->upload_path), 'original upload');
        File::put(storage_path('app/'.$clip->output_path), 'finished video');
        File::put(storage_path('app/'.$clip->poster_path), 'poster');

        $liveUrl = '/kits/'.$kit->token.'/live?json=1';
        $tile = $this->getJson($liveUrl)->assertOk()->json('wall.0');
        expect($tile['ready_at'])->not->toBeNull();

        $video = $this->get($tile['video_url'])
            ->assertOk()
            ->assertHeader('Content-Type', 'video/mp4')
            ->assertHeader('Cache-Control', 'no-store, private');
        expect($video->baseResponse->getFile()->getPathname())->toBe(storage_path('app/'.$clip->output_path));

        $this->get($tile['video_url'], ['Range' => 'bytes=0-3'])
            ->assertStatus(206)
            ->assertHeader('Content-Range', 'bytes 0-3/14');
        $this->get($tile['poster_url'])->assertOk()
            ->assertHeader('Content-Type', 'image/jpeg')
            ->assertHeader('Cache-Control', 'no-store, private');
        $this->get('/wall/clips/'.$clip->id.'/video')->assertForbidden();
        $this->get('/wall/clips/'.$clip->id.'/poster')->assertForbidden();

        $this->putJson('/api/fan-clips/'.$clip->id.'/consent', ['consent' => false], ['X-Fan-Key' => 'projector-fan'])
            ->assertOk();
        $this->getJson($liveUrl)->assertOk()->assertJsonCount(0, 'wall');
        $this->get($tile['video_url'])->assertNotFound();
        $this->get($tile['poster_url'])->assertNotFound();

        $clip->update(['display_consent_at' => now(), 'status' => 'randare']);
        $this->get($tile['video_url'])->assertNotFound();
        $this->get($tile['poster_url'])->assertNotFound();

        $clip->update(['status' => 'gata', 'output_path' => $clip->upload_path]);
        $this->get($tile['video_url'])->assertNotFound();
    } finally {
        File::deleteDirectory(storage_path('app/'.$directory));
    }
});

it('ranks up to five eligible campaign entries by views with unmeasured entries last', function () {
    $kit = CampaignFixtures::kit();
    $campaign = CampaignFixtures::campaign($kit);
    $open = CampaignFixtures::open($kit, 'campaign-fan');
    $entries = [];
    foreach ([50, null, 1240, 0, 1, 5000, null] as $index => $views) {
        $entries[] = CampaignFixtures::entry($campaign, CampaignFixtures::clipForOpen($open), [
            'video_id' => (string) (1000 + $index),
            'views' => $views,
            'likes' => $views === null ? null : 0,
            'metrics_at' => $views === null ? null : now(),
            'status' => $index === 5 ? 'respinsa' : 'verificata',
        ]);
    }

    $response = $this->getJson('/kits/'.$kit->token.'/live?json=1')->assertOk();
    $response->assertJsonPath('campaign', $campaign->only(['partner_name', 'title', 'reward', 'hashtag']))
        ->assertJsonPath('top.0', [
            'code' => $entries[2]->code,
            'post_author' => 'demo',
            'views' => 1240,
            'likes' => 0,
            'measured_at' => $entries[2]->metrics_at->toIso8601String(),
            'status' => 'verificata',
        ])
        ->assertJsonPath('top.4.measured_at', null);

    expect(array_column($response->json('top'), 'views'))->toBe([1240, 50, 1, 0, null])
        ->and(array_column($response->json('top'), 'code'))->toBe(array_map(
            fn (int $index): string => $entries[$index]->code,
            [2, 0, 4, 3, 1],
        ));
});

it('serves the same live props as plain JSON for each poll', function () {
    $this->freezeSecond();
    $kit = CampaignFixtures::kit();
    $campaign = CampaignFixtures::campaign($kit);
    $clip = CampaignFixtures::clip($kit);
    $clip->update(['display_consent_at' => now()]);
    CampaignFixtures::entry($campaign, $clip);

    $url = '/kits/'.$kit->token.'/live';
    $page = $this->get($url)->assertOk()->assertInertia(fn (Assert $page) => $page->component('kit/Live'));

    $this->get($url.'?json=1')->assertOk()
        ->assertHeader('Content-Type', 'application/json')
        ->assertHeader('Cache-Control', 'no-store, private')
        ->assertExactJson(Arr::only($page->inertiaProps(), ['kit', 'campaign', 'path', 'wall', 'top', 'updated_at']));
});
