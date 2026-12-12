<?php

use App\Jobs\GenerateBatch;
use App\Jobs\PrepareSong;
use App\Lyrics\WhisperTranscriber;
use App\Models\ApiRequest;
use App\Models\Song;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

function studioUpload(): array
{
    return [
        'title' => 'Drumul de seară',
        'artist' => 'Piese de Hârtie',
        'audio' => UploadedFile::fake()->create('piesa.mp3', 40, 'audio/mpeg'),
        'lrc' => UploadedFile::fake()->createWithContent('versuri.txt', "\u{FEFF}[Strofă]\n[00:02.00]<00:02.00>Cer <00:02.50>deschis\n[Refren]\n[00:06.00]Mergem împreună"),
        'footage' => [
            UploadedFile::fake()->image('cer-albastru.png', 32, 24),
            UploadedFile::fake()->image('la_apus.jpg'),
            UploadedFile::fake()->image('lumini.jpeg'),
            UploadedFile::fake()->create('drumul.mov', 60, 'video/quicktime'),
        ],
        'labels' => ['Apus', '', '', 'Drumul'],
    ];
}

function studioReviewSong(array $attributes = []): Song
{
    return Song::query()->create(array_replace([
        'title' => 'Piesa de test',
        'artist' => 'Nume de test',
        'status' => 'versuri',
        'audio_path' => 'songs/audio.mp3',
        'duration' => 28,
        'lyrics_source' => 'lrc',
        'lyrics' => [
            ['id' => 'L1', 'start' => 2.0, 'end' => 4.0, 'text' => 'Cer deschis', 'section' => 'strofa', 'words' => [['Cer', 2], ['deschis', 2.5]]],
            ['id' => 'L2', 'start' => 6.0, 'end' => 9.0, 'text' => 'Mergem împreună', 'section' => 'refren'],
        ],
    ], $attributes));
}

function studioLyricInput(Song $song): array
{
    return array_map(fn (array $row) => array_intersect_key($row, array_flip(['id', 'start', 'end', 'text', 'section'])), $song->lyrics);
}

function studioDeleteFixture(string $status = 'gata', array $versionAttributes = []): array
{
    $song = studioReviewSong(['status' => $status]);
    $song->update(['audio_path' => "songs/{$song->id}/audio.mp3"]);
    $footage = $song->footages()->create([
        'label' => 'Apus',
        'path' => "songs/{$song->id}/footage.png",
        'origin' => 'upload',
    ]);
    $batch = $song->batches()->create(['number' => 1, 'ai_mode' => 'simulat']);
    $song->update(['batch_id' => $batch->id]);
    $fragment = $song->fragments()->create([
        'batch_id' => $batch->id,
        'position' => 1,
        'author' => 'simulat',
        'kind' => 'vers',
        'start' => 2,
        'end' => 9,
        'line_ids' => ['L1', 'L2'],
        'reason' => 'Fragment de test.',
        'fan_prompt' => 'Filmează cerul.',
    ]);
    $variant = $song->variants()->create(['fragment_id' => $fragment->id, 'format' => 'pov']);
    $version = $variant->versions()->create(array_replace([
        'number' => 1,
        'author' => 'simulat',
        'plan' => [],
        'render_status' => 'gata',
    ], $versionAttributes));
    $version->update([
        'output_path' => "media/versions/{$version->id}.mp4",
        'poster_path' => "media/versions/{$version->id}.jpg",
    ]);
    $rows = [$song, $footage, $batch, $fragment, $variant, $version];
    foreach (["POST /api/songs/{$song->id}/generate", "POST /api/variants/{$variant->id}/correct"] as $route) {
        $rows[] = ApiRequest::query()->create([
            'key' => $route,
            'route' => $route,
            'body_hash' => hash('sha256', ''),
        ]);
    }

    $paths = [$song->audio_path, $footage->path, $version->output_path, $version->poster_path];
    foreach ($paths as $path) {
        Storage::disk('local')->put($path, 'media');
    }

    return [$song, $rows, $paths];
}

