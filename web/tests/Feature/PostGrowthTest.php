<?php

use App\Campaigns\Campaign;
use App\Campaigns\CampaignEntry;
use App\Models\Song;
use App\Tracking\PostGrowth;
use App\Tracking\PostSnapshot;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\CampaignFixtures;

function growthEntry(Campaign $campaign, array $attributes = []): CampaignEntry
{
    return CampaignFixtures::entry($campaign, CampaignFixtures::clip($campaign->kit, (string) Str::uuid()), [
        'video_id' => null,
        ...$attributes,
    ]);
}

function growthSnapshot(CampaignEntry $entry, string $at, ?int $views, array $metrics = []): void
{
    PostSnapshot::query()->create([
        'campaign_entry_id' => $entry->id, 'measured_at' => $at, 'views' => $views,
        ...$metrics,
    ]);
}

function growthCampaign(Song $song, string $format, string $approvedAt): Campaign
{
    $fragment = $song->fragments()->first() ?? $song->fragments()->create([
        'batch_id' => $song->batches()->create(['number' => 1, 'ai_mode' => 'simulat'])->id,
        'position' => 1, 'author' => 'ai', 'kind' => 'refren', 'start' => 4, 'end' => 12,
        'line_ids' => [], 'reason' => 'Test', 'fan_prompt' => 'Test',
    ]);
    $variant = $song->variants()->create(['fragment_id' => $fragment->id, 'format' => $format]);
    $version = $variant->versions()->create([
        'number' => 1, 'author' => 'ai', 'plan' => [], 'render_status' => 'gata',
        'kit_token' => Str::random(12), 'approved_at' => $approvedAt,
    ]);
    $kit = CampaignFixtures::kit($version->kit_token);
    $kit->update(['version_id' => $version->id]);

    return CampaignFixtures::campaign($kit);
}

it('ranks measured posts by their latest snapshot and caps the displayed history', function () {
    $campaign = CampaignFixtures::campaign(CampaignFixtures::kit());
    $lessViewed = growthEntry($campaign, ['views' => 9999]);
    $mostViewed = growthEntry($campaign, [
        'post_author' => 'Private author', 'post_thumbnail_url' => 'https://example.test/thumbnail',
    ]);
    $noViews = growthEntry($campaign);
    $unmeasured = growthEntry($campaign);

    growthSnapshot($mostViewed, '2026-12-12 21:40:00', 42, ['likes' => 3, 'comments' => 0]);
    growthSnapshot($mostViewed, '2026-12-12 21:25:00', 10, ['shares' => 1]);
    growthSnapshot($mostViewed, '2026-12-12 21:30:00', 21);
    growthSnapshot($lessViewed, '2026-12-12 21:25:00', 100);
    growthSnapshot($lessViewed, '2026-12-12 21:45:00', 14);
    growthSnapshot($noViews, '2026-12-12 21:25:00', null, ['likes' => 8]);

    $growth = app(PostGrowth::class);
    $ids = [$lessViewed->id, $mostViewed->id, $noViews->id, $unmeasured->id];
    DB::enableQueryLog();
    $posts = $growth->forEntries($ids, maxPoints: 2);
    $queryCount = count(DB::getQueryLog());
    DB::disableQueryLog();

    expect($queryCount)->toBeLessThanOrEqual(2)
        ->and(array_column($posts, 'code'))->toBe([$mostViewed->code, $lessViewed->code, $noViews->code])
        ->and($posts[0])->toBe([
            'code' => $mostViewed->code,
            'post_url' => $mostViewed->post_url,
            'post_title' => $mostViewed->post_title,
            'status' => $mostViewed->status,
            'measurements' => 3,
            'first' => ['at' => '2026-12-12T21:25:00+00:00', 'views' => 10, 'likes' => null, 'comments' => null, 'shares' => 1],
            'latest' => ['at' => '2026-12-12T21:40:00+00:00', 'views' => 42, 'likes' => 3, 'comments' => 0, 'shares' => null],
            'points' => [
                ['at' => '2026-12-12T21:30:00+00:00', 'views' => 21, 'likes' => null, 'comments' => null, 'shares' => null],
                ['at' => '2026-12-12T21:40:00+00:00', 'views' => 42, 'likes' => 3, 'comments' => 0, 'shares' => null],
            ],
        ])
        ->and($posts[2]['latest']['views'])->toBeNull()
        ->and($posts[2]['first'])->toBe($posts[2]['latest'])
        ->and($posts[2]['points'])->toBe([$posts[2]['latest']])
        ->and(array_column($growth->forEntries($ids, maxPosts: 2), 'code'))->toBe([$mostViewed->code, $lessViewed->code])
        ->and($growth->forEntries([$mostViewed->id], maxPoints: 0)[0])->toBe([...$posts[0], 'points' => []])
        ->and($growth->forEntries([$unmeasured->id]))->toBe([]);
});

