<?php

use App\Jobs\GenerateBatch;
use App\Jobs\ImportSongAudio;
use App\Jobs\PrepareSong;
use App\Jobs\RenderVersion;
use App\Models\Song;
use App\Models\Version;
use App\Songs\ExpireStaleWork;
use App\Songs\Import\CutVideoFootage;
use App\Songs\Import\DownloadSongAudio;
use App\Songs\Import\DownloadSongVideo;
use App\Songs\Import\ResolveSongLink;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    config([
        'seed.link_import.enabled' => false,
        'seed.team_users' => 'echipa',
        'seed.local_is_team' => false,
        'inertia.ssr.enabled' => false,
    ]);
    Http::preventStrayRequests();
});

function enableStudioLinkImport(): void
{
    config(['seed.link_import.enabled' => true, 'seed.team_users' => '']);
}

function songImportForm(string $link = 'https://youtu.be/3asl6kNjkVE'): array
{
    return [
        'link' => $link,
        'rights' => '1',
        'lrc' => UploadedFile::fake()->createWithContent('versuri.txt', "[00:02.00]Cer deschis\n[00:06.00]Mergem împreună"),
        'footage' => [
            UploadedFile::fake()->image('cer.jpg'),
            UploadedFile::fake()->image('apus.jpg'),
            UploadedFile::fake()->image('lumini.jpg'),
            UploadedFile::fake()->image('noapte.jpg'),
        ],
        'labels' => ['Apus'],
    ];
}

function fakeSpotifyTrack(): void
{
    Http::fake([
        'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT' => Http::response(<<<'HTML'
            <html lang="en"><head>
              <meta property="og:title" content="Drumul &amp; marea">
              <meta content="Piese de Hârtie · Peisaje de seară · Song · 2026" property="og:description">
            </head></html>
            HTML),
    ]);
}

function importedAudioFixture(): array
{
    $directory = sys_get_temp_dir().'/seed-link-import-test-'.bin2hex(random_bytes(8));
    mkdir($directory, 0700);
    $path = $directory.'/audio.m4a';
    file_put_contents($path, 'fake audio');

    return ['path' => $path, 'metadata' => [
        'id' => '3asl6kNjkVE',
        'title' => 'Cer deschis | Video oficial',
        'uploader' => 'Canal de test',
        'duration' => 28,
        'track' => 'Cer deschis',
        'artist' => 'Artist din YouTube',
    ]];
}

function importedVideoFixture(int $count): array
{
    $directory = sys_get_temp_dir().'/seed-link-video-test-'.bin2hex(random_bytes(8));
    mkdir($directory, 0700);
    $video = $directory.'/source.mp4';
    file_put_contents($video, 'fake source video');
    $clips = [];
    foreach (range(1, $count) as $index) {
        $file = $directory."/clip-{$index}.mp4";
        $poster = $directory."/clip-{$index}.jpg";
        file_put_contents($file, 'fake clip');
        file_put_contents($poster, UploadedFile::fake()->image('poster.jpg')->get());
        $clips[] = ['file' => $file, 'poster' => $poster, 'start' => 17.5 * $index, 'duration' => 5.0];
    }

    return [$video, $clips];
}

it('rebuilds a canonical YouTube URL from a supported track link', function (string $link) {
    expect(app(ResolveSongLink::class)->resolve($link))->toBe([
        'source' => 'youtube',
        'target' => 'https://www.youtube.com/watch?v=3asl6kNjkVE',
    ]);
    Http::assertNothingSent();
})->with([
    'bare' => 'http://youtube.com/watch?v=3asl6kNjkVE',
    'standard' => 'https://www.youtube.com/watch?v=3asl6kNjkVE&list=PLabc&t=4',
    'mobile' => 'https://m.youtube.com/watch?v=3asl6kNjkVE',
    'music' => 'https://music.youtube.com/watch?v=3asl6kNjkVE&si=ignore-me',
    'shortened' => 'https://youtu.be/3asl6kNjkVE?si=ignore-me',
    'shorts' => 'https://www.youtube.com/shorts/3asl6kNjkVE',
    'embed' => 'https://www.youtube.com/embed/3asl6kNjkVE',
]);

