<?php

use App\Lyrics\RowsFromTranscript;

function whisperSegment(string $text, float $start, float $end, ?array $starts = null): array
{
    $tokens = explode(' ', $text);
    $step = ($end - $start) / count($tokens);
    $starts ??= array_map(fn (int $index) => $start + $step * $index, array_keys($tokens));
    $words = array_map(fn (string $word, float $time) => [
        'word' => ' '.$word,
        'start' => $time,
        'end' => min($end, $time + $step / 2),
    ], $tokens, $starts);

    return compact('text', 'start', 'end', 'words');
}

it('emits stable lyric row ids, rounded word starts, and capped display ends', function () {
    $rows = (new RowsFromTranscript)->build([
        whisperSegment('Ecoul trece', 2.92, 4.1, [2.92, 3.739]),
        whisperSegment('Se aprinde cerul', 1.127, 2.25, [1.127, 1.56, 1.85]),
        whisperSegment('Podul luminează', 20, 22),
    ]);

    expect($rows[0])->toBe([
        'id' => 'L1', 'start' => 1.13, 'end' => 2.92, 'text' => 'Se aprinde cerul', 'section' => 'refren',
        'words' => [['Se', 1.13], ['aprinde', 1.56], ['cerul', 1.85]],
    ])->and($rows[1]['end'])->toBe(4.94)
        ->and(array_column($rows, 'id'))->toBe(['L1', 'L2', 'L3']);
});

it('drops whole segments containing known hallucinations', function (string $text) {
    $rows = (new RowsFromTranscript)->build([whisperSegment($text, 0, 3), whisperSegment('Cerul rămâne deschis', 4, 6)]);

    expect(array_column($rows, 'text'))->toBe(['Cerul rămâne deschis']);
})->with([
    'accent-folded Romanian' => 'MULŢUMIM pentru vizionare, dragilor!',
    'subscriptions' => 'Nu uitați să vă abonați.',
    'credits' => 'Subtitrare realizată de cineva.',
    'English' => 'And a big thanks for watching.',
]);

it('drops word loops starting at ten words and fifty percent repetition', function () {
    $rows = (new RowsFromTranscript)->build([
        whisperSegment('hei hei hei hei hei unu doi trei patru cinci', 0, 4),
        whisperSegment('hei hei hei hei hei unu doi trei patru', 5, 9),
    ]);

    expect(array_column($rows, 'text'))->toBe(['hei hei hei hei hei unu doi trei patru']);
});

it('drops speech faster than nine words per second and accepts the boundary', function () {
    $rows = (new RowsFromTranscript)->build([
        whisperSegment('unu doi trei patru cinci șase șapte opt nouă zece', 0, 1.1),
        whisperSegment('unu doi trei patru cinci șase șapte opt nouă', 3, 4),
    ]);

    expect(array_column($rows, 'text'))->toBe(['unu doi trei patru cinci șase șapte opt nouă']);
});

it('removes a duplicate after overlap or instrumental silence', function (float $gap, int $count) {
    $rows = (new RowsFromTranscript)->build([
        whisperSegment('Lumină în zare', 0, 2),
        whisperSegment('Lumina in zare!', 2 + $gap, 4 + $gap),
    ]);

    expect($rows)->toHaveCount($count);
})->with([
    'overlap' => [-0.2, 1], 'near overlap' => [0.2, 1], 'instrumental' => [6.1, 1],
    'short gap boundary' => [0.3, 2], 'long gap boundary' => [6.0, 2],
]);

it('merges a short row into the next with a small gap and at most nine words', function () {
    $rows = (new RowsFromTranscript)->build([
        whisperSegment('Peste pod', 0, 0.75),
        whisperSegment('trec umbrele portocalii', 1.1, 2.7),
    ]);

    expect(array_column($rows, 'text'))->toBe(['Peste pod trec umbrele portocalii'])
        ->and($rows[0]['words'][2])->toBe(['trec', 1.1]);
});

it('keeps short rows separate when their gap or combined word count is too large', function (float $next, string $nextText) {
    $rows = (new RowsFromTranscript)->build([
        whisperSegment('Peste pod', 0, 0.6),
        whisperSegment($nextText, $next, 3.2),
    ]);

    expect(array_column($rows, 'text'))->toBe(['Peste pod', $nextText]);
})->with([
    'gap' => [1.11, 'trec umbrele portocalii'],
    'word limit' => [1.05, 'trec umbrele portocalii când dimineața aprinde tot cerul'],
]);

