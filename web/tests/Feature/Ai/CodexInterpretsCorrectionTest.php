<?php

use App\Ai\Codex\CodexInterpretsCorrection;

require_once __DIR__.'/CodexTestBinary.php';

function codexCorrectionAnswer(array $operations): array
{
    $nullable = array_fill_keys(['shot_id', 'footage_id', 'a', 'b', 'text_id', 'text', 'position'], null);

    return [
        'summary' => 'Am înțeles că vrei ochelarii la început și versurile sus.',
        'ops' => array_map(fn (array $operation) => $operation + $nullable, $operations),
        'unsupported' => null,
    ];
}

it('sends the visible montage and quoted instruction and strips unused operation fields', function () {
    $operations = [
        ['op' => 'replace_footage', 'shot_id' => 'c1', 'footage_id' => 12],
        ['op' => 'swap_shots', 'a' => 'c1', 'b' => 'c2'],
        ['op' => 'set_text', 'text_id' => 't1', 'text' => 'POV: privești pe geam'],
        ['op' => 'set_position', 'text_id' => 't2', 'position' => 'sus'],
        ['op' => 'remove_text', 'text_id' => 't1'],
    ];
    $answer = codexCorrectionAnswer($operations);
    $fake = new CodexTestBinary(json_encode($answer, JSON_THROW_ON_ERROR));
    $plan = [
        'audio_path' => '/Users/fictiv/piesa.m4a',
        'shots' => [[
            'id' => 'c1', 'start' => 1.5, 'duration' => 2.5, 'footage_id' => 11, 'label' => 'fereastra',
            'path' => 'storage/private/fereastra.mp4',
        ]],
        'texts' => [[
            'id' => 't2', 'start' => 0, 'end' => 3, 'role' => 'vers', 'position' => 'jos', 'text' => 'Privesc pe geam',
        ]],
    ];
    $footages = [['id' => 12, 'label' => 'ochelarii', 'path' => '/Users/fictiv/ochelarii.mp4']];
    $instruction = 'pune ochelarii la început și urcă versurile';

    expect(app(CodexInterpretsCorrection::class)->interpret($plan, $footages, $instruction))
        ->toBe([...$answer, 'ops' => $operations])
        ->and($fake->read('prompt'))
        ->toContain('c1 [1.5–4 s]: imaginea 11 — fereastra', 't2 [vers, jos, 0–3 s]: Privesc pe geam', '12: ochelarii')
        ->toContain('Cererea artistului: "'.$instruction.'"')
        ->not->toContain('/Users/', 'storage/');
});

it('falls back when the operation has the wrong fields', function (array $operation) {
    $fake = new CodexTestBinary(json_encode(codexCorrectionAnswer([$operation]), JSON_THROW_ON_ERROR));

    expect(app(CodexInterpretsCorrection::class)->interpret([], [], 'urcă versurile'))->toBeNull();
})->with([
    'missing a required field' => [['op' => 'set_position', 'text_id' => 't2']],
    'extra non-null field' => [['op' => 'set_position', 'text_id' => 't2', 'position' => 'sus', 'shot_id' => 'c1']],
]);
