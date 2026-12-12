<?php

use App\Campaigns\Campaign;
use App\Kits\FanClip;
use App\Kits\Kit;
use App\Kits\KitOpen;
use App\Models\Song;
use App\Models\Version;
use Carbon\CarbonImmutable;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

function overviewSong(string $title = 'Piesă de test', bool $stage = false): Song
{
    return Song::query()->create([
        'title' => $title,
        'artist' => 'Artist de test',
        'audio_path' => 'songs/test.mp3',
        'is_stage' => $stage,
    ]);
}

function overviewVersion(Song $song, string $format = 'pov', array $attributes = []): Version
{
    $batch = $song->batches()->first() ?? $song->batches()->create(['number' => 1, 'ai_mode' => 'codex']);
    $fragment = $song->fragments()->first() ?? $song->fragments()->create([
        'batch_id' => $batch->id, 'position' => 1, 'author' => 'ai', 'kind' => 'refren',
        'start' => 1, 'end' => 9, 'line_ids' => [], 'reason' => 'Fragment de test.', 'fan_prompt' => 'Filmează cerul.',
    ]);
    $variant = $song->variants()->firstOrCreate(['fragment_id' => $fragment->id, 'format' => $format]);

    return $variant->versions()->create(array_replace([
        'number' => 1, 'author' => 'ai', 'plan' => [], 'render_status' => 'gata',
    ], $attributes));
}

function overviewKit(Version $version, int $shares, bool $tokenOnly = false): Kit
{
    $token = Str::upper(Str::random(10));
    if ($tokenOnly) {
        $version->update(['kit_token' => $token, 'approved_at' => now()->subHours(6)]);
    }

    return Kit::query()->create([
        'token' => $token, 'version_id' => $tokenOnly ? null : $version->id, 'title' => 'Titlul kitului',
        'artist' => 'Artist de test', 'fragment_start' => 1, 'fragment_end' => 9, 'duration' => 8,
        'audio_path' => 'kits/test.mp3', 'lyrics' => [], 'ai_label' => 'Montaj asistat de AI', 'share_count' => $shares,
    ]);
}

function overviewOpen(Kit $kit, string $source, string $at): KitOpen
{
    $open = $kit->opens()->make(['source' => $source, 'entry' => 'qr', 'key_hash' => hash('sha256', Str::uuid())]);
    $open->created_at = $at;
    $open->save();

    return $open;
}

function overviewClip(KitOpen $open, string $source, string $at, array $attributes = []): FanClip
{
    $clip = $open->kit->fanClips()->make(array_replace([
        'kit_open_id' => $open->id, 'source' => $source, 'status' => 'gata',
        'request_id' => (string) Str::uuid(), 'body_hash' => hash('sha256', ''),
        'upload_path' => 'fan-clips/test.mp4', 'client_duration_ms' => 5000, 'audio_offset_ms' => 0,
    ], $attributes));
    $clip->created_at = $at;
    $clip->updated_at = CarbonImmutable::parse($at, 'UTC')->addSecond();
    $clip->save();

    return $clip;
}

function overviewCampaign(Kit $kit): Campaign
{
    return $kit->campaigns()->create(['partner_name' => 'Partener de test', 'title' => 'Concurs', 'reward' => 'Premiu']);
}

function overviewEntry(Campaign $campaign, FanClip $clip, array $attributes = []): void
{
    $campaign->entries()->create(array_replace([
        'fan_clip_id' => $clip->id, 'platform' => 'tiktok', 'post_url' => 'https://example.test/clip',
        'post_author' => 'Autor de test', 'code' => Str::upper(Str::random(7)),
    ], $attributes));
}

beforeEach(function () {
    config(['seed.team_users' => 'echipa', 'seed.local_is_team' => false]);
    $this->travelTo(CarbonImmutable::parse('2026-12-12 12:45:00', 'UTC'));
});

