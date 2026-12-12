<?php

use App\Jobs\GenerateBatch;
use App\Jobs\PrepareSong;
use App\Jobs\RenderVersion;
use App\Models\Song;
use App\Models\Version;
use App\Songs\ExpireStaleWork;
use App\Video\RenderFailed;
use App\Video\RenderPlan;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;

function recoverySong(array $attributes = []): Song
{
    return Song::query()->create([
        'title' => 'Piesă fictivă',
        'artist' => 'Artist fictiv',
        'audio_path' => 'test/audio.m4a',
        'status' => 'gata',
        ...$attributes,
    ]);
}

function recoveryBatch(Song $song): array
{
    $batch = $song->batches()->create(['number' => 1, 'ai_mode' => 'simulat', 'started_at' => now()]);
    $song->update(['batch_id' => $batch->id]);
    $versions = [];

    foreach (['vers', 'refren'] as $index => $kind) {
        $fragment = $batch->fragments()->create([
            'song_id' => $song->id,
            'position' => $index + 1,
            'author' => 'simulat',
            'kind' => $kind,
            'start' => $index * 8,
            'end' => ($index + 1) * 8,
            'line_ids' => [],
            'reason' => 'Fragment de test.',
            'fan_prompt' => 'Filmează la apus.',
        ]);
        foreach (['pov', 'mesaj', 'tranzitie'] as $format) {
            $variant = $fragment->variants()->create(['song_id' => $song->id, 'format' => $format]);
            $versions[] = $variant->versions()->create([
                'number' => 1, 'author' => 'ai', 'plan' => [], 'render_status' => 'gata',
            ]);
        }
    }

    return [$batch, $versions];
}

it('records a render exception and finalizes a batch containing a failed version', function () {
    $song = recoverySong();
    [$batch, [$version]] = recoveryBatch($song);
    $version->update(['render_status' => 'in_coada']);
    Storage::fake('local')->put($song->audio_path, 'audio');
    $engine = $this->mock(RenderPlan::class);
    $engine->shouldReceive('run')->once()->andThrow(new RenderFailed(' '));

    app()->call([new RenderVersion($version->id), 'handle']);

    expect($version->fresh()->render_status)->toBe('eroare')
        ->and($version->fresh()->error)->toBe(Version::RENDER_ERROR)
        ->and($batch->fresh()->ready_at)->not->toBeNull();
    $this->getJson("/api/songs/{$song->id}/lot")->assertOk()
        ->assertJsonPath('variants.0.versions.0.render_status', 'eroare')
        ->assertJsonPath('variants.0.versions.0.message', Version::RENDER_ERROR);
});

it('records a batch exception with a repeatable Romanian response', function () {
    $song = recoverySong(['status' => 'versuri']);
    $url = "/api/songs/{$song->id}/generate";
    $body = ['request_id' => (string) Str::uuid()];
    $message = 'Nu am găsit un refren marcat în versurile piesei.';

    $this->postJson($url, $body)->assertStatus(500)->assertExactJson(['message' => $message]);
    $this->postJson($url, $body)->assertStatus(500)->assertExactJson(['message' => $message]);
    expect($song->fresh()->status)->toBe('eroare')->and($song->fresh()->error)->toBe($message);
});

it('finalizes pending work from the queue failure handlers', function () {
    $preparing = recoverySong(['status' => 'pregatire', 'prep_step' => 'import']);
    $generating = recoverySong(['status' => 'analiza']);
    [$batch, [$version]] = recoveryBatch(recoverySong());
    $version->update(['render_status' => 'randare']);

    (new PrepareSong($preparing->id))->failed(null);
    (new GenerateBatch($generating->id))->failed(null);
    (new RenderVersion($version->id))->failed(null);

    expect($preparing->fresh()->status)->toBe('eroare')
        ->and($preparing->fresh()->error)->toBe('Nu am putut termina pregătirea piesei. Încarcă piesa din nou.')
        ->and($generating->fresh()->status)->toBe('eroare')
        ->and($generating->fresh()->error)->toBe('Nu am putut pregăti lotul. Încearcă din nou.')
        ->and($version->fresh()->render_status)->toBe('eroare')
        ->and($version->fresh()->error)->toBe(Version::RENDER_ERROR)
        ->and($batch->fresh()->ready_at)->not->toBeNull();
});

