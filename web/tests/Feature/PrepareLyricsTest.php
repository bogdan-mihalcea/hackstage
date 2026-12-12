<?php

use App\Jobs\PrepareSong;
use App\Lyrics\PrepareLyrics;
use App\Lyrics\WhisperTranscriber;
use App\Models\Song;
use App\Models\Version;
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

it('prepares synced internet text from independently heard word times and keeps an isolated unmatched line', function () {
    config(['seed.lyrics_lookup.enabled' => true, 'seed.whisper.enabled' => true]);
    $song = lyricPreparationSong();
    Http::fake(function (Request $request) use ($song) {
        expect($song->refresh()->prep_step)->toBe('cautare');

        return Http::response(lyricPreparationRecord());
    });
    $this->mock(WhisperTranscriber::class)->shouldReceive('transcribe')->once()
        ->with(Storage::disk('local')->path($song->audio_path), null)
        ->andReturnUsing(function () use ($song) {
            expect($song->refresh()->prep_step)->toBe('transcriere');

            return lyricPreparationSegments();
        });

    app()->call([new PrepareSong($song->id), 'handle']);

    $song->refresh();
    expect($song->status)->toBe('versuri')
        ->and($song->lyrics_source)->toBe('internet')
        ->and(array_column($song->lyrics, 'text'))->toBe(['Cer deschis', 'Liniștea rămâne', 'Peste ape'])
        ->and(array_column($song->lyrics, 'id'))->toBe(['L1', 'L2', 'L3'])
        ->and(array_column($song->lyrics, 'start'))->toBe([2, 3, 7])
        ->and($song->lyrics[0]['words'])->toBe([['Cer', 2], ['deschis', 2.6]])
        ->and($song->lyrics[1])->not->toHaveKey('words')
        ->and($song->lyrics[2])->toHaveKey('words');
    Http::assertSentCount(1);

    $input = array_map(fn (array $row) => array_diff_key($row, ['words' => true]), $song->lyrics);
    $this->post(route('songs.lyrics', $song), ['lyrics' => $input])->assertSessionHasNoErrors();
});

it('uses Whisper only when the internet lyrics have no synced timings', function () {
    config(['seed.lyrics_lookup.enabled' => true, 'seed.whisper.enabled' => true]);
    $song = lyricPreparationSong();
    Http::fake([
        'https://lrclib.net/api/get*' => Http::response(status: 404),
        'https://lrclib.net/api/search*' => Http::response([lyricPreparationRecord(['syncedLyrics' => null])]),
    ]);
    $this->mock(WhisperTranscriber::class)->shouldReceive('transcribe')->once()
        ->with(Storage::disk('local')->path($song->audio_path), null)
        ->andReturn([lyricPreparationSegments()[0]]);

    app()->call([new PrepareSong($song->id), 'handle']);

    expect($song->refresh()->lyrics_source)->toBe('transcriere')
        ->and(array_column($song->lyrics, 'text'))->toBe(['Cer deschis'])
        ->and($song->lyrics[0]['words'])->toBe([['Cer', 2], ['deschis', 2.6]]);
});