it('aggregates visible studio activity, timings, and kit activity across both kit links', function () {
    $song = overviewSong();
    $first = overviewVersion($song, attributes: ['render_ms' => 1000]);
    $batch = $song->batches()->firstOrFail();
    $batch->update([
        'started_at' => '2026-12-12 04:00:00', 'first_clip_ready_at' => '2026-12-12 04:00:11', 'ready_at' => '2026-12-12 04:01:00',
    ]);
    $otherBatch = $song->batches()->create([
        'number' => 2, 'ai_mode' => 'simulat', 'started_at' => '2026-12-12 03:00:00', 'first_clip_ready_at' => '2026-12-12 03:00:20',
    ]);
    foreach (['artist', 'simulat'] as $index => $author) {
        $song->fragments()->create([
            'batch_id' => $otherBatch->id, 'position' => $index + 1, 'author' => $author, 'kind' => 'vers',
            'start' => 1, 'end' => 9, 'line_ids' => [], 'reason' => 'Fragment de test.', 'fan_prompt' => 'Filmează cerul.',
        ]);
    }
    $correction = overviewVersion($song, attributes: [
        'number' => 2, 'parent_id' => $first->id, 'render_ms' => 3000, 'created_at' => '2026-12-12 05:00:00',
    ]);
    overviewVersion($song, attributes: ['number' => 3, 'render_status' => 'eroare', 'render_ms' => 99_000]);
    overviewVersion($song, 'mesaj', ['render_ms' => 8000]);
    overviewVersion($song, 'tranzitie');

    $kit = overviewKit($first, 3);
    $tokenKit = overviewKit($correction, 2, tokenOnly: true);
    $app = overviewOpen($kit, 'aplicatie', '2026-12-12 01:00:00');
    $browser = overviewOpen($tokenKit, 'browser', '2026-12-12 12:04:00');
    overviewOpen($kit, 'browser', '2026-12-12 00:59:59');
    overviewOpen($kit, 'browser', '2026-12-12 13:00:00');
    $saved = overviewClip($app, 'camera', '2026-12-12 10:40:00', ['render_ms' => 1000, 'saved_count' => 4]);
    overviewClip($browser, 'fisier', '2026-12-12 12:05:00', ['render_ms' => 5000]);
    overviewClip($browser, 'fisier', '2026-12-12 12:10:00', ['status' => 'eroare', 'render_ms' => 50_000]);
    overviewEntry(overviewCampaign($kit), $saved, ['views' => 999]);

    $stage = overviewSong('Titlu de scenă', stage: true);
    $stageKit = overviewKit(overviewVersion($stage, attributes: ['render_ms' => 500_000]), 99, tokenOnly: true);
    $stageOpen = overviewOpen($stageKit, 'aplicatie', '2026-12-12 12:05:00');
    $stageClip = overviewClip($stageOpen, 'camera', '2026-12-12 12:20:00', ['saved_count' => 10]);
    overviewEntry(overviewCampaign($stageKit), $stageClip, ['views' => 123, 'metrics_at' => now()]);

    $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
        ->component('Dashboard')
        ->has('songs', 1)
        ->where('overview.totals', [
            'songs' => 1, 'lots' => 2, 'engine_clips' => 4, 'corrections' => 2, 'approved_versions' => 1, 'kits' => 2,
            'kit_opens' => 4, 'fan_clips' => 3, 'fan_clips_ready' => 2, 'fan_clips_saved' => 1, 'shares' => 5, 'contest_entries' => 1,
        ])
        ->where('overview.funnel', [
            ['label' => 'Deschideri de kit', 'count' => 4], ['label' => 'Clipuri primite', 'count' => 3],
            ['label' => 'Clipuri gata', 'count' => 2], ['label' => 'Salvate pe telefon', 'count' => 1],
            ['label' => 'Înscrieri în concurs', 'count' => 1],
        ])
        ->where('overview.sources', ['opens' => ['aplicatie' => 1, 'browser' => 3], 'clips' => ['camera' => 1, 'fisier' => 2]])
        ->where('overview.ai', [
            'lots_by_mode' => ['codex' => 1, 'simulat' => 1],
            'fragments_by_author' => ['ai' => 1, 'artist' => 1, 'simulat' => 1],
            'first_clip_seconds' => 15.5, 'lot_seconds' => 60,
            'engine_render' => ['avg_ms' => 4000, 'max_ms' => 8000],
            'fan_render' => ['avg_ms' => 3000, 'max_ms' => 5000],
            'clips_by_format' => ['pov' => 2, 'mesaj' => 1, 'tranzitie' => 1],
        ])
        ->where('overview.activity', fn ($buckets) => $buckets->all() === array_map(fn (int $hour) => [
            'at' => sprintf('2026-12-12T%02d:00:00+00:00', $hour),
            'opens' => in_array($hour, [1, 12]) ? 1 : 0,
            'clips' => match ($hour) {
                10 => 1, 12 => 2, default => 0
            },
        ], range(1, 12)))
        ->where('overview.tiktok', null)
        ->has('overview.recent', 8)
        ->where('overview.recent.0', ['type' => 'kit_opened', 'at' => '2026-12-12T13:00:00+00:00', 'song_title' => $song->title])
        ->where('overview.recent.1.type', 'contest_entry')
        ->where('overview.recent.2.type', 'fan_clip_ready')
        ->where('overview.recent.5.type', 'version_approved')
        ->where('overview.recent.6.type', 'correction_rendered')
        ->where('overview.recent.7.type', 'lot_ready')
        ->where('overview.recent', fn ($events) => $events->pluck('song_title')->unique()->all() === [$song->title]));
});

