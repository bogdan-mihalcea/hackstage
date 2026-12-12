<?php

use App\Jobs\PrepareSong;
use App\Lyrics\PrepareLyrics;
use App\Lyrics\WhisperTranscriber;
use App\Models\Song;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;

function lyricPreparationSong(array $attributes = []): Song
{
    $disk = Storage::fake('local');
    Process::fake(fn () => Process::result('12.000000'));
    $song = Song::query()->create(array_replace([
        'title' => 'Drumul de seară',
        'artist' => 'Piese de Hârtie',
        'audio_path' => 'songs/piesa.mp3',
    ], $attributes))->refresh();
    $disk->put($song->audio_path, 'audio');

    return $song;
}

function lyricPreparationRecord(array $attributes = []): array
{
    return array_replace([
        'trackName' => 'Drumul de seară',
        'artistName' => 'Piese de Hârtie',
        'duration' => 12,
        'plainLyrics' => "Cer deschis!\nLiniștea rămâne\nPeste ape",
        'syncedLyrics' => "[00:01.00] Cer deschis\n[00:03.00] Liniștea rămâne\n[00:06.00] Peste ape",
        'instrumental' => false,
    ], $attributes);
}

function lyricPreparationSegments(): array
{
    return [
        [
            'start' => 2.0, 'end' => 3.2, 'text' => 'Cer deschis',
            'words' => [
                ['word' => ' Cer', 'start' => 2.0, 'end' => 2.4],
                ['word' => ' deschis', 'start' => 2.6, 'end' => 3.2],
            ],
        ],
        [
            'start' => 7.0, 'end' => 8.2, 'text' => 'Peste ape',
            'words' => [
                ['word' => ' Peste', 'start' => 7.0, 'end' => 7.4],
                ['word' => ' ape', 'start' => 7.6, 'end' => 8.2],
            ],
        ],
    ];
}

it('prepares internet text with real word timings and fills a gap from shifted LRCLIB timings', function () {
    config(['seed.lyrics_lookup.enabled' => true, 'seed.whisper.enabled' => true]);
    $song = lyricPreparationSong();
    Http::fake(function (Request $request) use ($song) {
        expect($song->refresh()->prep_step)->toBe('cautare');

        return Http::response(lyricPreparationRecord());
    });
    $this->mock(WhisperTranscriber::class)->shouldReceive('transcribe')->once()
        ->with(Storage::disk('local')->path($song->audio_path), lyricPreparationRecord()['plainLyrics'])
        ->andReturnUsing(function () use ($song) {
            expect($song->refresh()->prep_step)->toBe('transcriere');

            return lyricPreparationSegments();
        });

    app()->call([new PrepareSong($song->id), 'handle']);

    $song->refresh();
    expect($song->status)->toBe('versuri')
        ->and($song->lyrics_source)->toBe('internet')
        ->and(array_column($song->lyrics, 'text'))->toBe(['Cer deschis!', 'Liniștea rămâne', 'Peste ape'])
        ->and(array_column($song->lyrics, 'id'))->toBe(['L1', 'L2', 'L3'])
        ->and(array_column($song->lyrics, 'start'))->toBe([2, 4, 7])
        ->and($song->lyrics[0]['words'])->toBe([['Cer', 2], ['deschis!', 2.6]])
        ->and($song->lyrics[1])->not->toHaveKey('words')
        ->and($song->lyrics[2])->toHaveKey('words');
    Http::assertSentCount(1);

    $input = array_map(fn (array $row) => array_diff_key($row, ['words' => true]), $song->lyrics);
    $this->post(route('songs.lyrics', $song), ['lyrics' => $input])->assertSessionHasNoErrors();
});

it('keeps the complete internet text when only one line can be aligned and there are no synced timings', function () {
    config(['seed.lyrics_lookup.enabled' => true, 'seed.whisper.enabled' => true]);
    $song = lyricPreparationSong();
    Http::fake([
        'https://lrclib.net/api/get*' => Http::response(status: 404),
        'https://lrclib.net/api/search*' => Http::response([lyricPreparationRecord(['syncedLyrics' => null])]),
    ]);
    $this->mock(WhisperTranscriber::class)->shouldReceive('transcribe')->once()
        ->andReturn([lyricPreparationSegments()[0]]);

    app()->call([new PrepareSong($song->id), 'handle']);

    expect($song->refresh()->lyrics_source)->toBe('internet')
        ->and(array_column($song->lyrics, 'text'))->toBe(['Cer deschis!', 'Liniștea rămâne', 'Peste ape'])
        ->and($song->lyrics[0]['words'])->toBe([['Cer', 2], ['deschis!', 2.6]])
        ->and($song->lyrics[1])->not->toHaveKey('words');
});

