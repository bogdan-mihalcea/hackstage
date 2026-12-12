<?php

use App\Jobs\GenerateBatch;
use App\Jobs\RenderVersion;
use App\Models\Batch;
use App\Models\Footage;
use App\Models\Song;
use App\Models\Variant;
use App\Models\Version;
use App\Songs\BuildPlan;
use App\Songs\LrcParser;
use App\Songs\PickFragments;
use App\Video\RenderPlan;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;

it('creates two fragments and six plans, then records render completion', function () {
    Storage::fake('local');
    Storage::disk('local')->put('demo-song/audio.m4a', 'audio');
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

    Queue::fake();
    (new GenerateBatch($song->id))->handle(app(PickFragments::class), app(BuildPlan::class));

    expect(Batch::query()->count())->toBe(1)
        ->and($song->fresh()->status)->toBe('gata')
        ->and($song->fresh()->batch_id)->toBe(Batch::query()->first()->id)
        ->and(Batch::query()->first()->ai_mode)->toBe('simulat')
        ->and(Batch::query()->first()->fragments)->toHaveCount(2)
        ->and(Variant::query()->count())->toBe(6)
        ->and(Version::query()->count())->toBe(6)
        ->and(Version::query()->where('render_status', 'in_coada')->count())->toBe(6);

    Queue::assertPushedOn('priority', RenderVersion::class);
    Queue::assertPushedOn('default', RenderVersion::class);
    expect(Queue::pushed(RenderVersion::class, fn ($job, $queue) => $queue === 'priority'))->toHaveCount(1)
        ->and(Queue::pushed(RenderVersion::class, fn ($job, $queue) => $queue === 'default'))->toHaveCount(5);

    $engine = Mockery::mock(RenderPlan::class);
    $engine->shouldReceive('run')->times(6)->andReturn([
        'video_path' => '/ignored/output.mp4',
        'poster_path' => '/ignored/output.jpg',
        'render_ms' => 1234,
    ]);

    foreach (Version::query()->orderBy('id')->get() as $version) {
        (new RenderVersion($version->id))->handle($engine);
    }

    expect(Version::query()->where('render_status', 'gata')->count())->toBe(6)
        ->and(Batch::query()->first()->first_clip_ready_at)->not->toBeNull()
        ->and(Batch::query()->first()->ready_at)->not->toBeNull()
        ->and(Version::query()->first()->output_path)->toBe('media/versions/'.Version::query()->first()->id.'.mp4');
});