it('stores the transcript source when the synced internet text does not match the audio', function () {
    config(['seed.lyrics_lookup.enabled' => true, 'seed.whisper.enabled' => true]);
    $song = lyricPreparationSong();
    Http::fake(['*' => Http::response(lyricPreparationRecord([
        'syncedLyrics' => "[00:01.00] Frunze ruginii\n[00:03.00] Iarna se apropie\n[00:06.00] Seară senină",
    ]))]);
    $this->mock(WhisperTranscriber::class)->shouldReceive('transcribe')->once()->andReturn(lyricPreparationSegments());

    app()->call([new PrepareSong($song->id), 'handle']);

    expect($song->refresh()->lyrics_source)->toBe('transcriere')
        ->and(array_column($song->lyrics, 'text'))->toBe(['Cer deschis', 'Peste ape']);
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

function lyricPreparationVersion(Song $song, string $renderStatus = 'gata'): Version
{
    $batch = $song->batches()->create(['number' => 1, 'ai_mode' => 'simulat']);
    $song->update(['batch_id' => $batch->id]);
    $fragment = $batch->fragments()->create([
        'song_id' => $song->id,
        'position' => 1,
        'author' => 'simulat',
        'kind' => 'refren',
        'start' => 1,
        'end' => 6,
        'line_ids' => ['L1'],
        'reason' => 'Fragment de test',
        'fan_prompt' => 'Filmează la apus.',
    ]);
    $variant = $fragment->variants()->create(['song_id' => $song->id, 'format' => 'pov']);

    return $variant->versions()->create(['number' => 1, 'author' => 'ai', 'plan' => [], 'render_status' => $renderStatus]);
}

it('refreshes lyrics with lookup forced on and leaves existing batches and approved versions intact', function () {
    config(['seed.lyrics_lookup.enabled' => false, 'seed.whisper.enabled' => true]);
    $song = lyricPreparationSong(['status' => 'gata', 'lyrics_source' => 'transcriere', 'lyrics' => [['text' => 'Text vechi']]]);
    $version = lyricPreparationVersion($song);
    $version->update(['approved_at' => now(), 'kit_token' => 'kit-test', 'output_path' => 'clip.mp4']);
    $variant = $version->variant;
    $variant->update(['approved_version_id' => $version->id, 'status' => 'aprobat']);
    $batch = $song->batch;
    $batch->update(['ready_at' => now()]);
    $before = [$batch->fresh()->getRawOriginal(), $variant->fresh()->getRawOriginal(), $version->fresh()->getRawOriginal()];

    Http::fake(['https://lrclib.net/api/get*' => Http::response(lyricPreparationRecord())]);
    $this->mock(WhisperTranscriber::class)->shouldReceive('transcribe')->once()->andReturn(lyricPreparationSegments());

    $this->artisan('seed:refresh-lyrics', ['song' => $song->id])
        ->expectsOutput('Sursă internet')
        ->expectsOutput('Rânduri pregătite 3')
        ->expectsOutput('Rânduri LRCLIB verificate 2')
        ->expectsOutput('Rânduri cu timpi pe cuvinte 2')
        ->expectsOutput('Rânduri LRCLIB înlocuite cu transcrierea 0')
        ->expectsOutput('Rânduri adăugate din transcriere 0')
        ->expectsOutput('Decalaj estimat +0.00 s')
        ->assertSuccessful();

    expect($song->refresh()->status)->toBe('versuri')
        ->and($song->lyrics_source)->toBe('internet')
        ->and(array_column($song->lyrics, 'text'))->toBe(['Cer deschis', 'Liniștea rămâne', 'Peste ape'])
        ->and($song->batch_id)->toBe($batch->id)
        ->and($song->batches()->count())->toBe(1)
        ->and([$batch->fresh()->getRawOriginal(), $variant->fresh()->getRawOriginal(), $version->fresh()->getRawOriginal()])->toBe($before);
    Http::assertSentCount(1);
});

it('refuses to refresh when song preparation or generation is in progress', function (string $status) {
    $song = lyricPreparationSong(['status' => $status]);
    Http::fake();

    $this->artisan('seed:refresh-lyrics', ['song' => $song->id])
        ->expectsOutput('Piesa sau lotul ei este în pregătire. Așteaptă să se termine.')
        ->assertFailed();
    expect($song->refresh()->status)->toBe($status);
    Http::assertNothingSent();
    Process::assertNothingRan();
})->with(['nou', 'pregatire', 'analiza']);

it('refuses to refresh while a clip is queued or rendering even if the song is ready', function (string $status) {
    $song = lyricPreparationSong(['status' => 'gata']);
    lyricPreparationVersion($song, $status);
    Http::fake();

    $this->artisan('seed:refresh-lyrics', ['song' => $song->id])
        ->expectsOutput('Piesa are clipuri în coadă sau în randare. Așteaptă să se termine.')
        ->assertFailed();
    Http::assertNothingSent();
    Process::assertNothingRan();
})->with(['in_coada', 'randare']);

it('refuses to overwrite uploaded LRC lyrics', function (string $source, bool $stored) {
    $song = lyricPreparationSong(['status' => 'versuri', 'lyrics_source' => $source]);
    if ($stored) {
        Storage::disk('local')->put("songs/{$song->id}/lyrics.lrc", '[00:02.00] Versul artistului');
    }
    Http::fake();

    $this->artisan('seed:refresh-lyrics', ['song' => $song->id])
        ->expectsOutput('Piesa are versuri dintr-un fișier LRC încărcat.')
        ->assertFailed();
    Http::assertNothingSent();
    Process::assertNothingRan();
})->with([
    'LRC source' => ['lrc', false],
    'LRC file' => ['transcriere', true],
]);

it('keeps the existing lyrics when the refresh has no usable lyrics', function () {
    config(['seed.whisper.enabled' => false]);
    $lyrics = [['text' => 'Text vechi']];
    $song = lyricPreparationSong(['status' => 'gata', 'lyrics_source' => 'transcriere', 'lyrics' => $lyrics]);
    Http::fake([
        'https://lrclib.net/api/get*' => Http::response(status: 404),
        'https://lrclib.net/api/search*' => Http::response([]),
    ]);

    $this->artisan('seed:refresh-lyrics', ['song' => $song->id])
        ->expectsOutput(PrepareLyrics::LRC_REQUIRED)
        ->assertFailed();
    expect($song->refresh()->status)->toBe('gata')
        ->and($song->lyrics_source)->toBe('transcriere')
        ->and($song->lyrics)->toBe($lyrics);
});

it('keeps a studio edit made while the command was preparing the lyrics', function () {
    config(['seed.whisper.enabled' => true]);
    $song = lyricPreparationSong(['status' => 'versuri', 'lyrics_source' => 'transcriere', 'lyrics' => [['text' => 'Text vechi']]]);
    Http::fake(['https://lrclib.net/api/get*' => Http::response(lyricPreparationRecord())]);
    $this->mock(WhisperTranscriber::class)->shouldReceive('transcribe')->once()->andReturnUsing(function () use ($song) {
        $song->fresh()->update(['lyrics' => [['text' => 'Text corectat de artist']]]);

        return lyricPreparationSegments();
    });

    $this->artisan('seed:refresh-lyrics', ['song' => $song->id])
        ->expectsOutput('Piesa a fost modificată în timpul pregătirii. Rulează comanda din nou.')
        ->assertFailed();
    expect($song->fresh()->lyrics)->toBe([['text' => 'Text corectat de artist']]);
});
