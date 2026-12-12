<?php

use App\Campaigns\Campaign;
use App\Campaigns\CampaignEntry;
use App\Campaigns\TikTokAccount;
use App\Tracking\PostSnapshot;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\Support\CampaignFixtures;

beforeEach(function () {
    Http::preventStrayRequests();
});

function trackPostsEntry(array $overrides = [], ?Campaign $campaign = null): CampaignEntry
{
    $campaign ??= CampaignFixtures::campaign(CampaignFixtures::kit());
    $fanKey = (string) Str::uuid();
    $account = TikTokAccount::query()->create([
        'key_hash' => hash('sha256', $fanKey),
        'open_id' => $fanKey,
        'display_name' => 'Cont demo',
        'access_token' => 'fake-tiktok-token',
        'expires_at' => now()->addHour(),
    ]);

    return CampaignFixtures::entry($campaign, CampaignFixtures::clip($campaign->kit, $fanKey), array_replace([
        'tiktok_account_id' => $account->id,
    ], $overrides));
}

function trackPostsResponse(string $videoId, int $views = 930): array
{
    return [
        'data' => ['videos' => [[
            'id' => $videoId,
            'view_count' => $views,
            'like_count' => 88,
            'comment_count' => 14,
            'share_count' => 12,
        ]]],
        'error' => ['code' => 'ok'],
    ];
}

test('tracking saves the returned counts and reports a summary', function () {
    $entry = trackPostsEntry();
    Http::fake(['https://open.tiktokapis.com/v2/video/query/*' => Http::response(trackPostsResponse($entry->video_id))]);
    Log::spy();

    $summary = 'Postări verificate 1 · Cu cifre noi 1 · Eșuate 0';
    $this->artisan('seed:track-posts')->expectsOutput($summary)->assertSuccessful();

    $snapshot = PostSnapshot::query()->sole();
    expect($snapshot->entry->is($entry))->toBeTrue()
        ->and($snapshot->only(['views', 'likes', 'comments', 'shares']))->toBe([
            'views' => 930,
            'likes' => 88,
            'comments' => 14,
            'shares' => 12,
        ])
        ->and($snapshot->measured_at->equalTo($entry->fresh()->metrics_at))->toBeTrue();
    Log::shouldHaveReceived('info')->once()->with($summary);
    Http::assertSentCount(1);
});

test('measurements from two runs are kept in chronological order', function () {
    $this->freezeSecond();
    $firstMeasurement = now();
    $entry = trackPostsEntry();
    Http::fakeSequence('https://open.tiktokapis.com/v2/video/query/*')
        ->push(trackPostsResponse($entry->video_id, 10))
        ->push(trackPostsResponse($entry->video_id, 25));

    $this->artisan('seed:track-posts')->assertSuccessful();
    $this->travel(5)->minutes();
    $this->artisan('seed:track-posts')->assertSuccessful();

    $snapshots = PostSnapshot::query()->orderBy('measured_at')->get();
    expect($snapshots->pluck('views')->all())->toBe([10, 25])
        ->and($snapshots[0]->measured_at->equalTo($firstMeasurement))->toBeTrue()
        ->and($snapshots[1]->measured_at->equalTo(now()))->toBeTrue();
});

test('a failed TikTok request exits successfully without adding a measurement', function () {
    $entry = trackPostsEntry();
    Http::fake(['https://open.tiktokapis.com/v2/video/query/*' => Http::response([], 503)]);

    $this->artisan('seed:track-posts')
        ->expectsOutput('Postări verificate 1 · Cu cifre noi 0 · Eșuate 1')
        ->assertSuccessful();

    $this->assertDatabaseCount('post_snapshots', 0);
    expect($entry->fresh()->metrics_at)->toBeNull()
        ->and($entry->fresh()->metrics_checked_at)->not->toBeNull();
    Http::assertSentCount(1);
});

