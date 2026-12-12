<?php

use App\Models\Song;
use App\Songs\LrcParser;
use App\Songs\PickFragments;

it('selects a marked chorus and a separate marked verse within the clip length limits', function () {
    $lyricsPath = dirname(__DIR__, 2).'/database/demo/lyrics.lrc';
    $lyrics = (new LrcParser)->parse(file_get_contents($lyricsPath));
    $fragments = (new PickFragments)->pick(Song::make(['lyrics' => $lyrics]));

    expect($fragments)->toHaveCount(2)
        ->and($fragments[0]['kind'])->toBe('refren')
        ->and($fragments[1]['kind'])->toBe('vers')
        ->and($fragments[0]['author'])->toBe('simulat')
        ->and($fragments[0]['line_ids'])->toContain('L5')
        ->and(array_intersect($fragments[0]['line_ids'], $fragments[1]['line_ids']))->toBe([])
        ->and($fragments[0]['end'] - $fragments[0]['start'])->toBeGreaterThanOrEqual(7)
        ->and($fragments[0]['end'] - $fragments[0]['start'])->toBeLessThanOrEqual(15)
        ->and($fragments[1]['end'] - $fragments[1]['start'])->toBeGreaterThanOrEqual(7)
        ->and($fragments[1]['end'] - $fragments[1]['start'])->toBeLessThanOrEqual(15);
});
