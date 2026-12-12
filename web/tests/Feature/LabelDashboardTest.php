<?php

use App\Kits\Kit;
use App\Models\Artist;
use App\Models\Song;
use App\Models\Version;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\Support\CampaignFixtures;

function dashboardSong(string $title, string $artist = 'Ecou', array $attributes = []): Song
{
    return Song::query()->create([
        'title' => $title, 'artist' => $artist, 'audio_path' => 'songs/test.mp3', ...$attributes,
    ]);
}

function dashboardVersion(Song $song, string $renderStatus = 'gata'): Version
{
    $batch = $song->batches()->create(['number' => 1, 'ai_mode' => 'simulat', 'ready_at' => now()]);
    $song->update(['status' => 'gata', 'batch_id' => $batch->id, 'duration' => 25]);
    $fragment = $song->fragments()->create([
        'batch_id' => $batch->id, 'position' => 1, 'author' => 'simulat', 'kind' => 'refren',
        'start' => 1, 'end' => 9, 'line_ids' => [], 'reason' => 'Fragment de test.', 'fan_prompt' => 'Filmează cerul.',
    ]);
    $variant = $song->variants()->create(['fragment_id' => $fragment->id, 'format' => 'pov']);

    return $variant->versions()->create(['number' => 1, 'author' => 'ai', 'plan' => [], 'render_status' => $renderStatus]);
}

function dashboardKit(Version $version, bool $tokenOnly = false): Kit
{
    $kit = CampaignFixtures::kit(Str::random(12));
    $kit->update(['version_id' => $tokenOnly ? null : $version->id]);
    $version->update(['kit_token' => $kit->token, 'approved_at' => now()]);

    return $kit;
}

it('renders the label home and skips dashboard queries if only the label is requested', function () {
    config(['seed.label_name' => 'Casa de discuri Orizont']);
    $this->get(route('dashboard'))->assertOk()->assertInertia(function (Assert $page) {
        $page->component('Dashboard')
            ->where('label.name', 'Casa de discuri Orizont')
            ->has('overview')
            ->has('artists', 0)
            ->has('songs', 0)
            ->has('campaigns', 0)
            ->has('attention', 0)
            ->reloadOnly('overview', fn (Assert $partial) => $partial->has('overview')->missing('songs'));

        DB::enableQueryLog();
        $page->reloadOnly('label', fn (Assert $partial) => $partial
            ->where('label.name', 'Casa de discuri Orizont')->missing('overview')->missing('artists'));
        expect(DB::getQueryLog())->toBe([]);
        DB::disableQueryLog();
    });
});

it('ranks artists by clips then opens then name and lists visible songs and campaigns with measured counts', function () {
    $this->freezeSecond();
    $song = dashboardSong('Refren', 'Ecou');
    $artist = Artist::query()->where('name', 'Ecou')->sole();
    $footage = $song->footages()->create(['label' => 'Apus', 'path' => 'apus.mp4', 'thumb_path' => 'apus.jpg', 'origin' => 'upload']);
    $kit = dashboardKit(dashboardVersion($song), tokenOnly: true);
    $campaign = CampaignFixtures::campaign($kit);
    $at = now()->subMinutes(5);
    foreach ([
        ['views' => 9, 'metrics_at' => $at->copy()->subMinute()],
        ['views' => 12, 'metrics_at' => $at],
        ['views' => 999],
        ['views' => 777, 'metrics_at' => now(), 'platform' => 'other'],
    ] as $metrics) {
        CampaignFixtures::entry($campaign, CampaignFixtures::clip($kit, Str::random()), ['video_id' => null, ...$metrics]);
    }

    foreach (['Luna' => 4, 'Cobalt' => 2] as $name => $opens) {
        $otherKit = dashboardKit(dashboardVersion(dashboardSong('Piesă '.$name, $name)));
        CampaignFixtures::clip($otherKit, Str::random());
        for ($i = 1; $i < $opens; $i++) {
            CampaignFixtures::open($otherKit, Str::random());
        }
    }
    Artist::findOrCreateByName('Zori');
    Artist::findOrCreateByName('Albatros');
    $noArtist = dashboardSong('Piesă fără artist', '');

    $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
        ->where('artists', fn ($artists) => $artists->pluck('name')->all() === ['Ecou', 'Luna', 'Cobalt', 'Albatros', 'Zori'])
        ->where('artists.0.kits_count', 1)
        ->where('artists.0.fan_clips', 4)
        ->where('artists.0.measured_views', 21)
        ->where('artists.1.kit_opens', 4)
        ->where('artists.2.kit_opens', 2)
        ->has('songs', 4)
        ->where('songs.0.id', $noArtist->id)
        ->where('songs.0.artist_id', null)
        ->where('songs.3', [
            'id' => $song->id, 'title' => 'Refren', 'status' => 'gata', 'duration' => 25,
            'created_at' => $song->created_at->toJSON(),
            'batch' => ['number' => 1, 'rendered' => 1, 'total' => 1, 'pending' => 0],
            'has_kit' => true, 'artist_id' => $artist->id, 'artist' => 'Ecou', 'kit_opens' => 4, 'fan_clips' => 4,
            'cover_url' => route('media.songs.footage', [$song, $footage], absolute: false),
        ])
        ->has('campaigns', 1)
        ->where('campaigns.0', [
            'id' => $campaign->id, 'title' => $campaign->title, 'partner_name' => $campaign->partner_name,
            'song_title' => 'Refren', 'artist' => 'Ecou', 'reward' => $campaign->reward,
            'status' => 'activa', 'is_active' => true, 'ends_at' => $campaign->ends_at->toIso8601String(),
            'entries_count' => 4, 'measured_views' => 21, 'metrics_at' => $at->toIso8601String(),
        ])
        ->where('overview.totals.kits', 3)
        ->where('overview.totals.kit_opens', 10)
        ->where('overview.totals.fan_clips', 6)
        ->where('overview.tiktok.views', 21));
});