test('creating a measured entry records its snapshot and preserves null counts', function () {
    $entry = trackPostsEntry(['metrics_at' => now()->subMinute(), 'views' => 42]);

    $snapshot = PostSnapshot::query()->sole();
    expect($snapshot->campaign_entry_id)->toBe($entry->id)
        ->and($snapshot->views)->toBe(42)
        ->and($snapshot->shares)->toBeNull()
        ->and($snapshot->measured_at->equalTo($entry->metrics_at))->toBeTrue();
});

test('saving an entry without a new measurement leaves the snapshot alone', function () {
    $entry = trackPostsEntry(['metrics_at' => now()->subMinute(), 'views' => 42]);

    $entry->update(['note' => 'Verificată', 'metrics_checked_at' => now()]);
    $entry->save();

    $snapshot = PostSnapshot::query()->sole();
    expect($snapshot->views)->toBe(42)
        ->and($snapshot->measured_at->equalTo($entry->metrics_at))->toBeTrue();
});

test('tracking keeps a legacy measurement once before refreshing it', function () {
    $entry = trackPostsEntry();
    $previousMeasurement = now()->subHour()->startOfSecond();
    CampaignEntry::query()->whereKey($entry->id)->update([
        'metrics_at' => $previousMeasurement,
        'views' => 42,
    ]);
    $this->assertDatabaseCount('post_snapshots', 0);
    Http::fakeSequence('https://open.tiktokapis.com/v2/video/query/*')
        ->push(trackPostsResponse($entry->video_id))
        ->push([], 503);

    $this->artisan('seed:track-posts')->assertSuccessful();
    $this->artisan('seed:track-posts')->assertSuccessful();

    $snapshots = PostSnapshot::query()->orderBy('measured_at')->get();
    expect($snapshots->pluck('views')->all())->toBe([42, 930])
        ->and($snapshots[0]->measured_at->equalTo($previousMeasurement))->toBeTrue();
});

test('tracking prioritizes unchecked and oldest eligible entries up to its limit', function () {
    $campaign = CampaignFixtures::campaign(CampaignFixtures::kit());
    $recent = trackPostsEntry(['metrics_checked_at' => now()->subMinute()], $campaign);
    $old = trackPostsEntry(['video_id' => '7312345678901234568', 'metrics_checked_at' => now()->subHour()], $campaign);
    $unchecked = trackPostsEntry(['video_id' => '7312345678901234569'], $campaign);
    trackPostsEntry(['video_id' => '7312345678901234570', 'tiktok_account_id' => null], $campaign);
    trackPostsEntry(['video_id' => null], $campaign);
    Http::fakeSequence('https://open.tiktokapis.com/v2/video/query/*')
        ->push(trackPostsResponse($unchecked->video_id))
        ->push(trackPostsResponse($old->video_id));

    $this->artisan('seed:track-posts', ['--limit' => 2])
        ->expectsOutput('Postări verificate 2 · Cu cifre noi 2 · Eșuate 0')
        ->assertSuccessful();

    expect(PostSnapshot::query()->orderBy('id')->pluck('campaign_entry_id')->all())->toBe([$unchecked->id, $old->id])
        ->and($recent->fresh()->metrics_at)->toBeNull();
    Http::assertSentCount(2);
});

test('snapshot storage failures are reported without failing the entry save', function () {
    Exceptions::fake();
    Schema::drop('post_snapshots');

    $entry = trackPostsEntry(['metrics_at' => now(), 'views' => 42]);

    $this->assertDatabaseHas('campaign_entries', ['id' => $entry->id, 'views' => 42]);
    Exceptions::assertReported(QueryException::class);
});

test('deleting a campaign entry deletes its snapshots', function () {
    $entry = trackPostsEntry(['metrics_at' => now(), 'views' => 42]);
    $this->assertDatabaseCount('post_snapshots', 1);

    $entry->delete();

    $this->assertDatabaseCount('post_snapshots', 0);
});

test('post tracking is scheduled every five minutes without overlap', function () {
    $event = collect(app(Schedule::class)->events())->sole(
        fn ($event) => str_ends_with($event->command ?? '', ' seed:track-posts'),
    );

    expect($event->expression)->toBe('*/5 * * * *')
        ->and($event->withoutOverlapping)->toBeTrue();
});
