<?php

use App\Models\Batch;
use App\Models\Footage;
use App\Models\Song;
use App\Models\Version;
use App\Songs\LrcParser;
use App\Video\RenderPlan;
use Illuminate\Support\Facades\Storage;

function assert_generated_keys_match_fixture(mixed $actual, mixed $fixture): void
{
    if (! is_array($actual) || ! is_array($fixture)) {
        return;
    }

    if (! array_is_list($actual) && ! array_is_list($fixture)) {
        expect(array_keys($actual))->toEqualCanonicalizing(array_keys($fixture));

        foreach ($actual as $key => $value) {
            if (! is_array($value) || ! array_key_exists($key, $fixture)) {
                continue;
            }

            assert_generated_keys_match_fixture($value, $fixture[$key]);
        }

        return;
    }

    if (! array_is_list($actual) || ! array_is_list($fixture) || $fixture === []) {
        return;
    }

    foreach ($actual as $index => $value) {
        if (! is_array($value)) {
            continue;
        }

        $expected = $fixture[$index] ?? $fixture[0];
        if (isset($value['role'])) {
            $matchingRole = collect($fixture)->firstWhere('role', $value['role']);
            if (is_array($matchingRole)) {
                $expected = $matchingRole;
            }
        }

        assert_generated_keys_match_fixture($value, $expected);
    }
}

it('returns a fixture-shaped lot and the same completed batch for a repeated request', function () {
    Storage::fake('local');
    Storage::disk('local')->put('demo-song/audio.m4a', 'placeholder audio');
    $lyrics = app(LrcParser::class)->parse(file_get_contents(database_path('demo/lyrics.lrc')));
    $song = Song::query()->create([
        'title' => 'Drumul de hârtie',
        'artist' => 'Mira de Hârtie',
        'audio_path' => 'demo-song/audio.m4a',
        'duration' => 60,
        'lyrics' => $lyrics,
        'lyrics_source' => 'lrc',
        'status' => 'versuri',
        'is_demo' => true,
    ]);

    foreach (range(1, 8) as $number) {
        $path = "demo-song/footage/{$number}.webp";
        Storage::disk('local')->put($path, 'image');
        Footage::query()->create([
            'song_id' => $song->id,
            'label' => 'Imagine '.$number,
            'path' => $path,
            'origin' => $number === 1 ? 'ai_image' : 'upload',
        ]);
    }

    $engine = $this->mock(RenderPlan::class);
    $engine->shouldReceive('run')->times(6)->andReturn([
        'video_path' => '/ignored/output.mp4',
        'poster_path' => '/ignored/output.jpg',
        'render_ms' => 1234,
    ]);

    $requestId = 'a1b20000-0000-4000-8000-000000000042';
    $first = $this->postJson("/api/songs/{$song->id}/generate", ['request_id' => $requestId])
        ->assertOk()
        ->assertJsonPath('status', 'gata')
        ->assertJsonPath('request_id', $requestId);
    $repeat = $this->postJson("/api/songs/{$song->id}/generate", ['request_id' => $requestId])
        ->assertOk();

    expect($repeat->json())->toBe($first->json())
        ->and(Batch::query()->count())->toBe(1)
        ->and(Version::query()->where('render_status', 'gata')->count())->toBe(6);

    $lot = $this->getJson("/api/songs/{$song->id}/lot")->assertOk()->json();
    $fixture = json_decode(
        file_get_contents(dirname(base_path()).'/app/src/fixtures/lot-half-rendered.json'),
        true,
        flags: JSON_THROW_ON_ERROR,
    );

    assert_generated_keys_match_fixture($lot, $fixture);
    expect($lot['fragments'])->toHaveCount(2)
        ->and($lot['variants'])->toHaveCount(6)
        ->and(array_column($lot['variants'], 'format'))->toBe(['pov', 'mesaj', 'tranzitie', 'pov', 'mesaj', 'tranzitie'])
        ->and(collect($lot['variants'])->pluck('format')->unique()->sort()->values()->all())->toBe(['mesaj', 'pov', 'tranzitie'])
        ->and($lot['variants'][0]['versions'][0]['video_url'])->toBeNull()
        ->and($lot['variants'][0]['versions'][0]['poster_url'])->toBeNull();
});
