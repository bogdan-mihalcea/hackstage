<?php

use App\Kits\IssueKit;
use App\Kits\Kit;
use App\Kits\KitOpen;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Symfony\Component\Process\ExecutableFinder;
use Symfony\Component\Process\Process;

function kitOpenFixture(): array
{
    $fixturePath = base_path('../app/src/fixtures/kit-open.json');

    return json_decode((string) file_get_contents($fixturePath), true, flags: JSON_THROW_ON_ERROR);
}

function createStoredKitForTest(string $token = 'demoKit001'): Kit
{
    $fixture = kitOpenFixture();
    $directory = storage_path('app/kits/'.$token);
    if (! is_dir($directory)) {
        mkdir($directory, 0775, true);
    }

    file_put_contents($directory.'/fragment.m4a', str_repeat('a', 2048));
    file_put_contents($directory.'/clip.mp4', 'approved clip');
    file_put_contents($directory.'/poster.jpg', 'approved poster');

    return Kit::query()->create([
        'token' => $token,
        'version_id' => $fixture['version_id'],
        'title' => $fixture['title'],
        'artist' => $fixture['artist'],
        'fan_prompt' => $fixture['fan_prompt'],
        'fragment_start' => 4,
        'fragment_end' => 12,
        'duration' => $fixture['duration'],
        'audio_path' => 'kits/'.$token.'/fragment.m4a',
        'lyrics' => $fixture['lyrics'],
        'clip_video_path' => 'kits/'.$token.'/clip.mp4',
        'clip_poster_path' => 'kits/'.$token.'/poster.jpg',
        'ai_label' => $fixture['ai_label'],
    ]);
}

test('kit open returns the mobile fixture keys with matching types', function () {
    $fixture = kitOpenFixture();
    createStoredKitForTest();

    $response = $this->withHeader('X-Fan-Key', 'fan-key-shape')
        ->postJson('/api/k/demoKit001/open', ['entry' => 'qr']);
    $payload = $response->assertOk()->json();

    $expectedKeys = array_values(array_unique([...array_keys($fixture), 'campaign']));
    $actualKeys = array_keys($payload);
    sort($expectedKeys);
    sort($actualKeys);

    expect($actualKeys)->toBe($expectedKeys)
        ->and($payload['version_id'])->toBeInt()
        ->and($payload['title'])->toBeString()
        ->and($payload['artist'])->toBeString()
        ->and($payload['fan_prompt'])->toBeString()
        ->and(gettype($payload['duration']))->toBe(gettype($fixture['duration']))
        ->and($payload['limits']['min_seconds'])->toBeInt()
        ->and(gettype($payload['limits']['max_seconds']))->toBe(gettype($fixture['limits']['max_seconds']))
        ->and($payload['audio_url'])->toStartWith('http://')
        ->and($payload['lyrics'])->toBeArray()
        ->and($payload['clip']['video_url'])->toBeString()
        ->and($payload['clip']['poster_url'])->toBeString()
        ->and($payload['layout']['center_y'])->toBeFloat()
        ->and($payload['layout']['max_width'])->toBeFloat()
        ->and($payload['layout']['font_size'])->toBeFloat()
        ->and($payload['ai_label'])->toBeString()
        ->and($payload['campaign'])->toBeNull();
});

test('repeating kit open with the same fan key creates one open', function () {
    createStoredKitForTest();

    $this->withHeader('X-Fan-Key', 'stable-fan-key')->postJson('/api/k/demoKit001/open', ['entry' => 'qr'])->assertOk();
    $this->withHeader('X-Fan-Key', 'stable-fan-key')->postJson('/api/k/demoKit001/open', ['entry' => 'link'])->assertOk();

    expect(KitOpen::query()->count())->toBe(1)
        ->and(KitOpen::query()->first()->key_hash)->toBe(hash('sha256', 'stable-fan-key'))
        ->and(KitOpen::query()->first()->entry)->toBe('qr');
});

test('different fan keys create separate kit opens', function () {
    createStoredKitForTest();

    $this->withHeader('X-Fan-Key', 'phone-one')->postJson('/api/k/demoKit001/open')->assertOk();
    $this->withHeader('X-Fan-Key', 'phone-two')->postJson('/api/k/demoKit001/open')->assertOk();

    expect(KitOpen::query()->count())->toBe(2);
});

test('kit open requires a fan key', function () {
    createStoredKitForTest();

    $this->postJson('/api/k/demoKit001/open')
        ->assertStatus(400)
        ->assertExactJson(['message' => 'Lipsește cheia de acces a fanului.']);
});

test('unknown kit token returns a Romanian JSON error', function () {
    $this->withHeader('X-Fan-Key', 'fan-key-unknown')
        ->postJson('/api/k/unknown001/open')
        ->assertNotFound()
        ->assertExactJson(['message' => 'Kitul nu există sau nu mai e valabil.']);
});

