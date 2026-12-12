<?php

use App\Ai\ChoosesFragments;
use App\Jobs\GenerateBatch;
use App\Models\Batch;
use App\Models\Fragment;
use App\Models\Song;
use App\Models\Version;
use App\Songs\PickFragments;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Queue;

function fragmentChoiceSong(int $footageCount = 5): Song
{
    $lyrics = [];
    $start = 0;
    foreach ([3, 6, 10, 13, 16, 20, 24, 28, 32, 49, 51] as $index => $end) {
        $number = $index + 1;
        $lyrics[] = [
            'id' => 'L'.$number,
            'start' => $start,
            'end' => $end,
            'text' => 'Versul '.$number.'.',
            'section' => $number >= 6 && $number <= 9 ? 'refren' : 'strofa',
        ];
        $start = $end;
    }

    $song = Song::query()->create([
        'title' => 'Piesă fictivă',
        'artist' => 'Artist fictiv',
        'audio_path' => 'test/audio.m4a',
        'duration' => 51,
        'lyrics' => $lyrics,
        'lyrics_source' => 'lrc',
        'status' => 'versuri',
    ]);

    for ($number = 1; $number <= $footageCount; $number++) {
        $song->footages()->create([
            'label' => 'Imagine '.$number,
            'path' => "test/{$number}.mp4",
            'origin' => 'upload',
            'duration' => $number === 1 ? null : 8.5,
        ]);
    }

    return $song;
}

function bindFragmentChooser(Closure $choose): void
{
    app()->instance(ChoosesFragments::class, new class($choose) implements ChoosesFragments
    {
        public function __construct(private Closure $callback) {}

        public function choose(array $lyrics, array $footages): ?array
        {
            return ($this->callback)($lyrics, $footages);
        }
    });
}

function generateFragmentChoiceBatch(Song $song): Batch
{
    Queue::fake();
    app()->call([new GenerateBatch($song->id), 'handle']);

    expect($song->refresh()->status)->toBe('gata');

    return $song->batch()->sole();
}

function fragmentChoicePlans(Fragment $fragment): Collection
{
    return Version::query()->whereIn('variant_id', $fragment->variants()->pluck('id'))
        ->get()->pluck('plan')->keyBy('format');
}

