<?php

use App\Models\Batch;
use App\Models\Footage;
use App\Models\Fragment;
use App\Models\Song;
use App\Songs\BuildPlan;

it('builds the three edit formats with clip-relative lyric timing', function () {
    $song = Song::query()->create([
        'title' => 'Piesă fictivă',
        'artist' => 'Artist fictiv',
        'audio_path' => 'demo-song/audio.m4a',
        'duration' => 60,
        'lyrics' => [
            [
                'id' => 'L1',
                'start' => 0,
                'end' => 3.8,
                'text' => 'Toată gașca-n mașină, geamurile jos',
                'section' => 'strofa',
                'words' => [['Toată', 0], ['gașca-n', 0.4], ['mașină,', 0.9], ['geamurile', 1.6], ['jos', 2.3]],
            ],
            [
                'id' => 'L2',
                'start' => 4.1,
                'end' => 6,
                'text' => 'Ne prinde seara printre lumini',
                'section' => 'strofa',
                'words' => [['Ne', 4.1], ['prinde', 4.4], ['seara', 4.8], ['printre', 5.2], ['lumini', 5.6]],
            ],
            [
                'id' => 'L3',
                'start' => 6.2,
                'end' => 8,
                'text' => 'Drumul ne duce mai departe',
                'section' => 'refren',
                'words' => [['Drumul', 6.2], ['ne', 6.7], ['duce', 6.9], ['mai', 7.3], ['departe', 7.5]],
            ],
        ],
        'lyrics_source' => 'lrc',
        'status' => 'gata',
    ]);
    $batch = Batch::query()->create([
        'song_id' => $song->id,
        'number' => 1,
        'ai_mode' => 'simulat',
        'started_at' => now(),
    ]);
    $footages = collect(range(1, 8))->map(function (int $number) use ($song) {
        return Footage::query()->create([
            'song_id' => $song->id,
            'label' => 'Imagine '.$number,
            'path' => 'demo-song/'.$number.'.webp',
            'origin' => $number === 1 ? 'ai_image' : 'upload',
        ]);
    });
    $fragment = Fragment::query()->create([
        'batch_id' => $batch->id,
        'song_id' => $song->id,
        'position' => 1,
        'author' => 'simulat',
        'kind' => 'vers',
        'start' => 0,
        'end' => 8,
        'line_ids' => ['L1', 'L2', 'L3'],
        'reason' => 'Fragment ales pe reguli.',
        'fan_prompt' => 'Filmează un obiect care îți amintește de piesă.',
    ]);

    $plans = collect(['pov', 'mesaj', 'tranzitie'])
        ->mapWithKeys(fn (string $format) => [$format => app(BuildPlan::class)->build($fragment, $format)]);

    expect($plans->get('pov'))->toHaveKeys(['format', 'fragment', 'duration', 'accent', 'ai_label', 'shots', 'texts', 'lyrics'])
        ->and($plans->get('pov')['shots'])->toHaveCount(3)
        ->and($plans->get('pov')['texts'][0]['role'])->toBe('pov')
        ->and($plans->get('pov')['lyrics'][0]['start'])->toBe(0.0)
        ->and($plans->get('pov')['lyrics'][1]['words'][0])->toBe(['Ne', 4.1])
        ->and($plans->get('mesaj')['shots'])->toHaveCount(2)
        ->and($plans->get('mesaj')['texts'])->toHaveCount(1)
        ->and($plans->get('mesaj')['texts'][0]['role'])->toBe('mesaj')
        ->and($plans->get('mesaj')['texts'][0]['text'])->not->toEndWith('.')
        ->and($plans->get('tranzitie')['shots'])->toHaveCount(2)
        ->and($plans->get('tranzitie')['texts'][0]['position'])->toBe('jos')
        ->and($plans->get('pov')['ai_label'])->toBe('Conține imagini generate cu AI')
        ->and($plans->get('pov')['shots'][0]['footage_id'])->not->toBe($plans->get('mesaj')['shots'][0]['footage_id']);
});
