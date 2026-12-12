<?php

use App\Ai\Codex\CodexRunner;
use App\Ai\Codex\CodexSchema;
use Illuminate\Support\Facades\Log;

require_once __DIR__.'/CodexTestBinary.php';

it('runs Codex with an empty workspace, explicit environment, stdin, and a schema', function () {
    $fake = new CodexTestBinary('{"summary":"Bună"}');
    config([
        'seed.ai.codex_home' => $fake->directory,
        'seed.ai.codex_model' => 'example-model',
        'seed.ai.codex_reasoning_effort' => 'medium',
        'seed.ai.codex_service_tier' => 'priority',
    ]);
    $schema = CodexSchema::object(['summary' => ['type' => 'string']]);
    putenv('SEED_TEST_PRIVATE=fictiv');

    try {
        expect(app(CodexRunner::class)->run('Cerere de probă', $schema, 3))->toBe(['summary' => 'Bună']);
    } finally {
        putenv('SEED_TEST_PRIVATE');
    }

    $work = $fake->read('work');
    expect($fake->read('prompt'))->toBe('Cerere de probă')
        ->and(json_decode($fake->read('schema'), true))->toBe($schema)
        ->and(explode("\n", trim($fake->read('arguments'))))->toBe([
            'exec', '--skip-git-repo-check', '--ephemeral', '--ignore-user-config', '--json', '-s', 'read-only',
            '-m', 'example-model', '-c', 'model_reasoning_effort=medium', '-c', 'service_tier=priority',
            '--output-schema', dirname($work).'/schema.json', '-o', dirname($work).'/output.json', '-C', $work, '-',
        ])
        ->and(explode("\n", trim($fake->read('environment'))))->toBe([
            $fake->directory, $fake->directory.PATH_SEPARATOR.getenv('PATH'), 'unset',
        ])
        ->and(is_dir(dirname($work)))->toBeFalse();
});

it('returns null, logs a short diagnostic, and cleans up when Codex fails', function (string $action, string $reason, string $answer = '') {
    $fake = new CodexTestBinary($answer, $action);
    $schema = CodexSchema::object(['summary' => ['type' => 'string']]);
    $prompt = "Versul fictiv, privat\nUn alt rând privat";
    Log::spy();
    $start = hrtime(true);

    expect(app(CodexRunner::class)->run($prompt, $schema, 1))->toBeNull()
        ->and((hrtime(true) - $start) / 1e9)->toBeLessThan(3)
        ->and(is_dir(dirname($fake->read('work'))))->toBeFalse();

    Log::shouldHaveReceived('warning')->once()
        ->withArgs(function (string $message, array $context) use ($reason): bool {
            expect($message)->toBe('Codex CLI failed')
                ->and($context['reason'])->toBe($reason)
                ->and($context['stderr_tail'])->not->toContain('privat')
                ->and(strlen($context['stderr_tail']))->toBeLessThanOrEqual(500);

            if ($reason === 'exit code 1') {
                expect($context['stderr_tail'])->toContain('deliberate failure');
            }

            return true;
        });
})->with([
    'exit' => ['cat "$fixture/prompt" >&2; printf "\\ndeliberate failure\\n" >&2; exit 1', 'exit code 1'],
    'timeout' => ['exec sleep 5', 'timeout'],
    'missing output' => ['exit 0', 'missing output'],
    'garbage' => ['printf "{" > "$output"', 'invalid JSON'],
    'valid JSON, wrong shape' => ['cat "$fixture/answer" > "$output"', 'output does not match schema', '{"summary":[]}'],
]);
