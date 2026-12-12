<?php

use App\Jobs\GenerateBatch;
use App\Models\Footage;
use App\Models\Song;
use App\Songs\LoadDemoSong;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;

it('loads the placeholder demo song without running FFmpeg in tests', function () {
    Storage::fake('local');
    Storage::disk('local')->put('demo-song/placeholder-audio.m4a', 'placeholder audio');
    Process::fake(fn () => Process::result('60.000000'));
    Queue::fake();

    $song = app(LoadDemoSong::class)->load(fresh: true);

    expect($song->title)->toBe('Drumul de hârtie')
        ->and($song->artist)->toBe('Mira de Hârtie')
        ->and($song->duration)->toBe(60.0)
        ->and($song->status)->toBe('analiza')
        ->and($song->is_demo)->toBeTrue()
        ->and($song->is_stage)->toBeFalse()
        ->and($song->lyrics_source)->toBe('lrc')
        ->and(count($song->lyrics))->toBe(18)
        ->and(Footage::query()->where('song_id', $song->id)->count())->toBe(8)
        ->and(Footage::query()->where('song_id', $song->id)->where('origin', 'ai_image')->count())->toBe(8);

    app(LoadDemoSong::class)->load();
    Queue::assertPushed(GenerateBatch::class, 1);
    Queue::assertPushedOn('priority', GenerateBatch::class);
});

it('seeds and recreates the stage copy without touching the regular demo song', function () {
    Storage::fake('local')->put('demo-song/placeholder-audio.m4a', 'placeholder audio');
    Process::fake(fn () => Process::result('60.000000'));
    Queue::fake();

    $this->artisan('seed:demo-song')->assertSuccessful();
    $regular = Song::query()->sole();
    $regular->update(['status' => 'versuri', 'lyrics' => [['id' => 'L1', 'text' => 'Corectură din repetiție']]]);
    $original = $regular->getAttributes();

    $this->artisan('seed:demo-song', ['--stage' => true])->assertSuccessful();
    $stage = Song::query()->where('is_stage', true)->sole();
    expect($stage->is_demo)->toBeFalse()
        ->and($stage->title)->toBe($regular->title)
        ->and($stage->artist)->toBe($regular->artist)
        ->and($stage->audio_path)->toBe($regular->audio_path)
        ->and($stage->status)->toBe('analiza')
        ->and($stage->footages()->count())->toBe(8)
        ->and($regular->fresh()->getAttributes())->toBe($original);
    Queue::assertPushedOn('priority', GenerateBatch::class, fn (GenerateBatch $job) => $job->songId === $stage->id);

    $this->artisan('seed:demo-song', ['--stage' => true])->assertSuccessful();
    Queue::assertPushed(GenerateBatch::class, 2);

    $this->artisan('seed:demo-song', ['--stage' => true, '--fresh' => true])->assertSuccessful();
    $replacement = Song::query()->where('is_stage', true)->sole();
    expect(Song::query()->count())->toBe(2)
        ->and($stage->fresh())->toBeNull()
        ->and($replacement->id)->not->toBe($stage->id)
        ->and($replacement->is_demo)->toBeFalse()
        ->and($regular->fresh()->getAttributes())->toBe($original);
    Queue::assertPushedOn('priority', GenerateBatch::class, fn (GenerateBatch $job) => $job->songId === $replacement->id);
});
