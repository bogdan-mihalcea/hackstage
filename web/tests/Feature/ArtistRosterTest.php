<?php

use App\Campaigns\Campaign;
use App\Kits\Kit;
use App\Models\Artist;
use App\Models\Song;
use App\Models\Version;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

function rosterSong(string $artist, array $attributes = []): Song
{
    return Song::query()->create(array_replace([
        'artist' => $artist,
        'title' => 'Piesă de test',
        'audio_path' => 'songs/test.mp3',
    ], $attributes));
}

function rosterVersion(Song $song): Version
{
    $batch = $song->batches()->create(['number' => 1, 'ai_mode' => 'simulat', 'ready_at' => now()]);
    $song->update(['status' => 'gata', 'batch_id' => $batch->id, 'duration' => 25]);
    $fragment = $song->fragments()->create([
        'batch_id' => $batch->id, 'position' => 1, 'author' => 'simulat', 'kind' => 'refren',
        'start' => 1, 'end' => 9, 'line_ids' => [], 'reason' => 'Fragment de test.', 'fan_prompt' => 'Filmează cerul.',
    ]);
    $variant = $song->variants()->create(['fragment_id' => $fragment->id, 'format' => 'pov']);

    return $variant->versions()->create(['number' => 1, 'author' => 'ai', 'plan' => [], 'render_status' => 'gata']);
}

function rosterKit(Version $version, string $artist, bool $tokenOnly = false): Kit
{
    $token = Str::upper(Str::random(10));
    $version->update(['approved_at' => now(), 'kit_token' => $token]);

    return Kit::query()->create([
        'token' => $token, 'version_id' => $tokenOnly ? null : $version->id, 'title' => 'Titlul kitului',
        'artist' => $artist, 'fragment_start' => 1, 'fragment_end' => 9, 'duration' => 8,
        'audio_path' => 'kits/test.mp3', 'lyrics' => [], 'ai_label' => 'Montaj asistat de AI',
    ]);
}

function rosterEntry(Kit $kit, Campaign $campaign, array $attributes): void
{
    $open = $kit->opens()->create(['source' => 'browser', 'entry' => 'qr', 'key_hash' => hash('sha256', Str::uuid())]);
    $clip = $kit->fanClips()->create([
        'kit_open_id' => $open->id, 'source' => 'camera', 'status' => 'gata',
        'request_id' => (string) Str::uuid(), 'body_hash' => hash('sha256', ''),
        'upload_path' => 'fan-clips/test.mp4', 'client_duration_ms' => 5000, 'audio_offset_ms' => 0,
    ]);
    $campaign->entries()->create(array_replace([
        'fan_clip_id' => $clip->id, 'platform' => 'tiktok', 'post_url' => 'https://example.test/clip',
        'post_author' => 'Autor de test', 'code' => Str::upper(Str::random(7)),
    ], $attributes));
}

it('back-fills trimmed names and matches future song saves using Unicode case folding', function () {
    $migration = require database_path('migrations/2026_12_13_000600_create_artists_table.php');
    $migration->down();
    foreach (["\t Șoim \n", '  ȘOIM', 'Nord', ' '] as $name) {
        DB::table('songs')->insert(['title' => 'Piesă', 'artist' => $name, 'audio_path' => 'songs/test.mp3']);
    }
    $migration->up();

    rosterSong('  șoim  ');
    $new = rosterSong('Ecou');
    $new->update(['artist' => ' ECOU ']);

    expect(Artist::query()->orderBy('id')->pluck('name')->all())->toBe(['Șoim', 'Nord', 'Ecou'])
        ->and(Artist::query()->where('name', 'Șoim')->sole()->songs()->count())->toBe(3)
        ->and($new->refresh()->artist)->toBe(' ECOU ');
});

it('reports roster sync errors and still saves the song', function () {
    Exceptions::fake();
    $migration = require database_path('migrations/2026_12_13_000600_create_artists_table.php');
    $migration->down();

    $song = rosterSong('Ecou');

    Exceptions::assertReported(QueryException::class);
    $this->assertDatabaseHas('songs', ['id' => $song->id, 'artist' => 'Ecou']);
});

