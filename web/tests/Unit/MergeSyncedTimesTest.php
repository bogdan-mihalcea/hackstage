<?php

use App\Lyrics\MergeSyncedTimes;
use App\Lyrics\RowsFromTranscript;
use App\Songs\LrcParser;

function syncedLyricRows(array $lines): array
{
    $lrc = [];
    foreach ($lines as [$time, $text]) {
        $lrc[] = sprintf('[%02d:%05.2f] %s', intdiv((int) $time, 60), fmod($time, 60), $text);
    }

    return (new LrcParser)->parse(implode(PHP_EOL, $lrc));
}

function heardLyricSegment(float $start, string $text, array $starts = []): array
{
    $words = [];
    foreach (explode(' ', $text) as $index => $word) {
        $time = $starts[$index] ?? round($start + $index * 0.3, 2);
        $words[] = ['word' => $word, 'start' => $time, 'end' => $time + 0.2];
    }

    return ['start' => $start, 'end' => $words[array_key_last($words)]['end'], 'text' => $text, 'words' => $words];
}

function sparseLyrics(): array
{
    return [
        [2, 'Scânteie rece'],
        [9, 'Vântul bate'],
        [16, 'Perdele albe'],
        [23, 'Lumina cade'],
        [30, 'Ferestre largi'],
        [37, 'Drumul doarme'],
    ];
}

it('keeps zero song offset when word-boundary jitter improves the local hit count', function () {
    $lines = sparseLyrics();
    $segments = [];
    foreach ($lines as $index => [$start, $text]) {
        $segments[] = heardLyricSegment($start - ($index === 5 ? 0.12 : 0.52), $text);
    }

    $result = (new MergeSyncedTimes)->merge(syncedLyricRows($lines), $segments);

    expect($result['offset'])->toBe(0.0)
        ->and($result['verified'])->toBe(6)
        ->and($result['rows'][0]['start'])->toBe(1.48);
});

it('recovers a five-second difference in the intro when enough lines agree', function () {
    $lines = sparseLyrics();
    $segments = array_map(fn (array $line) => heardLyricSegment($line[0] + 5, $line[1]), $lines);

    $result = (new MergeSyncedTimes)->merge(syncedLyricRows($lines), $segments);

    expect($result['offset'])->toBe(5.0)
        ->and($result['verified'])->toBe(6)
        ->and(array_column($result['rows'], 'start'))->toBe([7.0, 14.0, 21.0, 28.0, 35.0, 42.0]);
});

it('matches chorus occurrences locally even if one of the repeated lines was missed', function () {
    $lines = [[4, 'Sub cer senin'], [6, 'Ploaia trece'], [20, 'Sub cer senin'], [22, 'Ploaia trece'], [36, 'Sub cer senin'], [38, 'Ploaia trece']];
    $segments = [
        heardLyricSegment(4.1, 'Sub cer senin'),
        heardLyricSegment(6.1, 'Ploaia trece'),
        heardLyricSegment(12.1, 'Fulgere tăcute'),
        heardLyricSegment(22.1, 'Ploaia trece'),
        heardLyricSegment(36.1, 'Sub cer senin'),
        heardLyricSegment(38.1, 'Ploaia trece'),
    ];

    $result = (new MergeSyncedTimes)->merge(syncedLyricRows($lines), $segments);

    expect($result['verified'])->toBe(5)
        ->and(array_column($result['rows'], 'start'))->toBe([4.1, 6.1, 20.0, 22.1, 36.1, 38.1])
        ->and(array_column($result['rows'], 'section'))->toBe(array_fill(0, 6, 'refren'))
        ->and($result['rows'][2])->not->toHaveKey('words')
        ->and($result['rows'][4]['words'][0])->toBe(['Sub', 36.1]);
});

it('keeps written words, uses nearby spelling matches and interpolates missing word times', function () {
    $synced = syncedLyricRows([[5, 'Pe lumină printre perdele palide trec umbre încet'], [8, 'Geamul albastru']]);
    $segments = [
        heardLyricSegment(5.2, 'lumina perdeie palide trec umbre', [5.2, 5.9, 6.2, 6.5, 6.8]),
        heardLyricSegment(8.2, 'Geamul alabstru'),
    ];

    $result = (new MergeSyncedTimes)->merge($synced, $segments);

    expect($result['verified'])->toBe(2)
        ->and($result['with_words'])->toBe(2)
        ->and($result['rows'][0]['start'])->toBe(5.0)
        ->and($result['rows'][0]['end'])->toBe(8.2)
        ->and($result['rows'][0]['words'])->toBe([
            ['Pe', 5.1],
            ['lumină', 5.2],
            ['printre', 5.55],
            ['perdele', 5.9],
            ['palide', 6.2],
            ['trec', 6.5],
            ['umbre', 6.8],
            ['încet', 7.5],
        ]);
});

