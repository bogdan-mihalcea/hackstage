<?php

use App\Kits\Kit;
use App\Models\Batch;
use App\Models\Fragment;
use App\Models\Song;
use App\Models\Variant;
use App\Models\Version;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

function songForInsights(): Song
{
    return Song::query()->create([
        'title' => 'Piesă de test',
        'artist' => 'Artist de test',
        'audio_path' => 'songs/test.mp3',
        'duration' => 130,
        'status' => 'versuri',
        'lyrics_source' => 'lrc',
        'lyrics' => [
            ['id' => 'r1', 'start' => 5, 'end' => 8.5, 'section' => 'refren', 'text' => "  Un\u{00A0}refren\nscurt "],
            ['id' => 'r2', 'start' => 8.5, 'end' => 10, 'section' => 'strofa', 'text' => str_repeat('ă', 62)],
        ],
    ]);
}

function insightFragment(Batch $batch, int $position = 1, array $attributes = []): Fragment
{
    return $batch->fragments()->create(array_replace([
        'song_id' => $batch->song_id, 'position' => $position, 'author' => 'ai', 'kind' => 'refren',
        'start' => 5, 'end' => 13, 'line_ids' => ['r1'], 'reason' => 'Motivul alegerii.', 'fan_prompt' => 'Filmează cerul.',
    ], $attributes));
}

function insightVersion(Variant $variant, int $number, array $attributes = []): Version
{
    return $variant->versions()->create(array_replace([
        'number' => $number, 'author' => $number === 1 ? 'ai' : 'artist',
        'plan' => [], 'render_status' => 'gata',
    ], $attributes));
}

function insightKit(Version $version): Kit
{
    $version->update(['kit_token' => Str::upper(Str::random(10)), 'approved_at' => now()]);
    $version->variant->update(['status' => 'aprobat', 'approved_version_id' => $version->id]);

    return Kit::query()->create([
        'token' => $version->kit_token, 'title' => 'Kit de test', 'artist' => 'Artist de test',
        'fragment_start' => 5, 'fragment_end' => 13, 'duration' => 8,
        'audio_path' => 'kits/test.mp3', 'lyrics' => [], 'ai_label' => 'Montaj asistat de AI',
    ]);
}

it('exposes the lyric map and facts before the song has a lot', function () {
    $song = songForInsights();
    $song->footages()->createMany([
        ['label' => 'Film', 'path' => 'film.mp4', 'origin' => 'videoclip', 'duration' => 7],
        ['label' => 'Imagine', 'path' => 'image.jpg', 'origin' => 'artist'],
    ]);

    $this->get(route('songs.show', $song))->assertInertia(fn (Assert $page) => $page
        ->component('songs/Show')
        ->where('insights.map', [
            'duration' => 130,
            'lines' => [
                ['start' => 5, 'end' => 8.5, 'section' => 'refren', 'text' => "  Un\u{00A0}refren\nscurt "],
                ['start' => 8.5, 'end' => 10, 'section' => 'strofa', 'text' => str_repeat('ă', 60)],
            ],
            'fragments' => [],
        ])
        ->where('insights.facts', [
            'line_count' => 2, 'word_count' => 4, 'chorus_line_count' => 1, 'lyrics_source' => 'lrc',
            'footage_count' => 2, 'video_count' => 1, 'image_count' => 1,
            'lot_number' => null, 'ai_mode' => null, 'first_clip_seconds' => null, 'lot_seconds' => null,
            'clips' => 0, 'corrections' => 0, 'approved_versions' => 0,
        ])
        ->where('insights.renders', [])
        ->where('insights.kit', null)
        ->reloadOnly('insights', fn (Assert $reload) => $reload->has('insights')->missing('batch')));
});