it('aggregates actual studio and campaign activity for each artist and shows the song and post details', function () {
    $this->travelTo(now()->setDate(2026, 12, 12)->setTime(12, 45));
    $song = rosterSong('Ecou');
    $footage = $song->footages()->create(['label' => 'Apus', 'path' => 'apus.mp4', 'poster_path' => 'apus.jpg', 'origin' => 'upload']);
    rosterSong('  ECOU  ');
    $version = rosterVersion($song);
    $version->variant->versions()->create(['number' => 2, 'author' => 'artist', 'plan' => [], 'render_status' => 'gata']);
    $version->variant->versions()->create(['number' => 3, 'author' => 'artist', 'plan' => [], 'render_status' => 'eroare']);
    $kit = rosterKit($version, 'Ecou', tokenOnly: true);
    $campaign = $kit->campaigns()->create([
        'title' => 'Concurs Ecou', 'partner_name' => 'Partener', 'reward' => 'Bilet', 'ends_at' => now()->addDay(),
    ]);
    $kit->campaigns()->create([
        'title' => 'Concurs încheiat', 'partner_name' => 'Partener', 'reward' => 'Bilet', 'ends_at' => now()->subDay(),
    ]);
    $at = now()->subMinutes(5);
    rosterEntry($kit, $campaign, ['views' => 12, 'metrics_at' => $at, 'code' => 'ABC-123']);
    rosterEntry($kit, $campaign, ['views' => 7, 'metrics_at' => $at->subMinute()]);
    rosterEntry($kit, $campaign, ['views' => 999]);
    rosterEntry($kit, $campaign, ['views' => 777, 'metrics_at' => now(), 'platform' => 'other']);
    $other = rosterSong('Nord');
    $otherKit = rosterKit(rosterVersion($other), 'Nord');
    $otherCampaign = $otherKit->campaigns()->create(['title' => 'Concurs Nord', 'partner_name' => 'N', 'reward' => 'Premiu', 'status' => 'inchisa']);
    rosterEntry($otherKit, $otherCampaign, ['views' => 500]);

    $this->get('/artists')->assertInertia(fn (Assert $page) => $page->component('artists/Index')
        ->has('artists', 2)
        ->where('artists.0.name', 'Ecou')->where('artists.0.songs_count', 2)
        ->where('artists.0.songs_with_ready_lot', 1)->where('artists.0.engine_clips', 2)
        ->where('artists.0.approved_versions', 1)->where('artists.0.kit_opens', 4)
        ->where('artists.0.fan_clips', 4)->where('artists.0.contest_entries', 4)
        ->where('artists.0.active_campaigns', 1)->where('artists.0.campaigns_count', 2)
        ->where('artists.0.measured_views', 19)->where('artists.0.metrics_at', $at->toIso8601String())
        ->where('artists.0.latest_activity_at', now()->toIso8601String())
        ->where('artists.1.name', 'Nord')->where('artists.1.songs_count', 1)
        ->where('artists.1.engine_clips', 1)->where('artists.1.kit_opens', 1)
        ->where('artists.1.fan_clips', 1)->where('artists.1.active_campaigns', 0)
        ->where('artists.1.measured_views', null)->where('artists.1.metrics_at', null));

    $artist = Artist::query()->where('name', 'Ecou')->sole();
    $this->get(route('artists.show', $artist))->assertInertia(fn (Assert $page) => $page->component('artists/Show')
        ->where('artist.name', 'Ecou')->where('artist.measured_views', 19)
        ->has('songs', 2)->where('songs.1.id', $song->id)->where('songs.1.duration', 25)
        ->where('songs.1.batch', ['number' => 1, 'rendered' => 1, 'total' => 1, 'pending' => 0])
        ->where('songs.1.has_kit', true)->where('songs.0.has_kit', false)
        ->where('songs.1.cover_url', route('media.songs.footage', [$song, $footage], absolute: false))
        ->has('campaigns', 2)->where('campaigns.1.id', $campaign->id)
        ->where('campaigns.1.reward', 'Bilet')->where('campaigns.1.is_active', true)
        ->where('campaigns.1.entries_count', 4)->where('campaigns.1.measured_views', 19)
        ->where('campaigns.0.is_active', false)
        ->has('posts', 2)->where('posts.0.code', 'ABC-123')->where('posts.0.latest.views', 12)
        ->missing('posts.0.post_author')->missing('posts.0.tiktok_account_id'));
});

it('hides stage-only artists and stage data from outside the team while showing empty artists', function () {
    config(['seed.team_users' => 'echipa', 'seed.local_is_team' => false]);
    rosterSong('Scenă', ['is_stage' => true]);
    $public = rosterSong('Public');
    $stage = rosterSong(' PUBLIC ', ['is_stage' => true]);
    $stageKit = rosterKit(rosterVersion($stage), 'Public');
    $stageCampaign = $stageKit->campaigns()->create(['title' => 'Concurs de scenă', 'partner_name' => 'P', 'reward' => 'Premiu']);
    rosterEntry($stageKit, $stageCampaign, ['views' => 101, 'metrics_at' => now()]);
    Artist::findOrCreateByName('Fără piese');
    $hidden = Artist::query()->where('name', 'Scenă')->sole();
    $mixed = Artist::query()->where('name', 'Public')->sole();

    $this->get('/artists')->assertInertia(fn (Assert $page) => $page->has('artists', 2)
        ->where('artists.0.name', 'Fără piese')->where('artists.0.songs_count', 0)
        ->where('artists.1.name', 'Public')->where('artists.1.songs_count', 1)
        ->where('artists.1.campaigns_count', 0));
    $this->get(route('artists.show', $hidden))->assertNotFound();
    $this->put(route('artists.update', $hidden), ['name' => 'Alt nume'])->assertNotFound();
    $this->get(route('artists.show', $mixed))->assertInertia(fn (Assert $page) => $page
        ->where('can_delete_artists', false)->has('songs', 1)->where('songs.0.id', $public->id)
        ->has('campaigns', 0)->has('posts', 0)->where('artist.engine_clips', 0));

    $this->withServerVariables(['PHP_AUTH_USER' => 'echipa'])->get('/artists')
        ->assertInertia(fn (Assert $page) => $page->has('artists', 3)->where('artists.2.name', 'Scenă'));
    $this->get(route('artists.show', $hidden))->assertInertia(fn (Assert $page) => $page
        ->where('artist.name', 'Scenă')->where('can_delete_artists', true));
    $this->get(route('artists.show', $mixed))->assertInertia(fn (Assert $page) => $page
        ->has('songs', 2)->has('campaigns', 1)->has('posts', 1)->where('artist.engine_clips', 1));
});