it('uses the chooser content for both fragments and keeps plan timing in code', function () {
    $song = fragmentChoiceSong();
    $footages = $song->footages()->orderBy('id')->get();
    [$first, $second, $third, $fourth, $fifth] = $footages->modelKeys();
    $verse = [
        'kind' => 'vers',
        'line_ids' => ['L2', 'L3', 'L4'],
        'reason' => 'Este un vers pe care l-ai trimite. Această propoziție se taie.',
        'fan_prompt' => 'Filmează o cheie de pe birou.',
        'pov_text' => 'POV: cauți drumul spre casă',
        'message_text' => 'MI-AI LIPSIT.',
        'shots_pov' => [$fifth, $fourth, $third, $second],
        'shots_mesaj' => [$second, $fifth],
        'shots_tranzitie' => [$third, $first],
    ];
    $chorus = [
        ...$verse,
        'kind' => 'refren',
        'line_ids' => ['L6', 'L7'],
        'reason' => 'Refrenul schimbă ritmul.',
        'fan_prompt' => 'Filmează o lumină de la fereastră.',
        'pov_text' => 'POV: se aprinde lumina',
        'message_text' => 'TE AȘTEPT.',
        'shots_pov' => [$fourth, $fifth, $second, $third],
    ];

    $calls = [];
    bindFragmentChooser(function (array $lyrics, array $footages) use ($verse, $chorus, &$calls): array {
        $calls[] = [$lyrics, $footages];

        return ['fragments' => [$chorus, $verse, ['kind' => 'extra']]];
    });

    $batch = generateFragmentChoiceBatch($song);
    $fragments = $batch->fragments()->orderBy('position')->get();

    expect($calls)->toBe([[
        $song->lyrics,
        $footages->map(fn ($footage) => $footage->only(['id', 'label', 'duration']))->all(),
    ]])->and($batch->ai_mode)->toBe('claude')
        ->and($fragments->pluck('kind')->all())->toBe(['vers', 'refren'])
        ->and($fragments->pluck('author')->all())->toBe(['ai', 'ai'])
        ->and($fragments->pluck('line_ids')->all())->toBe([['L2', 'L3', 'L4'], ['L5', 'L6', 'L7']])
        ->and($fragments->pluck('start')->all())->toBe([3.0, 13.0])
        ->and($fragments->pluck('end')->all())->toBe([13.0, 24.0])
        ->and($fragments->pluck('reason')->all())->toBe(['Este un vers pe care l-ai trimite.', $chorus['reason']])
        ->and($fragments->pluck('fan_prompt')->all())->toBe([$verse['fan_prompt'], $chorus['fan_prompt']]);

    foreach ([$verse, $chorus] as $index => $choice) {
        $fragment = $fragments[$index];
        $plans = fragmentChoicePlans($fragment);

        expect($plans->keys()->sort()->values()->all())->toBe(['mesaj', 'pov', 'tranzitie'])
            ->and($plans['pov']['texts'][0]['text'])->toBe($choice['pov_text'])
            ->and($plans['mesaj']['texts'][0]['text'])->toBe($index === 0 ? 'mi-ai lipsit' : 'te aștept');

        foreach ($plans as $format => $plan) {
            expect(array_column($plan['shots'], 'footage_id'))->toBe($choice['shots_'.$format])
                ->and(array_column($plan['lyrics'], 'id'))->toBe($fragment->line_ids);

            $cursor = 0.0;
            foreach ($plan['shots'] as $shot) {
                expect((float) $shot['start'])->toBe($cursor)
                    ->and($shot['duration'])->toBeGreaterThan(0);
                $cursor = round($cursor + $shot['duration'], 2);
            }
            expect($cursor)->toBe((float) $plan['duration']);
            foreach ($plan['lyrics'] as $lyric) {
                expect($lyric['start'])->toBeGreaterThanOrEqual(0)
                    ->and($lyric['end'])->toBeGreaterThan($lyric['start'])
                    ->and($lyric['end'])->toBeLessThanOrEqual($plan['duration']);
            }
        }
    }
});

it('uses a rule-based batch when the chooser has no valid selection', function (mixed $answer) {
    $song = fragmentChoiceSong();
    $expected = app(PickFragments::class)->pick($song);
    bindFragmentChooser(function () use ($answer): ?array {
        if ($answer instanceof Throwable) {
            throw $answer;
        }

        return $answer;
    });

    $batch = generateFragmentChoiceBatch($song);
    $fragments = $batch->fragments()->orderBy('position')->get();

    expect($batch->ai_mode)->toBe('simulat')
        ->and($fragments->map(fn (Fragment $fragment) => $fragment->only(array_keys($expected[0])))->all())->toBe($expected)
        ->and(Version::query()->count())->toBe(6);
})->with(function () {
    $verse = ['kind' => 'vers', 'line_ids' => ['L2', 'L3']];
    $chorus = ['kind' => 'refren', 'line_ids' => ['L6', 'L7']];

    yield 'no answer' => [null];
    yield 'provider exception' => [new RuntimeException('Fictional provider timeout')];
    yield 'missing fragment list' => [[]];
    yield 'only one fragment' => [['fragments' => [$verse]]];
    yield 'malformed fragment' => [['fragments' => [new stdClass, $chorus]]];
    yield 'missing line list' => [['fragments' => [['kind' => 'vers'], $chorus]]];
    yield 'unknown kind' => [['fragments' => [[...$verse, 'kind' => 'strofa'], $chorus]]];
    yield 'same kind' => [['fragments' => [$verse, [...$chorus, 'kind' => 'vers']]]];
    yield 'unknown lyric ids' => [['fragments' => [[...$verse, 'line_ids' => ['missing']], $chorus]]];
    yield 'non-consecutive lines' => [['fragments' => [[...$verse, 'line_ids' => ['L2', 'L4']], $chorus]]];
    yield 'out-of-order lines' => [['fragments' => [[...$verse, 'line_ids' => ['L3', 'L2']], $chorus]]];
    yield 'duplicate line' => [['fragments' => [[...$verse, 'line_ids' => ['L2', 'L2']], $chorus]]];
    yield 'overlapping selections' => [['fragments' => [[...$verse, 'line_ids' => ['L5', 'L6']], $chorus]]];
    yield 'first line longer than 15 seconds' => [['fragments' => [[...$verse, 'line_ids' => ['L10']], $chorus]]];
    yield 'end of song shorter than seven seconds' => [['fragments' => [[...$verse, 'line_ids' => ['L11']], $chorus]]];
});