it('lists only work that needs the label’s attention', function () {
    $this->freezeSecond();
    $lyrics = dashboardSong('Versuri de verificat', attributes: ['status' => 'versuri']);
    $error = dashboardSong('Piesă cu eroare', attributes: ['status' => 'eroare']);
    $ready = dashboardSong('Lot gata');
    dashboardVersion($ready);
    dashboardVersion(dashboardSong('Lot în lucru'), 'randare');
    dashboardVersion(dashboardSong('Lot cu randare eșuată'), 'eroare');
    dashboardVersion(dashboardSong('Lot aprobat'))->update(['approved_at' => now()]);
    dashboardSong('Piesă nouă');
    $noCampaign = dashboardSong('Piesă cu kit fără campanie');
    $kit = dashboardKit(dashboardVersion($noCampaign));
    $usedKit = dashboardKit(dashboardVersion(dashboardSong('Piesă cu campanii')));
    $expired = CampaignFixtures::campaign($usedKit, ['title' => 'Concurs expirat', 'ends_at' => now()->subSecond()]);
    CampaignFixtures::campaign($usedKit, ['ends_at' => now()->addSecond()]);
    CampaignFixtures::campaign($usedKit, ['ends_at' => now()]);
    CampaignFixtures::campaign($usedKit, ['ends_at' => null]);
    CampaignFixtures::campaign($usedKit, ['ends_at' => now()->subDay(), 'status' => 'inchisa']);

    $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
        ->has('attention', 5)
        ->where('attention', fn ($items) => $items->keyBy('key')->all() == [
            'song-'.$lyrics->id => ['key' => 'song-'.$lyrics->id, 'title' => $lyrics->title, 'label' => 'Verifică versurile', 'href' => '/songs/'.$lyrics->id],
            'song-'.$error->id => ['key' => 'song-'.$error->id, 'title' => $error->title, 'label' => 'Piesă în eroare', 'href' => '/songs/'.$error->id],
            'song-'.$ready->id => ['key' => 'song-'.$ready->id, 'title' => $ready->title, 'label' => 'Lot gata, nicio versiune aprobată', 'href' => '/songs/'.$ready->id],
            'kit-'.$kit->id => ['key' => 'kit-'.$kit->id, 'title' => $noCampaign->title, 'label' => 'Kit fără campanie', 'href' => '/campaigns'],
            'campaign-'.$expired->id => ['key' => 'campaign-'.$expired->id, 'title' => $expired->title, 'label' => 'Termen depășit, alege câștigătorii', 'href' => '/campaigns/'.$expired->id],
        ]));
});

it('hides stage songs and their artists, campaigns, measurements and attention outside the team', function () {
    config(['seed.team_users' => 'echipa', 'seed.local_is_team' => false]);
    $visible = dashboardSong('Piesă publică');
    $stage = dashboardSong('Piesă de scenă', 'Nord', ['is_stage' => true]);
    $kit = dashboardKit(dashboardVersion($stage), tokenOnly: true);
    $campaign = CampaignFixtures::campaign($kit, ['ends_at' => now()->subDay()]);
    CampaignFixtures::entry($campaign, CampaignFixtures::clip($kit, Str::random()), ['views' => 123, 'metrics_at' => now()]);
    dashboardSong('Versuri de scenă', 'Ecou', ['is_stage' => true, 'status' => 'versuri']);

    $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
        ->has('artists', 1)->where('artists.0.name', 'Ecou')->where('artists.0.songs_count', 1)
        ->has('songs', 1)->where('songs.0.id', $visible->id)
        ->has('campaigns', 0)->has('attention', 0)->where('overview.tiktok', null));
    $this->withServerVariables(['PHP_AUTH_USER' => 'echipa'])->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page
            ->has('artists', 2)->where('artists.0.name', 'Nord')
            ->has('songs', 3)->has('campaigns', 1)->where('campaigns.0.id', $campaign->id)
            ->has('attention', 2)->where('overview.tiktok.views', 123));
});