it('expires only outdated work through :dataset', function (string $entryPoint) {
    $this->freezeTime();
    config(['seed.stale_minutes' => 10]);
    $old = now()->subMinutes(11);
    $boundary = now()->subMinutes(10);

    $staleSong = recoverySong();
    [$staleBatch, [$staleQueued, $staleRendering, $legacyError]] = recoveryBatch($staleSong);
    $staleSong->update(['status' => 'analiza', 'updated_at' => $old]);
    $staleQueued->update(['render_status' => 'in_coada', 'updated_at' => $old]);
    $staleRendering->update(['render_status' => 'randare', 'updated_at' => $old]);
    $legacyError->update(['render_status' => 'eroare', 'error' => null]);
    $stalePreparation = recoverySong(['status' => 'pregatire', 'prep_step' => 'import', 'updated_at' => $old]);
    $queuedPreparation = recoverySong(['status' => 'nou', 'updated_at' => $old]);

    $freshSong = recoverySong();
    [$freshBatch, [$freshQueued, $freshRendering]] = recoveryBatch($freshSong);
    $freshSong->update(['status' => 'analiza', 'updated_at' => $boundary]);
    $freshQueued->update(['render_status' => 'in_coada', 'updated_at' => $boundary]);
    $freshRendering->update(['render_status' => 'randare']);
    $freshPreparation = recoverySong(['status' => 'pregatire', 'updated_at' => $boundary]);

    if ($entryPoint === 'command') {
        $this->artisan('seed:expire-stale')->assertSuccessful();
    } elseif ($entryPoint === 'index') {
        $this->getJson('/api/songs')->assertOk()->assertJsonPath('songs.0.status', 'eroare');
    } elseif ($entryPoint === 'lot') {
        $this->getJson("/api/songs/{$staleSong->id}/lot")->assertOk()
            ->assertJsonPath('song.status', 'eroare')
            ->assertJsonPath('variants.0.versions.0.message', ExpireStaleWork::RENDER_ERROR)
            ->assertJsonPath('variants.1.versions.0.message', ExpireStaleWork::RENDER_ERROR)
            ->assertJsonPath('variants.2.versions.0.message', Version::RENDER_ERROR);
        foreach ([$stalePreparation, $queuedPreparation, $freshSong, $freshPreparation] as $song) {
            $this->getJson("/api/songs/{$song->id}/lot")->assertOk();
        }
    } else {
        foreach ([$staleSong, $stalePreparation, $queuedPreparation] as $song) {
            $this->get("/songs/{$song->id}")->assertInertia(fn (Assert $page) => $page
                ->where('song.status', 'eroare')->where('song.error', ExpireStaleWork::SONG_ERROR));
        }
        foreach ([$freshSong, $freshPreparation] as $song) {
            $this->get("/songs/{$song->id}")->assertOk();
        }
    }

    foreach ([$staleSong, $stalePreparation, $queuedPreparation] as $song) {
        expect($song->fresh()->status)->toBe('eroare')
            ->and($song->fresh()->error)->toBe(ExpireStaleWork::SONG_ERROR);
    }
    foreach ([$staleQueued, $staleRendering] as $version) {
        expect($version->fresh()->render_status)->toBe('eroare')
            ->and($version->fresh()->error)->toBe(ExpireStaleWork::RENDER_ERROR);
    }
    expect($staleBatch->fresh()->ready_at)->not->toBeNull()
        ->and($freshBatch->fresh()->ready_at)->toBeNull()
        ->and($freshQueued->fresh()->render_status)->toBe('in_coada')
        ->and($freshRendering->fresh()->render_status)->toBe('randare')
        ->and($freshSong->fresh()->status)->toBe('analiza')
        ->and($freshPreparation->fresh()->status)->toBe('pregatire');
})->with(['lot', 'command', 'index', 'studio song page']);

it('preserves an expired response when a batch job returns late', function () {
    Queue::fake();
    $this->freezeTime();
    $song = recoverySong(['status' => 'versuri']);
    $url = "/api/songs/{$song->id}/generate";
    $body = ['request_id' => (string) Str::uuid()];
    $this->postJson($url, $body)->assertOk()->assertJsonPath('status', 'in_lucru');

    $this->travel(11)->minutes();
    $this->getJson("/api/songs/{$song->id}/lot")->assertOk()->assertJsonPath('song.status', 'eroare');
    $this->postJson($url, $body)->assertStatus(500)->assertExactJson(['message' => ExpireStaleWork::SONG_ERROR]);

    $job = Queue::pushed(GenerateBatch::class)->sole();
    app()->call([$job, 'handle']);

    expect($song->fresh()->status)->toBe('eroare')
        ->and($song->batches()->count())->toBe(0);
    $this->postJson($url, $body)->assertStatus(500)->assertExactJson(['message' => ExpireStaleWork::SONG_ERROR]);
});

it('leaves stale stage work untouched when an evaluator polls', function () {
    config(['seed.team_users' => 'echipa']);
    $this->withHeaders(['Authorization' => 'Basic '.base64_encode('demo:x')]);
    $stage = recoverySong(['is_stage' => true]);
    [$batch, [$version]] = recoveryBatch($stage);
    $stage->update(['status' => 'analiza', 'updated_at' => now()->subMinutes(11)]);
    $version->update(['render_status' => 'in_coada', 'updated_at' => now()->subMinutes(11)]);

    $this->getJson('/api/songs')->assertOk()->assertExactJson(['songs' => []]);
    $this->getJson("/api/songs/{$stage->id}/lot")->assertNotFound();

    expect($stage->fresh()->status)->toBe('analiza')
        ->and($version->fresh()->render_status)->toBe('in_coada')
        ->and($batch->fresh()->ready_at)->toBeNull();
});