test('kit audio supports byte range requests', function () {
    createStoredKitForTest();

    $response = $this->withHeader('Range', 'bytes=0-99')->get('/api/k/demoKit001/audio');

    $response->assertStatus(206);
    expect($response->headers->get('Content-Range'))->toBe('bytes 0-99/2048');
});

test('IssueKit creates an AAC fragment at the requested duration', function () {
    $finder = new ExecutableFinder;
    $ffmpeg = $finder->find('ffmpeg');
    $ffprobe = $finder->find('ffprobe');
    if ($ffmpeg === null || $ffprobe === null) {
        $this->markTestSkipped('FFmpeg and ffprobe are required for the media duration test.');
    }

    $token = 'test'.Str::random(6);
    $sourcePath = sys_get_temp_dir().'/kit-source-'.Str::uuid().'.wav';
    $source = new Process([
        $ffmpeg,
        '-hide_banner',
        '-loglevel', 'error',
        '-y',
        '-f', 'lavfi',
        '-i', 'sine=frequency=440:sample_rate=44100:duration=2',
        '-c:a', 'pcm_s16le',
        $sourcePath,
    ]);
    $source->setTimeout(30);
    $source->mustRun();

    try {
        $kit = IssueKit::run(
            token: $token,
            version_id: 9001,
            title: 'Test song',
            artist: 'Test artist',
            fan_prompt: null,
            song_audio_path: $sourcePath,
            fragment_start: 0,
            fragment_end: 2,
            lyrics: [],
            clip_video_path: null,
            clip_poster_path: null,
            ai_label: 'Montaj asistat de AI',
        );

        $sameKit = IssueKit::run(
            token: $token,
            version_id: 9001,
            title: 'Changed title must be ignored',
            artist: 'Test artist',
            fan_prompt: null,
            song_audio_path: '/missing/idempotent-input.wav',
            fragment_start: 0,
            fragment_end: 2,
            lyrics: [],
            clip_video_path: null,
            clip_poster_path: null,
            ai_label: 'Montaj asistat de AI',
        );

        $outputPath = storage_path('app/'.$kit->audio_path);
        $probe = new Process([
            $ffprobe,
            '-v', 'error',
            '-show_entries', 'stream=codec_name',
            '-show_entries', 'format=duration',
            '-of', 'json',
            $outputPath,
        ]);
        $probe->mustRun();
        $metadata = json_decode($probe->getOutput(), true, flags: JSON_THROW_ON_ERROR);
        $duration = (float) $metadata['format']['duration'];

        expect($sameKit->id)->toBe($kit->id)
            ->and($sameKit->title)->toBe('Test song')
            ->and($metadata['streams'][0]['codec_name'])->toBe('aac')
            ->and($duration)->toBeGreaterThanOrEqual(1.8)
            ->and($duration)->toBeLessThanOrEqual(2.2);
    } finally {
        @unlink($sourcePath);
        File::deleteDirectory(storage_path('app/kits/'.$token));
    }
});

test('IssueKit keeps a fragment from the middle of the song audible', function () {
    $ffmpeg = (new ExecutableFinder)->find('ffmpeg');
    if ($ffmpeg === null) {
        $this->markTestSkipped('FFmpeg is required for the fragment loudness test.');
    }

    $token = 'test'.Str::random(6);
    $sourcePath = sys_get_temp_dir().'/kit-source-'.Str::uuid().'.wav';
    (new Process([
        $ffmpeg, '-hide_banner', '-loglevel', 'error', '-y',
        '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=44100:duration=12',
        '-c:a', 'pcm_s16le', $sourcePath,
    ]))->mustRun();

    try {
        $kit = IssueKit::run(
            token: $token,
            version_id: 9002,
            title: 'Test song',
            artist: 'Test artist',
            fan_prompt: null,
            song_audio_path: $sourcePath,
            fragment_start: 8,
            fragment_end: 11,
            lyrics: [],
            clip_video_path: null,
            clip_poster_path: null,
            ai_label: 'Montaj asistat de AI',
        );

        $volume = new Process([
            $ffmpeg, '-hide_banner', '-i', storage_path('app/'.$kit->audio_path),
            '-af', 'volumedetect', '-f', 'null', '-',
        ]);
        $volume->mustRun();
        preg_match('/mean_volume: (-?[\d.]+) dB/', $volume->getErrorOutput(), $match);

        expect($match)->not->toBeEmpty()
            ->and((float) $match[1])->toBeGreaterThan(-40.0);
    } finally {
        @unlink($sourcePath);
        File::deleteDirectory(storage_path('app/kits/'.$token));
    }
});