it('replaces a four-line unsung region and preserves an isolated unverified line', function () {
    $synced = syncedLyricRows([
        [2, 'Stelele licăresc'],
        [5, 'Iarna se apropie'],
        [7, 'Vântul bate'],
        [10, 'Pietre netede'],
        [13, 'Frunze ruginii'],
        [16, 'Seară senină'],
        [19, 'Șoapte ascunse'],
        [22, 'Podul tremură'],
        [26, 'Câmpul doarme'],
    ]);
    $segments = [
        heardLyricSegment(2.2, 'Stelele licăresc'),
        heardLyricSegment(7.2, 'Vântul bate'),
        heardLyricSegment(10.2, 'Avionul zboară peste munte'),
        heardLyricSegment(15.1, 'Marea albastră pare infinită'),
        heardLyricSegment(22.2, 'Podul tremură'),
        heardLyricSegment(26.2, 'Câmpul doarme'),
        heardLyricSegment(30, 'Thanks for watching'),
    ];

    $result = (new MergeSyncedTimes)->merge($synced, $segments);

    expect($result)->toMatchArray(['source' => 'internet', 'verified' => 4, 'replaced_by_transcript' => 4, 'transcript_rows' => 2])
        ->and(array_column($result['rows'], 'text'))->toBe([
            'Stelele licăresc', 'Iarna se apropie', 'Vântul bate', 'Avionul zboară peste munte',
            'Marea albastră pare infinită', 'Podul tremură', 'Câmpul doarme',
        ]);
});

it('ignores a coincidental short-word island and keeps whole transcript rows at the boundary', function () {
    $synced = syncedLyricRows([
        [2, 'Stelele licăresc'],
        [5, 'Iarna rămâne'],
        [10, 'Pietre netede'],
        [13, 'Frunze ruginii'],
        [16, 'De parcă nu contează deloc'],
        [19, 'Șoapte ascunse'],
        [22, 'Podul tremură'],
        [25, 'Câmpul doarme'],
    ]);
    $segments = [
        heardLyricSegment(2.2, 'Stelele licăresc'),
        heardLyricSegment(5.2, 'Iarna rămâne'),
        heardLyricSegment(9.8, 'Avionul zboară peste munte'),
        heardLyricSegment(16.1, 'De ce nu intrăm astăzi'),
        heardLyricSegment(21.8, 'Podul tremură'),
        heardLyricSegment(25.2, 'Câmpul doarme'),
    ];

    $result = (new MergeSyncedTimes)->merge($synced, $segments);

    expect($result)->toMatchArray(['source' => 'internet', 'replaced_by_transcript' => 4, 'transcript_rows' => 2])
        ->and(array_column($result['rows'], 'text'))->toBe([
            'Stelele licăresc', 'Iarna rămâne', 'Avionul zboară peste munte', 'De ce nu intrăm astăzi', 'Podul tremură', 'Câmpul doarme',
        ])
        ->and($result['rows'][2]['start'])->toBe(9.8)
        ->and($result['rows'][4]['start'])->toBe(21.8);
});

it('uses only Whisper rows when fewer than 30 percent of internet lines are verified', function () {
    $lines = sparseLyrics();
    $segments = [
        heardLyricSegment(2.2, $lines[0][1]),
        heardLyricSegment(11, 'În grădină doar lalele'),
        heardLyricSegment(15, 'Plutind printre nori'),
    ];

    $result = (new MergeSyncedTimes)->merge(syncedLyricRows($lines), $segments);

    expect($result)->toMatchArray(['source' => 'transcriere', 'verified' => 1, 'transcript_rows' => 3])
        ->and($result['rows'])->toBe((new RowsFromTranscript)->build($segments));
});

it('spreads colliding rows and keeps their times valid and word times bounded', function () {
    $synced = syncedLyricRows([[1, 'Foc stins'], [1, 'Foc roșu'], [1.7, 'Apă clară']]);
    $segments = [
        heardLyricSegment(1, 'Foc stins roșu', [1.0, 1.25, 1.5]),
        heardLyricSegment(1.7, 'Apă clară'),
    ];

    $result = (new MergeSyncedTimes)->merge($synced, $segments);
    $rows = $result['rows'];

    expect(array_column($rows, 'id'))->toBe(['L1', 'L2', 'L3'])
        ->and(array_column($rows, 'start'))->toBe([1.0, 1.35, 1.7])
        ->and($rows[0])->toHaveKey('words')
        ->and($rows[1])->not->toHaveKey('words');

    foreach ($rows as $index => $row) {
        expect(round($row['end'] - $row['start'], 2))->toBeGreaterThanOrEqual(0.2);
        if (isset($rows[$index + 1])) {
            $next = $rows[$index + 1]['start'];
            expect(round($next - $row['start'], 2))->toBeGreaterThanOrEqual(0.2)
                ->and($row['end'])->toBeLessThanOrEqual($next);
        }
        $lastTime = $row['start'];
        foreach ($row['words'] ?? [] as [$word, $time]) {
            expect($time)->toBeGreaterThanOrEqual($lastTime)->toBeLessThan($row['end']);
            $lastTime = $time;
        }
    }
});