it('keeps the chosen chorus without its lead-in when the verse ends right before it', function () {
    $song = fragmentChoiceSong();
    bindFragmentChooser(fn (): array => ['fragments' => [
        ['kind' => 'vers', 'line_ids' => ['L3', 'L4', 'L5']],
        ['kind' => 'refren', 'line_ids' => ['L6', 'L7']],
    ]]);

    $batch = generateFragmentChoiceBatch($song);
    $lyrics = collect($song->lyrics)->keyBy('id');
    $verse = $batch->fragments()->where('kind', 'vers')->sole();
    $chorus = $batch->fragments()->where('kind', 'refren')->sole();

    expect($batch->ai_mode)->not->toBe('simulat')
        ->and((float) $chorus->start)->toBe((float) $lyrics['L6']['start'])
        ->and((float) $verse->end)->toBeLessThanOrEqual((float) $chorus->start);
});

it('fits short and long selections, trims text, and fills missing or foreign footage', function () {
    $song = fragmentChoiceSong();
    [$first, $second, $third, $fourth, $fifth] = $song->footages()->orderBy('id')->get()->modelKeys();
    $foreign = fragmentChoiceSong(1)->footages()->sole()->id;

    bindFragmentChooser(fn () => ['fragments' => [
        [
            'kind' => 'vers',
            'line_ids' => ['unknown', 'L3'],
            'reason' => str_repeat('ă', 205).'.',
            'fan_prompt' => str_repeat('ș', 65),
            'pov_text' => str_repeat('î', 60),
            'message_text' => str_repeat('Ț', 89).'. Text suplimentar.',
            'shots_pov' => [$foreign, $fifth, $fifth],
            'shots_mesaj' => [$foreign],
        ],
        [
            'kind' => 'refren',
            'line_ids' => ['L6', 'L7', 'L8', 'L9'],
            'reason' => '   ',
            'pov_text' => 'pov: ',
            'message_text' => '...',
        ],
    ]]);

    $batch = generateFragmentChoiceBatch($song);
    [$verse, $chorus] = $batch->fragments()->orderBy('position')->get()->all();
    $versePlans = fragmentChoicePlans($verse);
    $chorusPlans = fragmentChoicePlans($chorus);
    $ruleChorus = app(PickFragments::class)->pick($song)[1];

    expect($batch->ai_mode)->toBe('claude')
        ->and($verse->line_ids)->toBe(['L3', 'L4'])
        ->and($versePlans['pov']['duration'])->toEqual(7)
        ->and($chorus->line_ids)->toBe(['L5', 'L6', 'L7', 'L8'])
        ->and($chorusPlans['pov']['duration'])->toEqual(15)
        ->and($verse->reason)->toBe(str_repeat('ă', 200))
        ->and($verse->fan_prompt)->toBe(str_repeat('ș', 60))
        ->and($versePlans['pov']['texts'][0]['text'])->toBe('POV: '.str_repeat('î', 55))
        ->and($versePlans['mesaj']['texts'][0]['text'])->toBe(str_repeat('ț', 89))
        ->and(array_column($versePlans['pov']['shots'], 'footage_id'))->toBe([$fifth, $first, $second])
        ->and(array_column($versePlans['mesaj']['shots'], 'footage_id'))->toBe([$third, $fourth])
        ->and($chorus->reason)->toBe($ruleChorus['reason'])
        ->and($chorus->fan_prompt)->toBe($ruleChorus['fan_prompt'])
        ->and($chorusPlans['pov']['texts'][0]['text'])->toBe('POV: Versul 5.')
        ->and($chorusPlans['mesaj']['texts'][0]['text'])->toBe('versul 5');
});