it('shows missing timings and measures only entries with a recorded TikTok timestamp', function () {
    $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
        ->where('overview.totals.songs', 0)
        ->where('overview.ai.first_clip_seconds', null)
        ->where('overview.ai.lot_seconds', null)
        ->where('overview.ai.engine_render', ['avg_ms' => null, 'max_ms' => null])
        ->where('overview.ai.fan_render', ['avg_ms' => null, 'max_ms' => null])
        ->where('overview.tiktok', null)
        ->where('overview.recent', [])
        ->has('overview.activity', 12)
        ->where('overview.activity', fn ($buckets) => $buckets->every(fn (array $bucket) => $bucket['opens'] === 0 && $bucket['clips'] === 0)));

    $kit = overviewKit(overviewVersion(overviewSong()), 0);
    $campaign = overviewCampaign($kit);
    $open = overviewOpen($kit, 'browser', '2026-12-12 10:00:00');
    $at = '2026-12-12 10:01:00';
    overviewEntry($campaign, overviewClip($open, 'camera', $at), [
        'views' => 12, 'likes' => 5, 'comments' => 1, 'shares' => 2, 'metrics_at' => now()->subMinutes(43),
    ]);
    overviewEntry($campaign, overviewClip($open, 'camera', $at), [
        'views' => 9, 'likes' => 3, 'comments' => null, 'shares' => 4, 'metrics_at' => now()->subMinutes(5),
    ]);
    overviewEntry($campaign, overviewClip($open, 'camera', $at), ['views' => 900, 'likes' => 800]);

    $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
        ->where('overview.totals.contest_entries', 3)
        ->where('overview.tiktok', [
            'entries' => 2, 'views' => 21, 'likes' => 8, 'comments' => 1, 'shares' => 6,
            'metrics_at' => '2026-12-12T12:40:00+00:00',
        ]));
});

it('keeps the studio song list and loads the overview from the dashboard', function () {
    overviewSong();
    overviewSong('Titlu de scenă', stage: true);
    $this->get(route('studio'))->assertInertia(fn (Assert $page) => $page
        ->has('songs', 1)
        ->missing('overview'));
    $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
        ->has('overview')
        ->reloadOnly('overview', fn (Assert $partial) => $partial->where('overview.totals.songs', 1)->missing('songs')));
    $this->withServerVariables(['PHP_AUTH_USER' => 'echipa'])->get(route('dashboard'))
        ->assertInertia(fn (Assert $page) => $page->where('overview.totals.songs', 2));
});

it('does not share the overview on the song page', function () {
    $this->get(route('songs.show', overviewSong()))->assertInertia(fn (Assert $page) => $page->missing('overview'));
});