it('shares only visible posts in the overview and only the selected kit in song insights', function () {
    config(['seed.team_users' => 'echipa', 'seed.local_is_team' => false]);
    $song = Song::query()->create(['title' => 'Test', 'artist' => 'Test', 'audio_path' => 'songs/test.mp3']);
    $stage = Song::query()->create(['title' => 'Stage', 'artist' => 'Test', 'audio_path' => 'songs/stage.mp3', 'is_stage' => true]);
    $time = '2026-12-12 21:40:00';
    $old = growthEntry(growthCampaign($song, 'pov', '2026-12-12 19:00:00'), ['metrics_at' => $time, 'views' => 8]);
    $current = growthEntry(growthCampaign($song, 'mesaj', '2026-12-12 20:00:00'), ['metrics_at' => $time, 'views' => 12]);
    $hidden = growthEntry(growthCampaign($stage, 'pov', '2026-12-12 20:00:00'), ['metrics_at' => $time, 'views' => 30]);
    $unmeasured = growthEntry($old->campaign);

    growthSnapshot($unmeasured, $time, 99);

    $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
        ->has('overview.posts', 2)
        ->where('overview.posts.0.code', $current->code)
        ->where('overview.posts.1.code', $old->code)
        ->missing('overview.posts.0.post_author')
        ->missing('overview.posts.0.tiktok_account_id')
        ->missing('overview.posts.0.fan_clip_id'));

    $this->get(route('songs.show', $song))->assertInertia(fn (Assert $page) => $page
        ->has('insights.kit.posts', 1)
        ->where('insights.kit.posts.0.code', $current->code)
        ->where('insights.kit.posts.0.latest.views', 12));

    $this->withServerVariables(['PHP_AUTH_USER' => 'echipa'])->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('overview.posts', 3)
            ->where('overview.posts.0.code', $hidden->code));
});

it('shares stored growth by entry code on visible campaign pages and their partial reloads', function () {
    config(['seed.team_users' => 'echipa', 'seed.local_is_team' => false]);
    $song = Song::query()->create(['title' => 'Test', 'artist' => 'Test', 'audio_path' => 'songs/test.mp3']);
    $stage = Song::query()->create(['title' => 'Stage', 'artist' => 'Test', 'audio_path' => 'songs/stage.mp3', 'is_stage' => true]);
    $campaign = growthCampaign($song, 'pov', '2026-12-12 20:00:00');
    $hiddenCampaign = growthCampaign($stage, 'pov', '2026-12-12 20:00:00');
    $entry = growthEntry($campaign, ['post_author' => 'Not in growth']);
    $unmeasured = growthEntry($campaign);
    $hidden = growthEntry($hiddenCampaign);
    growthSnapshot($entry, '2026-12-12 21:25:00', 10);
    growthSnapshot($entry, '2026-12-12 21:40:00', 23, ['likes' => 3]);
    growthSnapshot($hidden, '2026-12-12 21:40:00', 99);

    $assertGrowth = fn (Assert $page) => $page
        ->has('entry_growth', 1)
        ->where("entry_growth.{$entry->code}.measurements", 2)
        ->where("entry_growth.{$entry->code}.points", [
            ['at' => '2026-12-12T21:25:00+00:00', 'views' => 10, 'likes' => null, 'comments' => null, 'shares' => null],
            ['at' => '2026-12-12T21:40:00+00:00', 'views' => 23, 'likes' => 3, 'comments' => null, 'shares' => null],
        ])
        ->missing("entry_growth.{$entry->code}.post_author")
        ->missing("entry_growth.{$unmeasured->code}")
        ->missing("entry_growth.{$hidden->code}");

    $response = $this->get(route('campaigns.show', $campaign));
    $response->assertInertia(function (Assert $page) use ($assertGrowth, $entry) {
        $assertGrowth($page);
        growthSnapshot($entry, '2026-12-12 21:50:00', 34);

        $page->reloadOnly('entry_growth', fn (Assert $reload) => $reload
            ->where("entry_growth.{$entry->code}.measurements", 3)
            ->where("entry_growth.{$entry->code}.points.2.views", 34));
    });

    $this->get(route('campaigns.show', $hiddenCampaign), [
        'X-Inertia' => 'true',
        'X-Inertia-Version' => $response->inertiaPage()['version'],
        'X-Inertia-Partial-Component' => 'campaigns/Show',
        'X-Inertia-Partial-Data' => 'entry_growth',
    ])->assertNotFound()->assertDontSee('entry_growth');
});