it('lets the team delete a song and its media without touching another song', function () {
    config(['seed.team_users' => 'echipa', 'seed.local_is_team' => false]);
    $this->withServerVariables(['PHP_AUTH_USER' => 'echipa']);
    $disk = Storage::fake('local');
    [$song, $rows, $paths] = studioDeleteFixture();
    [, $otherRows, $otherPaths] = studioDeleteFixture();
    $disk->delete($paths[3]);

    $this->from(route('studio'))->delete(route('songs.destroy', $song))
        ->assertRedirect(route('studio'))
        ->assertSessionHas('song_deleted', 'Piesa a fost ștearsă.');

    $this->get(route('studio'))->assertInertia(fn (Assert $page) => $page
        ->where('can_delete_songs', true)
        ->where('song_deleted', 'Piesa a fost ștearsă.')
        ->has('songs', 1)
        ->where('songs.0.batch', ['number' => 1, 'rendered' => 1, 'total' => 1, 'pending' => 0]));
    foreach ($rows as $row) {
        $this->assertModelMissing($row);
    }
    foreach ($otherRows as $row) {
        $this->assertModelExists($row);
    }
    $disk->assertMissing([...$paths, "songs/{$song->id}"]);
    $disk->assertExists($otherPaths);
});

it('hides song deletion from evaluators and leaves the song intact', function () {
    config(['seed.team_users' => 'echipa', 'seed.local_is_team' => false]);
    $this->withServerVariables(['PHP_AUTH_USER' => 'evaluator']);
    $disk = Storage::fake('local');
    [$song, $rows, $paths] = studioDeleteFixture();

    foreach ([route('studio'), route('songs.show', $song)] as $url) {
        $this->get($url)->assertInertia(fn (Assert $page) => $page->where('can_delete_songs', false));
    }
    $this->delete(route('songs.destroy', $song))->assertNotFound();

    foreach ($rows as $row) {
        $this->assertModelExists($row);
    }
    $disk->assertExists($paths);
});

it('refuses to delete a song with work in progress or an issued kit', function (string $status, array $versionAttributes, string $message) {
    config(['seed.team_users' => 'echipa', 'seed.local_is_team' => false]);
    $this->withServerVariables(['PHP_AUTH_USER' => 'echipa']);
    $disk = Storage::fake('local');
    [$song, $rows, $paths] = studioDeleteFixture($status, $versionAttributes);
    $songUrl = route('songs.show', $song);

    $this->from($songUrl)->delete(route('songs.destroy', $song))
        ->assertRedirect($songUrl)
        ->assertSessionHasErrorsIn('deleteSong', ['delete_song' => $message]);

    foreach ($rows as $row) {
        $this->assertModelExists($row);
    }
    $disk->assertExists($paths);
})->with(function () {
    $busy = 'Piesa este în lucru. Așteaptă să se termine, apoi șterge-o.';

    return [
        'new' => ['nou', [], $busy],
        'preparing' => ['pregatire', [], $busy],
        'generating' => ['analiza', [], $busy],
        'queued render' => ['gata', ['render_status' => 'in_coada'], $busy],
        'active render' => ['gata', ['render_status' => 'randare'], $busy],
        'issued kit' => ['gata', ['kit_token' => 'TESTKIT123'], 'Piesa are un kit emis pentru fani și nu poate fi ștearsă.'],
    ];
});

it('deletes a review or failed song even if its files are missing', function (string $status) {
    Storage::fake('local');
    $song = studioReviewSong(['status' => $status]);

    $this->delete(route('songs.destroy', $song))->assertRedirect(route('studio'));

    $this->assertModelMissing($song);
})->with(['versuri', 'eroare']);