it('validates names and metadata on create and update', function () {
    $input = ['name' => 'Șoim', 'genre' => 'Pop', 'note' => 'Notă de test'];
    $this->post('/artists', $input)->assertSessionHasNoErrors();
    $artist = Artist::query()->sole();
    $this->assertDatabaseHas('artists', $input);
    $this->post('/artists', ['name' => ' ȘOIM '])->assertSessionHasErrors(['name' => 'Există deja un artist cu acest nume.']);
    $this->post('/artists', ['name' => ' '])->assertSessionHasErrors(['name' => 'Scrie numele artistului.']);
    Artist::findOrCreateByName('Nord');
    $this->put(route('artists.update', $artist), ['name' => 'nord'])->assertSessionHasErrors('name');
    $tooLong = ['name' => str_repeat('ă', 256), 'genre' => str_repeat('a', 61), 'note' => str_repeat('a', 501)];
    $this->post('/artists', $tooLong)->assertSessionHasErrors(['name', 'genre', 'note']);
    $this->put(route('artists.update', $artist), $tooLong)->assertSessionHasErrors(['name', 'genre', 'note']);
    $this->put(route('artists.update', $artist), ['name' => 'ȘOIM', 'genre' => null, 'note' => null])->assertSessionHasNoErrors();
    expect($artist->refresh()->only(['name', 'genre', 'note']))->toBe(['name' => 'ȘOIM', 'genre' => null, 'note' => null]);
});

it('renames every matching song and preserves issued kit names', function () {
    $song = rosterSong('Ecou');
    $hidden = rosterSong('  ECOU ', ['is_stage' => true]);
    $other = rosterSong('Nord');
    $kit = rosterKit(rosterVersion($song), 'Ecou');
    $artist = Artist::query()->where('name', 'Ecou')->sole();

    $this->put(route('artists.update', $artist), ['name' => 'Ecou Nou', 'genre' => 'Pop'])
        ->assertRedirect(route('artists.show', $artist))->assertSessionHasNoErrors();
    expect($artist->refresh()->name)->toBe('Ecou Nou')
        ->and($song->refresh()->artist)->toBe('Ecou Nou')
        ->and($hidden->refresh()->artist)->toBe('Ecou Nou')
        ->and($other->refresh()->artist)->toBe('Nord')
        ->and($kit->refresh()->artist)->toBe('Ecou');
    $this->getJson('/api/songs')->assertOk()->assertJsonPath('songs.0.artist', 'Ecou Nou');
    $this->get(route('artists.show', $artist))->assertInertia(fn (Assert $page) => $page
        ->where('artist.approved_versions', 1)->has('songs', 2));
});

it('allows the team to delete an empty artist and refuses deletion for artists with songs', function () {
    config(['seed.team_users' => 'echipa', 'seed.local_is_team' => false]);
    $empty = Artist::findOrCreateByName('Ecou');
    rosterSong('Scenă', ['is_stage' => true]);
    $occupied = Artist::query()->where('name', 'Scenă')->sole();

    $this->delete(route('artists.destroy', $empty))->assertNotFound();
    $this->assertDatabaseHas('artists', ['id' => $empty->id]);
    $this->withServerVariables(['PHP_AUTH_USER' => 'echipa'])->delete(route('artists.destroy', $occupied))
        ->assertSessionHasErrorsIn('deleteArtist', ['delete_artist' => 'Șterge sau mută mai întâi piesele acestui artist.']);
    $this->assertDatabaseHas('artists', ['id' => $occupied->id]);
    $this->delete(route('artists.destroy', $empty))->assertRedirect(route('artists.index'));
    $this->assertDatabaseMissing('artists', ['id' => $empty->id]);
});

it('exposes the artist name supplied to the Studio upload form', function () {
    $this->get(route('studio', ['artist' => 'Șoim & Ecou']))
        ->assertInertia(fn (Assert $page) => $page->component('Studio')->where('prefill_artist', 'Șoim & Ecou'));
    $this->get('/studio?artist[]=invalid')
        ->assertInertia(fn (Assert $page) => $page->where('prefill_artist', ''));
});
