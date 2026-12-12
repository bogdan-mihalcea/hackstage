<?php

use App\Campaigns\Campaign;
use App\Campaigns\CampaignEntry;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\CampaignFixtures;

test('campaign index renders campaigns and kits available for a campaign', function () {
    $kit = CampaignFixtures::kit();
    $campaign = CampaignFixtures::campaign($kit);
    CampaignFixtures::kit('campaignKit002');

    $this->get('/campaigns')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('campaigns/Index')
        ->has('campaigns', 1)
        ->where('campaigns.0.id', $campaign->id)
        ->has('kits', 1)
        ->where('kits.0.token', 'campaignKit002'));
});

test('organizer page derives its funnel counts from kit and campaign records', function () {
    $kit = CampaignFixtures::kit();
    $campaign = CampaignFixtures::campaign($kit);
    $qrOpen = CampaignFixtures::open($kit, 'funnel-qr', 'qr');
    CampaignFixtures::open($kit, 'funnel-qr-two', 'qr');
    CampaignFixtures::open($kit, 'funnel-link', 'link');
    $ready = CampaignFixtures::clipForOpen($qrOpen, 'gata', 1);
    CampaignFixtures::clipForOpen($qrOpen, 'in_coada');
    $entry = CampaignFixtures::entry($campaign, $ready, [
        'views' => 42,
        'likes' => 4,
        'comments' => 1,
        'shares' => 0,
        'metrics_at' => now(),
    ]);

    $this->get('/campaigns/'.$campaign->id)
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('campaigns/Show')
            ->where('total_views', 42)
            ->where('funnel.opens', 3)
            ->where('funnel.scans', 2)
            ->where('funnel.clips', 2)
            ->where('funnel.ready', 1)
            ->where('funnel.saved', 1)
            ->where('funnel.entries', 1)
            ->where('funnel.measured', 1)
            ->where('entries.0.id', $entry->id));
});

test('organizer page uses an em dash and the truthful empty state without metrics or entries', function () {
    $kit = CampaignFixtures::kit();
    $campaign = CampaignFixtures::campaign($kit);

    $this->get('/campaigns/'.$campaign->id)
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('campaigns/Show')
            ->where('total_views', null)
            ->where('funnel.opens', 0)
            ->where('funnel.entries', 0)
            ->where('funnel.measured', 0)
            ->has('entries', 0));
});

test('winner selection ranks measured entries and excludes rejected or unmeasured entries', function () {
    $kit = CampaignFixtures::kit();
    $campaign = CampaignFixtures::campaign($kit, ['winners_count' => 2]);
    $low = CampaignFixtures::entry($campaign, CampaignFixtures::clip($kit, 'winner-low'), ['video_id' => '111', 'views' => 50, 'metrics_at' => now()]);
    $high = CampaignFixtures::entry($campaign, CampaignFixtures::clip($kit, 'winner-high'), ['video_id' => '222', 'views' => 200, 'metrics_at' => now()]);
    $rejected = CampaignFixtures::entry($campaign, CampaignFixtures::clip($kit, 'winner-rejected'), ['video_id' => '333', 'views' => 999, 'metrics_at' => now(), 'status' => 'respinsa']);
    $unmeasured = CampaignFixtures::entry($campaign, CampaignFixtures::clip($kit, 'winner-unmeasured'), ['video_id' => '444', 'views' => null, 'metrics_at' => null]);

    $this->post('/campaigns/'.$campaign->id.'/winners')
        ->assertRedirect('/campaigns/'.$campaign->id);

    expect($high->fresh()->status)->toBe('castigatoare')
        ->and($low->fresh()->status)->toBe('castigatoare')
        ->and($rejected->fresh()->status)->toBe('respinsa')
        ->and($unmeasured->fresh()->status)->toBe('verificata')
        ->and(CampaignEntry::query()->where('campaign_id', $campaign->id)->where('status', 'castigatoare')->count())->toBe(2);
});

test('winner selection reports when fewer entries have measured views than available places', function () {
    $kit = CampaignFixtures::kit();
    $campaign = CampaignFixtures::campaign($kit, ['winners_count' => 3]);
    $eligible = CampaignFixtures::entry($campaign, CampaignFixtures::clip($kit, 'one-eligible'), ['video_id' => '111', 'views' => 20, 'metrics_at' => now()]);
    CampaignFixtures::entry($campaign, CampaignFixtures::clip($kit, 'one-rejected'), ['video_id' => '222', 'views' => 80, 'metrics_at' => now(), 'status' => 'respinsa']);

    $response = $this->from('/campaigns/'.$campaign->id)->post('/campaigns/'.$campaign->id.'/winners');

    expect($eligible->fresh()->status)->toBe('castigatoare');
    $response->assertRedirect('/campaigns/'.$campaign->id)->assertSessionHas('campaign_notice',
        'Câștigători aleși: 1 din 3. Înscrieri eligibile cu cifre măsurate: 1.');
});

test('organizer can reject an entry and close a campaign', function () {
    $kit = CampaignFixtures::kit();
    $campaign = CampaignFixtures::campaign($kit);
    $entry = CampaignFixtures::entry($campaign, CampaignFixtures::clip($kit, 'reject-entry'));

    $this->post('/campaign-entries/'.$entry->id.'/reject')->assertRedirect('/campaigns/'.$campaign->id);
    $this->post('/campaigns/'.$campaign->id.'/close')->assertRedirect('/campaigns/'.$campaign->id);

    expect($entry->fresh()->status)->toBe('respinsa')
        ->and($campaign->fresh()->status)->toBe('inchisa');
});

test('campaign creation redirects to the organizer page', function () {
    $kit = CampaignFixtures::kit();

    $this->post('/kits/'.$kit->token.'/campaign', [
        'partner_name' => 'Festival demo',
        'title' => 'Fă-ți clipul pe piesă și câștigă',
        'reward' => '2 abonamente de 3 zile',
        'rules' => 'Ridicare cu codul de concurs.',
        'hashtag' => '#seedfest',
        'ends_at' => now()->addDay()->toDateTimeString(),
        'winners_count' => 2,
    ])->assertRedirect();

    expect(Campaign::query()->where('kit_id', $kit->id)->count())->toBe(1);
});