it('uses synced rows without word times when Whisper is disabled or fails', function (bool $whisper, ?array $segments) {
    config(['seed.lyrics_lookup.enabled' => true, 'seed.whisper.enabled' => $whisper]);
    $song = lyricPreparationSong();
    Http::fake(['*' => Http::response(lyricPreparationRecord([
        'syncedLyrics' => "[Refren]\n[00:01.00]<00:01.00>Cer <00:01.60>deschis\n[00:01.20] Liniștea rămâne",
    ]))]);
    $this->mock(WhisperTranscriber::class)->shouldReceive('transcribe')->times((int) $whisper)->andReturn($segments);

    app()->call([new PrepareSong($song->id), 'handle']);

    expect($song->refresh()->status)->toBe('versuri')
        ->and($song->lyrics_source)->toBe('internet')
        ->and($song->lyrics)->toBe([
            ['id' => 'L1', 'start' => 1, 'end' => 1.2, 'text' => 'Cer deschis', 'section' => 'refren'],
            ['id' => 'L2', 'start' => 1.2, 'end' => 4.2, 'text' => 'Liniștea rămâne', 'section' => 'refren'],
        ]);
})->with([
    'Whisper disabled' => [false, null],
    'Whisper failure' => [true, null],
    'Whisper no usable rows' => [true, []],
]);

it('asks for an LRC when only plain internet text is available and Whisper is disabled', function () {
    config(['seed.lyrics_lookup.enabled' => true, 'seed.whisper.enabled' => false]);
    $song = lyricPreparationSong();
    $plain = lyricPreparationRecord(['syncedLyrics' => null]);
    Http::fake([
        'https://lrclib.net/api/get*' => Http::response($plain),
        'https://lrclib.net/api/search*' => Http::response([$plain]),
    ]);
    $this->mock(WhisperTranscriber::class)->shouldNotReceive('transcribe');

    app()->call([new PrepareSong($song->id), 'handle']);

    expect($song->refresh()->status)->toBe('eroare')
        ->and($song->error)->toBe(PrepareLyrics::LRC_REQUIRED)
        ->and($song->lyrics_source)->toBeNull();
});

it('keeps the existing Whisper path when lookup misses or is disabled or the artist typed lyrics', function (bool $lookup, ?string $typed) {
    config(['seed.lyrics_lookup.enabled' => $lookup, 'seed.whisper.enabled' => true]);
    $song = lyricPreparationSong();
    if ($typed !== null) {
        Storage::disk('local')->put("songs/{$song->id}/lyrics.txt", $typed);
    }
    Http::fake([
        'https://lrclib.net/api/get*' => Http::response(status: 404),
        'https://lrclib.net/api/search*' => Http::response([]),
    ]);
    $this->mock(WhisperTranscriber::class)->shouldReceive('transcribe')->withArgs(fn (string $path, ?string $text) => $text === $typed)
        ->once()->andReturn(lyricPreparationSegments());

    app()->call([new PrepareSong($song->id), 'handle']);

    expect($song->refresh()->status)->toBe('versuri')
        ->and($song->lyrics_source)->toBe('transcriere')
        ->and($song->lyrics[0]['text'])->toBe($typed ?? 'Cer deschis');
    Http::assertSentCount($lookup && $typed === null ? 2 : 0);
})->with([
    'no internet match' => [true, null],
    'lookup disabled' => [false, null],
    'typed text wins' => [true, 'Cer deschis!'],
]);

it('skips the lookup and Whisper when an uploaded LRC exists', function () {
    config(['seed.lyrics_lookup.enabled' => true, 'seed.whisper.enabled' => true]);
    $song = lyricPreparationSong();
    Storage::disk('local')->put("songs/{$song->id}/lyrics.lrc", '[00:02.00] Versul artistului');
    Http::fake();
    $this->mock(WhisperTranscriber::class)->shouldNotReceive('transcribe');

    app()->call([new PrepareSong($song->id), 'handle']);

    expect($song->refresh()->status)->toBe('versuri')
        ->and($song->lyrics_source)->toBe('lrc')
        ->and($song->lyrics[0]['text'])->toBe('Versul artistului');
    Http::assertNothingSent();
});