it('stores a multipart song upload and prepares the lyrics and footage on the default queue', function () {
    Storage::fake('local');
    Queue::fake();
    Process::fake(fn () => Process::result('28.150000'));

    $response = $this->post('/songs', studioUpload());
    $song = Song::query()->sole();
    $response->assertRedirect(route('songs.show', $song));

    expect($song->status)->toBe('nou')
        ->and($song->audio_path)->toBe("songs/{$song->id}/audio.mp3");
    $footages = $song->footages()->orderBy('id')->get();
    expect($footages->pluck('label')->all())->toBe(['Apus', 'la apus', 'lumini', 'Drumul'])
        ->and($footages->pluck('origin')->unique()->all())->toBe(['upload'])
        ->and($footages[0]->thumb_path)->toBe($footages[0]->path)
        ->and($footages[0]->width)->toBe(32)
        ->and($footages[0]->height)->toBe(24)
        ->and($footages[3]->thumb_path)->toBeNull();
    Storage::disk('local')->assertExists([$song->audio_path, "songs/{$song->id}/lyrics.lrc", ...$footages->pluck('path')->all()]);
    Queue::assertPushedOn('default', PrepareSong::class, fn (PrepareSong $job) => $job->songId === $song->id);

    app()->call([(new PrepareSong($song->id)), 'handle']);

    $song->refresh();
    expect($song->status)->toBe('versuri')
        ->and($song->duration)->toBe(28.15)
        ->and($song->lyrics_source)->toBe('lrc')
        ->and($song->lyrics[0])->toMatchArray(['id' => 'L1', 'text' => 'Cer deschis', 'section' => 'strofa', 'words' => [['Cer', 2], ['deschis', 2.5]]])
        ->and($song->lyrics[1])->toMatchArray(['id' => 'L2', 'text' => 'Mergem împreună', 'section' => 'refren'])
        ->and($footages[0]->refresh()->duration)->toBeNull()
        ->and($footages[3]->refresh()->duration)->toBe(28.15);
});

it('rejects uploads without audio or with insufficient footage before creating a song', function () {
    Storage::fake('local');
    Queue::fake();
    $input = studioUpload();
    unset($input['audio']);
    $input['footage'] = array_slice($input['footage'], 0, 3);

    $this->from('/studio')->post('/songs', $input)->assertRedirect('/studio')->assertSessionHasErrors([
        'audio' => 'Alege fișierul audio al piesei.',
        'footage' => 'Adaugă cel puțin 4 imagini sau filmări.',
    ]);

    expect(Song::query()->count())->toBe(0);
    Queue::assertNothingPushed();
});

it('records the missing LRC as a preparation error without probing the audio', function () {
    config(['seed.whisper.enabled' => false]);
    Storage::fake('local');
    Queue::fake();
    Process::fake();
    $input = studioUpload();
    unset($input['lrc']);
    $this->post('/songs', $input)->assertSessionHasNoErrors();
    $song = Song::query()->sole();

    app()->call([(new PrepareSong($song->id)), 'handle']);

    expect($song->refresh()->status)->toBe('eroare')
        ->and($song->error)->toBe('Încarcă și fișierul LRC al piesei. Transcrierea automată nu este disponibilă încă.');
    Process::assertNothingRan();
});

it('uploads a song without an LRC and reaches review with transcribed lyric rows', function (?string $lyrics) {
    config(['seed.whisper.enabled' => true]);
    Storage::fake('local');
    Queue::fake();
    Process::fake(fn () => Process::result('12.000000'));
    $input = studioUpload();
    unset($input['lrc']);
    if ($lyrics !== null) {
        $input['lyrics_text'] = $lyrics;
    }

    $this->get(route('studio'))->assertInertia(fn (Assert $page) => $page->where('transcription_available', true));
    $this->post('/songs', $input)->assertSessionHasNoErrors();
    $song = Song::query()->sole();
    expect(Storage::disk('local')->get("songs/{$song->id}/lyrics.txt"))->toBe($lyrics);
    $this->mock(WhisperTranscriber::class)->shouldReceive('transcribe')->once()
        ->with(Storage::disk('local')->path($song->audio_path), $lyrics)
        ->andReturnUsing(function () use ($song): array {
            expect($song->refresh()->prep_step)->toBe('transcriere');

            return [[
                'start' => 1.0, 'end' => 2.4, 'text' => 'Cer deschis',
                'words' => [
                    ['word' => ' Cer', 'start' => 1.0, 'end' => 1.4],
                    ['word' => ' deschis', 'start' => 1.5, 'end' => 2.4],
                ],
            ]];
        });

    Queue::assertPushedOn('default', PrepareSong::class, fn (PrepareSong $job) => $job->songId === $song->id && $job->timeout === 270);
    app()->call([(new PrepareSong($song->id)), 'handle']);

    $text = $lyrics ?? 'Cer deschis';
    expect($song->refresh()->lyrics)->toBe([[
        'id' => 'L1', 'start' => 1, 'end' => 2.7, 'text' => $text, 'section' => 'refren',
        'words' => [['Cer', 1], [explode(' ', $text)[1], 1.5]],
    ]]);
    $this->get(route('songs.show', $song))->assertInertia(fn (Assert $page) => $page->component('songs/Show')
        ->where('song.status', 'versuri')
        ->where('song.lyrics_source', 'transcriere')
        ->where('lyrics.0.text', $text));
    $this->post(route('songs.lyrics', $song), ['lyrics' => studioLyricInput($song)])->assertSessionHasNoErrors();
})->with([
    'audio only' => [null],
    'written lyrics' => ['Cer deschis!'],
]);