it('looks up Spotify metadata only on the canonical track page', function (string $link) {
    fakeSpotifyTrack();

    expect(app(ResolveSongLink::class)->resolve($link))->toBe([
        'source' => 'spotify', 'target' => 'ytsearch1:Piese de Hârtie Drumul & marea',
        'title' => 'Drumul & marea', 'artist' => 'Piese de Hârtie',
    ]);
    Http::assertSentCount(1);
    Http::assertSent(fn ($request) => $request->url() === 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT');
})->with([
    'track' => 'http://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=ignore-me',
    'localized' => 'https://open.spotify.com/intl-ro/track/4cOdK2wGLETKBW3PvgPWqT',
]);

it('looks up an Apple Music track by ID and storefront', function (string $link) {
    $lookup = 'https://itunes.apple.com/lookup?id=1559523359&country=ro';
    Http::fake([$lookup => Http::response(['results' => [['trackName' => 'Cer deschis', 'artistName' => 'Piese de Hârtie']]])]);

    expect(app(ResolveSongLink::class)->resolve($link))->toBe([
        'source' => 'apple', 'target' => 'ytsearch1:Piese de Hârtie Cer deschis',
        'title' => 'Cer deschis', 'artist' => 'Piese de Hârtie',
    ]);
    Http::assertSentCount(1);
    Http::assertSent(fn ($request) => $request->url() === $lookup);
})->with([
    'album with track' => 'https://music.apple.com/ro/album/3-originals/1559523357?i=1559523359',
    'song with slug' => 'https://music.apple.com/ro/song/cer-deschis/1559523359',
    'song without slug' => 'https://music.apple.com/ro/song/1559523359',
]);

it('rejects unsupported, ambiguous and non-track links before any request', function (string $link) {
    expect(fn () => app(ResolveSongLink::class)->resolve($link))->toThrow(DomainException::class);
    Http::assertNothingSent();
})->with([
    'other host' => 'https://example.test/track/4cOdK2wGLETKBW3PvgPWqT',
    'look-alike' => 'https://youtube.com.evil.test/watch?v=3asl6kNjkVE',
    'user-info' => 'https://user@www.youtube.com/watch?v=3asl6kNjkVE',
    'port' => 'https://www.youtube.com:443/watch?v=3asl6kNjkVE',
    'unsupported scheme' => 'ftp://youtu.be/3asl6kNjkVE',
    'playlist' => 'https://www.youtube.com/playlist?list=PLabc',
    'channel' => 'https://www.youtube.com/@artist',
    'video id in channel query' => 'https://www.youtube.com/@artist?v=3asl6kNjkVE',
    'malformed video ID' => 'https://www.youtube.com/watch?v[]=3asl6kNjkVE',
    'short ID' => 'https://youtu.be/short',
    'shortened channel path' => 'https://youtu.be/channel/3asl6kNjkVE',
    'Spotify album' => 'https://open.spotify.com/album/4cOdK2wGLETKBW3PvgPWqT',
    'Apple album' => 'https://music.apple.com/ro/album/3-originals/1559523357',
    'Apple malformed ID' => 'https://music.apple.com/ro/album/3-originals/1559523357?i[]=1559523359',
]);

it('stops metadata lookup on a redirect instead of searching without a title', function () {
    Http::fake([
        'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT' => Http::response('', 302, ['Location' => 'https://example.test']),
    ]);

    expect(fn () => app(ResolveSongLink::class)->resolve('https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT'))
        ->toThrow(DomainException::class, 'Nu am putut găsi titlul și artistul piesei din link.');
    Http::assertSentCount(1);
});

it('hides the link form and returns 404 when disabled or outside the team', function (bool $enabled, string $teamUsers) {
    config(['seed.link_import.enabled' => $enabled, 'seed.team_users' => $teamUsers]);
    Queue::fake();

    $this->get(route('studio'))->assertInertia(fn (Assert $page) => $page->where('link_import', false));
    $this->post(route('songs.import'), songImportForm())->assertNotFound();

    expect(Song::query()->count())->toBe(0);
    Queue::assertNothingPushed();
})->with([
    'disabled for team' => [false, ''],
    'enabled for non-team visitor' => [true, 'echipa'],
]);

it('requires rights confirmation and validates the track URL without network access', function () {
    enableStudioLinkImport();
    Queue::fake();
    $input = songImportForm('https://www.youtube.com/playlist?list=PLabc');
    unset($input['rights']);

    $this->from(route('studio'))->post(route('songs.import'), $input)
        ->assertRedirect(route('studio'))->assertSessionHasErrors([
            'link' => 'Alege linkul unei piese, nu al unei liste.',
            'rights' => 'Confirmă că ai dreptul să folosești piesa.',
        ]);

    expect(Song::query()->count())->toBe(0);
    Http::assertNothingSent();
    Queue::assertNothingPushed();
});

it('allows no footage only in link mode and still rejects partial footage', function () {
    enableStudioLinkImport();
    Storage::fake('local');
    Queue::fake();
    $input = songImportForm();
    $footage = $input['footage'];
    unset($input['footage']);

    $this->post(route('songs.store'), [
        'title' => 'Cer deschis',
        'artist' => 'Artist de test',
        'audio' => UploadedFile::fake()->create('song.m4a', 1, 'audio/mp4'),
    ])->assertSessionHasErrors(['footage']);

    $this->post(route('songs.import'), [...$input, 'footage' => [$footage[0]]])
        ->assertSessionHasErrors(['footage' => 'Adaugă cel puțin 4 imagini sau filmări.']);

    $this->post(route('songs.import'), [...$input, 'footage' => []])->assertSessionHasNoErrors();
    expect(Song::query()->sole()->footages()->count())->toBe(0);
    Queue::assertPushed(ImportSongAudio::class, 1);
    Queue::assertNotPushed(PrepareSong::class);
});

it('imports audio, saves attribution and reaches lyric review through the existing preparation', function (string $source, string $link, string $target, ?string $typedTitle, string $title, string $artist) {
    enableStudioLinkImport();
    fakeSpotifyTrack();
    Storage::fake('local');
    Queue::fake();
    Process::fake(fn () => Process::result('28.150000'));
    $this->get(route('studio'))->assertInertia(fn (Assert $page) => $page->where('link_import', true));

    $response = $this->post(route('songs.import'), [...songImportForm($link), 'title' => $typedTitle]);
    $song = Song::query()->sole();
    $response->assertRedirect(route('songs.show', $song))->assertSessionHasNoErrors();
    expect($song->title)->toBe($typedTitle ?? 'Piesă din link')
        ->and($song->artist)->toBe('Artist necunoscut')
        ->and($song->audio_path)->toBe('')
        ->and($song->is_stage)->toBeTrue()
        ->and($song->footages()->orderBy('id')->first()->label)->toBe('Apus');
    Storage::disk('local')->assertExists("songs/{$song->id}/lyrics.lrc");
    Http::assertNothingSent();
    Queue::assertPushedOn('default', ImportSongAudio::class, fn (ImportSongAudio $job) => $job->songId === $song->id);

    $audio = importedAudioFixture();
    $this->mock(DownloadSongVideo::class)->shouldNotReceive('download');
    $this->mock(DownloadSongAudio::class)->shouldReceive('download')->once()->with($target)->andReturnUsing(function () use ($audio, $song): array {
        expect($song->refresh()->prep_step)->toBe('descarcare');

        return $audio;
    });
    $import = Queue::pushed(ImportSongAudio::class)->sole();
    app()->call([$import, 'handle']);
    app()->call([$import, 'handle']);

    expect($song->refresh()->title)->toBe($title)
        ->and($song->artist)->toBe($artist)
        ->and($song->audio_path)->toBe("songs/{$song->id}/audio.m4a")
        ->and($song->import_source)->toBe([
            'link' => $link, 'source' => $source, 'youtube_id' => '3asl6kNjkVE',
            'youtube_title' => 'Cer deschis | Video oficial', 'channel' => 'Canal de test', 'searched' => $source !== 'youtube',
        ])
        ->and(is_dir(dirname($audio['path'])))->toBeFalse();
    Storage::disk('local')->assertExists($song->audio_path);
    Queue::assertPushedOn('default', PrepareSong::class, fn (PrepareSong $job) => $job->songId === $song->id);
    Queue::assertPushed(PrepareSong::class, 1);

    app()->call([Queue::pushed(PrepareSong::class)->sole(), 'handle']);

    $this->get(route('songs.show', $song))->assertInertia(fn (Assert $page) => $page->component('songs/Show')
        ->where('song.status', 'versuri')->where('song.lyrics_source', 'lrc')
        ->where('song.import_source.youtube_id', '3asl6kNjkVE')->where('song.import_source.searched', $source !== 'youtube'));
})->with([
    'YouTube' => ['youtube', 'https://youtu.be/3asl6kNjkVE', 'https://www.youtube.com/watch?v=3asl6kNjkVE', null, 'Cer deschis', 'Artist din YouTube'],
    'Spotify with a manual title' => ['spotify', 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT', 'ytsearch1:Piese de Hârtie Drumul & marea', 'Titlu ales', 'Titlu ales', 'Piese de Hârtie'],
]);

it('records a failed download in Romanian and skips preparation', function () {
    enableStudioLinkImport();
    Storage::fake('local');
    Queue::fake();
    $this->post(route('songs.import'), songImportForm())->assertSessionHasNoErrors();
    $song = Song::query()->sole();
    $this->mock(DownloadSongAudio::class)->shouldReceive('download')->once()->andThrow(new DomainException('Piesa depășește limita de 10 minute.'));

    app()->call([Queue::pushed(ImportSongAudio::class)->sole(), 'handle']);

    expect($song->refresh()->status)->toBe('eroare')
        ->and($song->prep_step)->toBeNull()
        ->and($song->error)->toBe('Piesa depășește limita de 10 minute.')
        ->and($song->audio_path)->toBe('');
    Queue::assertNotPushed(PrepareSong::class);
});

it('uses the audio source video to prepare eight clips and six bounded edit plans', function () {
    enableStudioLinkImport();
    Storage::fake('local');
    Queue::fake();
    Process::fake(fn ($process) => Process::result(str_ends_with(end($process->command), '.mp4') ? '5.000000' : '60.000000'));
    $input = songImportForm();
    unset($input['footage'], $input['labels']);
    $input['lrc'] = UploadedFile::fake()->createWithContent('lyrics.lrc', file_get_contents(database_path('demo/lyrics.lrc')));
    $this->post(route('songs.import'), $input)->assertSessionHasNoErrors();
    $song = Song::query()->sole();

    $audio = importedAudioFixture();
    [$video, $clips] = importedVideoFixture(8);
    $this->mock(DownloadSongAudio::class)->shouldReceive('download')->once()->andReturn($audio);
    $this->mock(DownloadSongVideo::class)->shouldReceive('download')->once()->with('3asl6kNjkVE')
        ->andReturnUsing(function () use ($song, $video): string {
            expect($song->refresh()->prep_step)->toBe('imagini')
                ->and($song->import_source['youtube_id'])->toBe('3asl6kNjkVE');
            Storage::disk('local')->assertExists($song->audio_path);

            return $video;
        });
    $this->mock(CutVideoFootage::class)->shouldReceive('cut')->once()->with($video)->andReturn($clips);

    app()->call([Queue::pushed(ImportSongAudio::class)->sole(), 'handle']);
    Queue::assertPushed(PrepareSong::class, 1);
    app()->call([Queue::pushed(PrepareSong::class)->sole(), 'handle']);

    $footages = $song->footages()->orderBy('id')->get()->keyBy('id');
    expect($song->refresh()->status)->toBe('versuri')
        ->and($footages)->toHaveCount(8)
        ->and($footages->pluck('label')->all())->toBe([
            'Videoclip 0:17', 'Videoclip 0:35', 'Videoclip 0:52', 'Videoclip 1:10',
            'Videoclip 1:27', 'Videoclip 1:45', 'Videoclip 2:02', 'Videoclip 2:20',
        ])
        ->and(is_dir(dirname($video)))->toBeFalse()
        ->and(is_dir(dirname($audio['path'])))->toBeFalse();
    foreach ($footages as $footage) {
        expect($footage->origin)->toBe('videoclip')
            ->and($footage->thumb_path)->toBeNull()
            ->and($footage->duration)->toBe(5.0);
        Storage::disk('local')->assertExists([$footage->path, $footage->poster_path]);
    }

    $thumbnail = route('media.songs.footage', [$song, $footages->first()], absolute: false);
    $this->get(route('songs.show', $song))->assertInertia(fn (Assert $page) => $page
        ->where('footages.0.thumbnail_url', $thumbnail));
    $this->get($thumbnail)->assertOk()->assertHeader('content-type', 'image/jpeg');

    app()->call([new GenerateBatch($song->id), 'handle']);
    Queue::assertPushed(RenderVersion::class, 6);
    foreach (Version::query()->get() as $version) {
        $plan = $version->plan;
        expect($plan['ai_label'])->toBe('Montaj asistat de AI');
        $cursor = 0;
        foreach ($plan['shots'] as $shot) {
            expect((int) round($shot['start'] * 100))->toBe($cursor)
                ->and(round($shot['in'] + $shot['duration'], 2))->toBeLessThanOrEqual($footages[$shot['footage_id']]->duration);
            $cursor += (int) round($shot['duration'] * 100);
        }
        expect($cursor)->toBe((int) round($plan['duration'] * 100));
    }
});

it('cleans up a failed video import and skips preparation', function (string $failure) {
    enableStudioLinkImport();
    Storage::fake('local');
    Queue::fake();
    $input = songImportForm();
    unset($input['footage']);
    $this->post(route('songs.import'), $input)->assertSessionHasNoErrors();
    $song = Song::query()->sole();
    $audio = importedAudioFixture();
    $this->mock(DownloadSongAudio::class)->shouldReceive('download')->once()->andReturn($audio);
    $download = $this->mock(DownloadSongVideo::class)->shouldReceive('download')->once()->with('3asl6kNjkVE');
    $video = null;
    if ($failure === 'download') {
        $download->andThrow(new DomainException('Video unavailable'));
        $this->mock(CutVideoFootage::class)->shouldNotReceive('cut');
    } else {
        [$video, $clips] = importedVideoFixture($failure === 'shortage' ? 3 : 4);
        $download->andReturn($video);
        $this->mock(CutVideoFootage::class)->shouldReceive('cut')->once()->with($video)->andReturnUsing(function () use ($failure, $clips, $song): array {
            if ($failure === 'storage') {
                unlink($clips[1]['poster']);
            }
            if ($failure === 'stale') {
                $song->update(['updated_at' => now()->subMinutes(20)]);
                app(ExpireStaleWork::class)->run(Song::query()->whereKey($song->id));
            }

            return $clips;
        });
    }

    app()->call([Queue::pushed(ImportSongAudio::class)->sole(), 'handle']);

    expect($song->refresh()->status)->toBe('eroare')
        ->and($song->prep_step)->toBeNull()
        ->and($song->error)->toBe($failure === 'stale' ? ExpireStaleWork::SONG_ERROR
            : 'Nu am putut lua imagini din videoclipul piesei. Adaugă tu imagini sau filmări și încearcă din nou.')
        ->and($song->audio_path)->toBe('')
        ->and($song->footages()->count())->toBe(0)
        ->and(is_dir(dirname($audio['path'])))->toBeFalse();
    if ($video !== null) {
        expect(is_dir(dirname($video)))->toBeFalse();
    }
    expect(Storage::disk('local')->allFiles("songs/{$song->id}"))->toBe(["songs/{$song->id}/lyrics.lrc"]);
    Queue::assertNotPushed(PrepareSong::class);
})->with(['download', 'shortage', 'storage', 'stale']);

it('discards the downloaded audio when stale work expires during the import', function () {
    enableStudioLinkImport();
    Storage::fake('local');
    Queue::fake();
    $this->post(route('songs.import'), songImportForm())->assertSessionHasNoErrors();
    $song = Song::query()->sole();
    $audio = importedAudioFixture();
    $this->mock(DownloadSongAudio::class)->shouldReceive('download')->once()->andReturnUsing(function () use ($song, $audio): array {
        $song->update(['updated_at' => now()->subMinutes(20)]);
        app(ExpireStaleWork::class)->run(Song::query()->whereKey($song->id));

        return $audio;
    });

    app()->call([Queue::pushed(ImportSongAudio::class)->sole(), 'handle']);

    expect($song->refresh()->status)->toBe('eroare')
        ->and($song->error)->toBe(ExpireStaleWork::SONG_ERROR)
        ->and($song->import_source)->toBeNull()
        ->and(is_dir(dirname($audio['path'])))->toBeFalse();
    Storage::disk('local')->assertMissing("songs/{$song->id}/audio.m4a");
    Queue::assertNotPushed(PrepareSong::class);
});