it('keeps fragments and render versions in lot order while counting corrections across lots', function () {
    $song = songForInsights();
    $old = $song->batches()->create(['number' => 1, 'ai_mode' => 'codex']);
    $oldVariant = insightFragment($old)->variants()->create(['song_id' => $song->id, 'format' => 'pov']);
    insightVersion($oldVariant, 2, ['render_ms' => 123]);

    $batch = $song->batches()->create([
        'number' => 2, 'ai_mode' => 'simulat',
        'started_at' => '2026-12-12 11:00:00', 'first_clip_ready_at' => '2026-12-12 11:00:12',
        'ready_at' => '2026-12-12 11:00:22',
    ]);
    $song->update(['batch_id' => $batch->id, 'status' => 'gata']);
    $second = insightFragment($batch, 2, ['author' => 'artist', 'kind' => 'vers', 'start' => 20, 'end' => 27]);
    $first = insightFragment($batch, 1, ['author' => 'simulat']);
    $message = $first->variants()->create(['song_id' => $song->id, 'format' => 'mesaj']);
    $pov = $first->variants()->create(['song_id' => $song->id, 'format' => 'pov']);
    $transition = $second->variants()->create(['song_id' => $song->id, 'format' => 'tranzitie']);
    $approved = insightVersion($pov, 2, ['render_ms' => 700, 'approved_at' => now()]);
    $pov->update(['approved_version_id' => $approved->id]);
    insightVersion($pov, 1, ['render_ms' => 8050]);
    insightVersion($message, 1);
    insightVersion($transition, 1, ['render_status' => 'eroare', 'render_ms' => 9000]);

    $this->get(route('songs.show', $song))->assertInertia(fn (Assert $page) => $page
        ->where('insights.map.fragments', [
            ['position' => 1, 'kind' => 'refren', 'author' => 'simulat', 'start' => 5, 'end' => 13, 'reason' => 'Motivul alegerii.', 'formats' => ['pov', 'mesaj']],
            ['position' => 2, 'kind' => 'vers', 'author' => 'artist', 'start' => 20, 'end' => 27, 'reason' => 'Motivul alegerii.', 'formats' => ['tranzitie']],
        ])
        ->where('insights.facts.lot_number', 2)
        ->where('insights.facts.ai_mode', 'simulat')
        ->where('insights.facts.first_clip_seconds', 12)
        ->where('insights.facts.lot_seconds', 22)
        ->where('insights.facts.clips', 3)
        ->where('insights.facts.corrections', 2)
        ->where('insights.facts.approved_versions', 1)
        ->where('insights.kit', null)
        ->where('insights.renders', [
            ['label' => 'Refren · POV · v1', 'format' => 'pov', 'number' => 1, 'render_ms' => 8050, 'approved' => false],
            ['label' => 'Refren · POV · v2', 'format' => 'pov', 'number' => 2, 'render_ms' => 700, 'approved' => true],
            ['label' => 'Refren · Mesaj · v1', 'format' => 'mesaj', 'number' => 1, 'render_ms' => null, 'approved' => false],
        ]));
});

it('counts activity for the latest approved kit and sums only measured TikTok entries', function () {
    $song = songForInsights();
    $batch = $song->batches()->create(['number' => 1, 'ai_mode' => 'codex']);
    $fragment = insightFragment($batch);
    $pov = $fragment->variants()->create(['song_id' => $song->id, 'format' => 'pov']);
    $message = $fragment->variants()->create(['song_id' => $song->id, 'format' => 'mesaj']);
    $oldKit = insightKit(insightVersion($pov, 1));
    $oldKit->update(['share_count' => 99]);
    $this->travel(1)->seconds();
    $kit = insightKit(insightVersion($message, 1));
    $kit->update(['share_count' => 3]);
    $app = $kit->opens()->create(['source' => 'aplicatie', 'entry' => 'qr', 'key_hash' => hash('sha256', 'app')]);
    $browser = $kit->opens()->create(['source' => 'browser', 'entry' => 'list', 'key_hash' => hash('sha256', 'browser')]);
    $campaign = $kit->campaigns()->create(['partner_name' => 'Partener de test', 'title' => 'Concurs', 'reward' => 'Premiu']);

    $entries = collect([
        [$app, 'camera', 'gata', 1, 1500],
        [$browser, 'fisier', 'gata', 0, 2500],
        [$browser, 'fisier', 'eroare', 0, 99_000],
    ])->map(function (array $clip) use ($kit, $campaign) {
        [$open, $source, $status, $saved, $render] = $clip;
        $upload = $kit->fanClips()->create([
            'kit_open_id' => $open->id, 'request_id' => (string) Str::uuid(), 'body_hash' => hash('sha256', ''),
            'source' => $source, 'status' => $status, 'saved_count' => $saved, 'render_ms' => $render,
            'upload_path' => 'fan-clips/test.mp4', 'client_duration_ms' => 5000, 'audio_offset_ms' => 0,
        ]);

        return $campaign->entries()->create([
            'fan_clip_id' => $upload->id, 'platform' => 'tiktok', 'post_url' => 'https://example.test/clip',
            'code' => Str::upper(Str::random(7)), 'post_author' => 'Autor de test', 'views' => 999,
        ]);
    });

    $this->get(route('songs.show', $song))->assertInertia(fn (Assert $page) => $page
        ->where('insights.kit', [
            'opens' => 2, 'uploads' => 3, 'ready' => 2, 'saved' => 1, 'qr_opens' => 1, 'browser_opens' => 1, 'shares' => 3,
            'clip_sources' => ['camera' => 1, 'fisier' => 2], 'avg_render_ms' => 2000, 'contest_entries' => 3, 'tiktok' => null,
            'posts' => [],
        ]));

    $entries[0]->update(['views' => 11, 'likes' => 3, 'shares' => 1, 'metrics_at' => '2026-12-12 11:00:00']);
    $entries[1]->update(['views' => 13, 'likes' => 0, 'metrics_at' => '2026-12-12 12:00:00']);
    $this->get(route('songs.show', $song))->assertInertia(fn (Assert $page) => $page
        ->where('insights.kit.tiktok', [
            'views' => 24, 'likes' => 3, 'comments' => null, 'shares' => 1, 'metrics_at' => '2026-12-12T12:00:00+00:00',
        ]));
});