it('records a transcription error when Whisper fails or clean lyric rows are empty', function (?array $segments) {
    config(['seed.whisper.enabled' => true]);
    Storage::fake('local');
    Queue::fake();
    Process::fake(fn () => Process::result('12.000000'));
    $input = studioUpload();
    unset($input['lrc']);
    $this->post('/songs', $input)->assertSessionHasNoErrors();
    $song = Song::query()->sole();
    $this->mock(WhisperTranscriber::class)->shouldReceive('transcribe')->once()->andReturn($segments);

    app()->call([(new PrepareSong($song->id)), 'handle']);

    expect($song->refresh()->status)->toBe('eroare')
        ->and($song->lyrics_source)->toBeNull()
        ->and($song->error)->toBe('Nu am putut transcrie piesa. Încarcă fișierul LRC sau încearcă din nou.');
})->with([
    'runner failure' => [null],
    'no timed lyrics' => [[]],
]);

it('rejects written lyrics beyond the upload limit', function () {
    Queue::fake();
    $input = studioUpload();
    unset($input['lrc']);
    $input['lyrics_text'] = str_repeat('ă', 10001);

    $this->post('/songs', $input)->assertSessionHasErrors(['lyrics_text' => 'Versurile pot avea cel mult 10.000 de caractere.']);
    Queue::assertNothingPushed();
});

it('records an audio probe failure as a preparation error', function () {
    Storage::fake('local');
    Queue::fake();
    Process::fake(fn () => Process::result(errorOutput: 'Invalid media', exitCode: 1));
    $this->post('/songs', studioUpload())->assertSessionHasNoErrors();
    $song = Song::query()->sole();

    app()->call([(new PrepareSong($song->id)), 'handle']);

    expect($song->refresh()->status)->toBe('eroare')
        ->and($song->error)->toBe('Nu am putut citi fișierul audio. Verifică fișierul și încarcă piesa din nou.');
});

it('saves corrected text and times with stable IDs and preserves word times with the same word count', function () {
    $song = studioReviewSong();
    $rows = studioLyricInput($song);
    $rows[0]['text'] = 'Zare curată';
    $rows[0]['start'] = '2.10';
    $rows[0]['end'] = '5.00';
    $rows[0]['section'] = 'refren';
    unset($rows[1]);

    $this->post(route('songs.lyrics', $song), ['lyrics' => $rows])
        ->assertRedirect(route('songs.show', $song))
        ->assertSessionHasNoErrors();

    expect($song->refresh()->lyrics)->toBe([[
        'id' => 'L1', 'start' => 2.1, 'end' => 5, 'text' => 'Zare curată', 'section' => 'refren',
        'words' => [['Zare', 2], ['curată', 2.5]],
    ]]);
});

it('drops word times when a correction changes the word count', function () {
    $song = studioReviewSong();
    $rows = studioLyricInput($song);
    $rows[0]['text'] = 'Cer larg deschis';

    $this->post(route('songs.lyrics', $song), ['lyrics' => $rows])->assertSessionHasNoErrors();

    expect($song->refresh()->lyrics[0])->not->toHaveKey('words');
});

it('rejects invalid lyric edits without changing stored rows', function (string $field, mixed $value, string $error) {
    $song = studioReviewSong()->refresh();
    $original = $song->lyrics;
    $rows = studioLyricInput($song);
    data_set($rows, $field, $value);

    $this->post(route('songs.lyrics', $song), ['lyrics' => $rows])->assertSessionHasErrors($error);

    expect($song->refresh()->lyrics)->toBe($original);
})->with([
    'overlap' => ['1.start', 3, 'lyrics.1.start'],
    'inverted row' => ['0.end', 1, 'lyrics.0.start'],
    'introduced ID' => ['1.id', 'L3', 'lyrics.1.id'],
    'duplicate ID' => ['1.id', 'L1', 'lyrics.1.id'],
    'empty text' => ['1.text', ' ', 'lyrics.1.text'],
    'invalid section' => ['1.section', 'intro', 'lyrics.1.section'],
]);

