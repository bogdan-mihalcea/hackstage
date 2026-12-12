<?php

use App\Ai\ChoosesFragments;
use App\Ai\Codex\CodexChoosesFragments;
use App\Ai\Codex\CodexInterpretsCorrection;
use App\Ai\Codex\CodexRunner;
use App\Ai\InterpretsCorrection;
use App\Corrections\CorrectVariant;
use App\Jobs\GenerateBatch;
use App\Jobs\RenderVersion;
use App\Models\Song;
use App\Models\Version;
use App\Providers\AiServiceProvider;
use Illuminate\Support\Facades\Queue;

it('binds both AI contracts only for the Codex driver', function () {
    foreach ([null, 'unrecognized'] as $driver) {
        config(['seed.ai.driver' => $driver]);
        (new AiServiceProvider(app()))->register();

        expect(app()->bound(ChoosesFragments::class))->toBeFalse()
            ->and(app()->bound(InterpretsCorrection::class))->toBeFalse();
    }

    config(['seed.ai.driver' => 'codex']);
    (new AiServiceProvider(app()))->register();

    expect(app(ChoosesFragments::class))->toBeInstanceOf(CodexChoosesFragments::class)
        ->and(app(InterpretsCorrection::class))->toBeInstanceOf(CodexInterpretsCorrection::class);
});

it('records the configured AI mode for a batch, a corrected version, and a rejection', function () {
    config(['seed.ai.driver' => 'codex', 'seed.ai.mode' => 'codex-test']);
    (new AiServiceProvider(app()))->register();
    Queue::fake();

    $song = Song::query()->create([
        'title' => 'Lumină la geam',
        'artist' => 'Artist fictiv',
        'audio_path' => 'test/piesa.m4a',
        'duration' => 20,
        'lyrics' => array_map(fn (int $number) => [
            'id' => 'L'.$number,
            'section' => $number < 4 ? 'strofa' : 'refren',
            'start' => ($number - 1) * 4,
            'end' => $number * 4,
            'text' => 'Rândul '.$number,
        ], range(1, 5)),
    ]);
    $footages = $song->footages()->createMany(array_map(fn (int $number) => [
        'label' => 'Imaginea '.$number,
        'path' => "test/{$number}.mp4",
        'duration' => 5,
        'origin' => 'upload',
    ], range(1, 3)))->modelKeys();
    $verse = [
        'kind' => 'vers',
        'line_ids' => ['L1', 'L2'],
        'reason' => 'Se potrivește cu începutul.',
        'fan_prompt' => 'Filmează fereastra',
        'pov_text' => 'POV: privești pe geam',
        'message_text' => 'mai stai puțin',
        'shots_pov' => $footages,
        'shots_mesaj' => array_slice($footages, 0, 2),
        'shots_tranzitie' => array_slice($footages, 1, 2),
    ];
    $runner = new class extends CodexRunner
    {
        public array $answer;

        public array $timeouts = [];

        public function run(string $prompt, array $schema, int $timeoutSeconds): ?array
        {
            $this->timeouts[] = $timeoutSeconds;

            return $this->answer;
        }
    };
    app()->instance(CodexRunner::class, $runner);
    $runner->answer = ['fragments' => [$verse, [...$verse, 'kind' => 'refren', 'line_ids' => ['L4', 'L5']]]];
    app()->call([new GenerateBatch($song->id), 'handle']);

    expect($song->refresh()->batch->ai_mode)->toBe('codex-test');

    $variant = $song->variants()->where('format', 'pov')->orderBy('id')->firstOrFail();
    $base = $variant->versions()->sole();
    $lyric = collect($base->plan['texts'])->firstWhere('role', 'vers');
    $runner->answer = [
        'summary' => 'Am înțeles că vrei versurile sus.',
        'ops' => [[
            'op' => 'set_position', 'text_id' => $lyric['id'], 'position' => 'sus',
            'shot_id' => null, 'footage_id' => null, 'a' => null, 'b' => null, 'text' => null,
        ]],
        'unsupported' => null,
    ];
    $correct = app(CorrectVariant::class);
    $result = $correct->run($variant, $base->id, 'urcă versurile');
    $version = Version::query()->findOrFail($result['version_id']);

    expect($version->changes['mode'])->toBe('codex-test')
        ->and(collect($version->plan['texts'])->where('role', 'vers')->pluck('position')->unique()->all())->toBe(['sus']);
    Queue::assertPushedOn('priority', RenderVersion::class, fn (RenderVersion $job) => $job->versionId === $version->id);

    $runner->answer = ['summary' => 'Am înțeles că vrei altă piesă.', 'ops' => [], 'unsupported' => 'Piesa rămâne fixă.'];
    $result = $correct->run($variant, $base->id, 'schimbă piesa');

    expect($result['version_id'])->toBeNull()
        ->and($result['rejected']['mode'])->toBe('codex-test')
        ->and($runner->timeouts)->toBe([60, 20, 20]);
});
