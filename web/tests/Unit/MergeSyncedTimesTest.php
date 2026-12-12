<?php

use App\Lyrics\MergeSyncedTimes;
use App\Songs\LrcParser;

function alignedLyricLine(string $id, string $text, float $start, float $end, bool $matched = true): array
{
    $row = ['id' => $id, 'text' => $text, 'start' => $start, 'end' => $end, 'section' => 'refren'];
    if ($matched) {
        $row['words'] = [[$text, $start]];
    }

    return $row;
}

it('uses the median shift to repair unheard lines and an outlier while keeping real word times', function () {
    $synced = (new LrcParser)->parse("[00:02.00] Cer deschis\n[00:04.00] Lună plină\n[00:08.00] Peste ape\n[00:12.00] Dimineața vine\n[00:16.00] Cer deschis");
    $aligned = [
        alignedLyricLine('L1', 'Cer deschis', 5.2, 6.4),
        alignedLyricLine('L2', 'Lună plină', 6.4, 13.1, matched: false),
        alignedLyricLine('L3', 'Peste ape', 13.1, 14),
        alignedLyricLine('L4', 'Dimineața vine', 15.18, 16.3),
        alignedLyricLine('L5', 'Cer deschis', 19.19, 20.3),
    ];

    $result = (new MergeSyncedTimes)->merge($aligned, $synced);

    expect($result['offset'])->toBe(3.2)
        ->and($result['synced_fallbacks'])->toBe(2)
        ->and(array_column($result['rows'], 'start'))->toBe([5.2, 7.2, 11.2, 15.18, 19.19])
        ->and($result['rows'][2])->toMatchArray(['id' => 'L3', 'text' => 'Peste ape', 'section' => 'refren'])
        ->and($result['rows'][1])->not->toHaveKey('words')
        ->and($result['rows'][2])->not->toHaveKey('words')
        ->and($result['rows'][3])->toBe($aligned[3]);
});

it('repairs a start that crosses the next Whisper line even below the drift threshold', function () {
    $synced = (new LrcParser)->parse("[00:02.00] Cer deschis\n[00:03.00] Lună plină\n[00:04.00] Peste ape");
    $aligned = [
        alignedLyricLine('L1', 'Cer deschis', 5, 6),
        alignedLyricLine('L2', 'Lună plină', 7.1, 8),
        alignedLyricLine('L3', 'Peste ape', 7, 8.2),
    ];

    $result = (new MergeSyncedTimes)->merge($aligned, $synced);

    expect($result['offset'])->toBe(3.0)
        ->and($result['synced_fallbacks'])->toBe(1)
        ->and(array_column($result['rows'], 'start'))->toBe([5.0, 6.0, 7.0])
        ->and($result['rows'][2])->toBe($aligned[2]);
});

it('keeps strict positive nonoverlapping intervals for duplicate synced times and interpolation', function () {
    $synced = (new LrcParser)->parse("[00:01.00] Început\n[00:01.00] Luna\n[00:01.00] Peste ape");
    $aligned = [
        alignedLyricLine('L1', 'Început', 0, 0, matched: false),
        alignedLyricLine('L2', 'Luna', 0, 0, matched: false),
        alignedLyricLine('L3', 'Peste ape', 0.02, 0.03),
        alignedLyricLine('L4', 'Ultima parte', 0.02, 0.02, matched: false),
    ];

    $result = (new MergeSyncedTimes)->merge($aligned, $synced);

    expect($result['offset'])->toBe(-0.98)
        ->and($result['synced_fallbacks'])->toBe(2)
        ->and(array_column($result['rows'], 'start'))->toBe([0.0, 0.01, 0.02, 0.03])
        ->and(array_column($result['rows'], 'end'))->toBe([0.01, 0.02, 0.03, 0.04])
        ->and($result['rows'][2]['words'])->toBe($aligned[2]['words']);
});
