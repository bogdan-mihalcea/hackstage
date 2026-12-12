<?php

use App\Jobs\GenerateBatch;
use App\Models\Footage;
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
