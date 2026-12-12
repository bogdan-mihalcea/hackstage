<?php

use App\Ai\Codex\CodexChoosesFragments;

require_once __DIR__.'/CodexTestBinary.php';

it('sends only lyric rows and footage metadata and returns the fragment answer', function () {
    $verse = [
        'kind' => 'vers',
        'line_ids' => ['L1'],
        'reason' => 'Versul sună ca un mesaj pe care îl trimiți cuiva.',
        'fan_prompt' => 'Filmează lumina de la geam',
        'pov_text' => 'POV: te uiți spre geam',
        'message_text' => 'mai stai până se stinge lumina',
        'shots_pov' => [3, 1, 2],
        'shots_mesaj' => [1, 2],
        'shots_tranzitie' => [3, 1],
    ];
    $answer = ['fragments' => [$verse, [...$verse, 'kind' => 'refren', 'line_ids' => ['L2']]]];
    $fake = new CodexTestBinary(json_encode($answer, JSON_THROW_ON_ERROR));
    $lyrics = [
        ['id' => 'L1', 'section' => 'strofa', 'start' => 0, 'end' => 8.5, 'text' => 'Văd lumină la geam'],
        ['id' => 'L2', 'section' => 'refren', 'start' => 8.5, 'end' => 16, 'text' => 'Hai să mai stăm'],
    ];
    $footages = [
        ['id' => 1, 'label' => 'fereastra', 'duration' => 6.5, 'path' => '/Users/fictiv/film.mp4'],
        ['id' => 2, 'label' => 'ceașca', 'duration' => null, 'path' => 'storage/private/cana.mp4'],
        ['id' => 3, 'label' => 'apusul', 'duration' => 10],
    ];

    expect(app(CodexChoosesFragments::class)->choose($lyrics, $footages))->toBe($answer)
        ->and($fake->read('prompt'))
        ->toContain('L1 [strofa] 0–8.5 (8.5 s): Văd lumină la geam', 'L2 [refren] 8.5–16 (7.5 s): Hai să mai stăm')
        ->toContain('1: fereastra (6.5 s)', '2: ceașca (durată necunoscută)')
        ->not->toContain('/Users/', 'storage/');
});
