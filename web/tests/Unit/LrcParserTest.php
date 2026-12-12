<?php

use App\Songs\LrcParser;

it('parses sections, word times, and bounded lyric ends', function () {
    $lyrics = app(LrcParser::class)->parse(<<<'LRC'
[ti:Titlu fictiv]
[ar:Artist fictiv]
[StRoFă]
[00:00.00]<00:00.00>Toată <00:00.40>gașca-n
[00:02.00]Ne prinde seara
[rEfReN]
[00:05.00]<00:05.00>Drumul <00:05.50>ne <00:05.80>duce
LRC);

    expect($lyrics)->toHaveCount(3)
        ->and($lyrics[0])->toMatchArray([
            'id' => 'L1',
            'start' => 0.0,
            'end' => 1.6,
            'text' => 'Toată gașca-n',
            'section' => 'strofa',
            'words' => [['Toată', 0.0], ['gașca-n', 0.4]],
        ])
        ->and($lyrics[1])->toMatchArray([
            'id' => 'L2',
            'start' => 2.0,
            'end' => 5.0,
            'text' => 'Ne prinde seara',
            'section' => 'strofa',
        ])
        ->and($lyrics[1])->not->toHaveKey('words')
        ->and($lyrics[2])->toMatchArray([
            'id' => 'L3',
            'start' => 5.0,
            'end' => 7.0,
            'text' => 'Drumul ne duce',
            'section' => 'refren',
            'words' => [['Drumul', 5.0], ['ne', 5.5], ['duce', 5.8]],
        ]);
});

it('accepts unaccented section names and sorts timed rows before assigning ids', function () {
    $lyrics = app(LrcParser::class)->parse(<<<'LRC'
[strofa]
[00:03.00]Al doilea rând
[00:01.00]Primul rând
LRC);

    expect($lyrics)->toMatchArray([
        ['id' => 'L1', 'start' => 1.0, 'end' => 3.0, 'text' => 'Primul rând', 'section' => 'strofa'],
        ['id' => 'L2', 'start' => 3.0, 'end' => 6.0, 'text' => 'Al doilea rând', 'section' => 'strofa'],
    ]);
});