it('splits a long row into balanced parts at a pause or a comma', function (string $text, array $starts, string $first) {
    $rows = (new RowsFromTranscript)->build([whisperSegment($text, 0, 5, $starts)]);

    expect($rows)->toHaveCount(2)
        ->and($rows[0]['text'])->toBe($first)
        ->and(count($rows[0]['words']) + count($rows[1]['words']))->toBe(10);
})->with([
    'longest pause' => [
        'unu doi trei patru cinci șase șapte opt nouă zece', [0, 0.4, 0.8, 1.2, 1.6, 2, 3.2, 3.6, 4, 4.4],
        'unu doi trei patru cinci șase',
    ],
    'comma bonus' => [
        'unu doi trei patru cinci, șase șapte opt nouă zece', [0, 0.4, 0.8, 1.2, 1.6, 2, 2.4, 2.8, 3.2, 3.6],
        'unu doi trei patru cinci,',
    ],
]);

it('keeps fast phrases of up to fourteen words whole but splits longer ones', function (string $text, float $end, int $count) {
    $rows = (new RowsFromTranscript)->build([whisperSegment($text, 0, $end)]);

    expect($rows)->toHaveCount($count);
})->with([
    'fourteen' => ['unu doi trei patru cinci șase șapte opt nouă zece roșu mal cer râu', 1.75, 1],
    'fifteen' => ['unu doi trei patru cinci șase șapte opt nouă zece roșu mal cer râu vânt', 1.9, 2],
]);

it('marks all occurrences of pairs that repeat together more than ten seconds apart', function () {
    $rows = (new RowsFromTranscript)->build([
        whisperSegment('Răsare luna peste ape', 0, 2),
        whisperSegment('Și liniștea ne cheamă', 2.5, 4.5),
        whisperSegment('Dimineața schimbă culori', 5, 7),
        whisperSegment('Rasare luna peste apa', 11, 13),
        whisperSegment('Si linistea ne cheama', 13.5, 15.5),
        whisperSegment('O barcă plutește', 16, 18),
        whisperSegment('Răsare luna peste ape', 22, 24),
        whisperSegment('Și liniștea ne cheamă', 24.5, 26.5),
    ]);

    expect(array_column($rows, 'section'))->toBe(['refren', 'refren', 'strofa', 'refren', 'refren', 'strofa', 'refren', 'refren']);
});

it('chooses the consecutive rows with the most repeated words when no pair repeats', function () {
    $rows = (new RowsFromTranscript)->build([
        whisperSegment('Cerul roșu', 0, 2),
        whisperSegment('Luna luna iernii', 3, 5),
        whisperSegment('Luna luna toamnei', 6, 8),
        whisperSegment('Umbre sub pod', 9, 11),
    ]);

    expect(array_column($rows, 'section'))->toBe(['strofa', 'refren', 'refren', 'strofa']);
});

it('matches written lines approximately and interpolates unheard lines without word timestamps', function () {
    $rows = (new RowsFromTranscript)->build([
        whisperSegment('În grădină flurile cresc', 1, 3),
        whisperSegment('Peste ape zboară pescăruși', 8, 10),
    ], "În grădină florile cresc\nNimeni nu cântă aici\nPeste ape zboară pescăruși");

    expect(array_column($rows, 'text'))->toBe(['În grădină florile cresc', 'Nimeni nu cântă aici', 'Peste ape zboară pescăruși'])
        ->and($rows[0]['words'])->toBe([['În', 1.0], ['grădină', 1.5], ['florile', 2.0], ['cresc', 2.5]])
        ->and($rows[1]['start'])->toBe(2.75)
        ->and($rows[1]['end'])->toBe(8.0)
        ->and($rows[1])->not->toHaveKey('words')
        ->and($rows[2]['start'])->toBe(8.0);
});

it('ignores short words as evidence and falls back when fewer than half of the lines match', function () {
    $builder = new RowsFromTranscript;
    $segments = [whisperSegment('Ploaia cade pe drum', 0, 3)];

    expect($builder->build($segments, "Ploaia cade pe drum\nPe la un\nUmbra dispare"))->toBe($builder->build($segments));
});