it('does not save lyrics outside review and only enqueues one batch for a repeated submit', function () {
    Queue::fake();
    $song = studioReviewSong();

    $this->post(route('songs.generate', $song))->assertRedirect(route('songs.show', $song));
    expect($song->refresh()->status)->toBe('analiza');

    $this->post(route('songs.generate', $song))->assertSessionHasErrors('batch');
    $this->post(route('songs.lyrics', $song), ['lyrics' => studioLyricInput($song)])
        ->assertSessionHasErrors(['lyrics' => 'Versurile pot fi modificate doar în pasul de verificare.']);
    Queue::assertPushed(GenerateBatch::class, 1);
    Queue::assertPushedOn('priority', GenerateBatch::class, fn (GenerateBatch $job) => $job->songId === $song->id);

    $song->update(['status' => 'gata']);
    $this->post(route('songs.generate', $song))->assertRedirect(route('songs.show', $song));
    expect($song->refresh()->status)->toBe('analiza');
    Queue::assertPushed(GenerateBatch::class, 2);
});

it('renders the studio list and the lyric review page with their main props', function () {
    $first = studioReviewSong(['created_at' => now()->subMinute()]);
    $song = studioReviewSong([
        'title' => 'Cea mai nouă piesă',
        'is_stage' => true,
        'import_source' => ['youtube_id' => 'abcdefghijk'],
    ]);
    $footage = $song->footages()->create(['label' => 'Apus', 'path' => 'apus.mp4', 'poster_path' => 'apus.jpg', 'origin' => 'upload']);
    $song->footages()->create(['label' => 'Cer', 'path' => 'cer.png', 'thumb_path' => 'cer.png', 'origin' => 'upload']);

    $this->get(route('studio'))->assertInertia(fn (Assert $page) => $page->component('Studio')
        ->where('transcription_available', false)
        ->has('songs', 2)
        ->where('songs.0.id', $song->id)
        ->where('songs.0.duration', 28)
        ->where('songs.0.is_stage', true)
        ->where('songs.0.lyrics_source', 'lrc')
        ->where('songs.0.from_link', true)
        ->where('songs.0.cover_url', route('media.songs.footage', [$song, $footage], absolute: false))
        ->where('songs.0.has_batch', false)
        ->where('songs.1.id', $first->id)
        ->where('songs.1.cover_url', null));
    $this->get(route('songs.show', $song))->assertInertia(fn (Assert $page) => $page->component('songs/Show')
        ->where('song.id', $song->id)
        ->where('song.is_stage', true)
        ->where('song.status', 'versuri')
        ->where('has_kit', false)
        ->where('lyrics.0.text', 'Cer deschis')
        ->where('footages.0.label', 'Apus')
        ->where('footages.0.thumbnail_url', route('media.songs.footage', [$song, $footage], absolute: false))
        ->where('audio_url', route('media.songs.audio', $song, absolute: false))
        ->where('batch', null));
});

it('serves private song audio and footage with byte ranges and checks footage ownership', function () {
    $disk = Storage::fake('local');
    $song = studioReviewSong(['audio_path' => 'songs/track.mp3']);
    $other = studioReviewSong();
    $footage = $song->footages()->create(['label' => 'Apus', 'path' => 'songs/apus.png', 'thumb_path' => 'songs/apus.png', 'origin' => 'upload']);
    $disk->put($song->audio_path, '0123456789');
    $disk->put($footage->path, '0123456789');

    foreach ([route('media.songs.audio', $song), route('media.songs.footage', [$song, $footage])] as $url) {
        $this->get($url)->assertOk();
        $this->get($url, ['Range' => 'bytes=2-5'])
            ->assertStatus(206)
            ->assertHeader('Content-Range', 'bytes 2-5/10')
            ->assertHeader('Content-Length', '4');
    }

    $this->get(route('media.songs.footage', [$other, $footage]))->assertNotFound();
    $this->get(route('media.songs.audio', $other))->assertNotFound();
});
