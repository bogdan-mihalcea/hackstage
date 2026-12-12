<?php

use App\Kits\FanClip;
use App\Kits\Kit;
use App\Kits\KitOpen;
use App\Kits\RenderFanClip;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Str;
use Illuminate\Testing\TestResponse;
use Symfony\Component\Process\ExecutableFinder;
use Symfony\Component\Process\Process;

function fanClipBinary(string $name): string
{
    $configured = getenv(strtoupper($name).'_BINARY');
    if (is_string($configured) && $configured !== '') {
        return $configured;
    }

    $homebrew = '/opt/homebrew/bin/'.$name;

    return is_executable($homebrew) ? $homebrew : (new ExecutableFinder)->find($name) ?? $name;
}

function fanClipRun(array $command): void
{
    $process = new Process($command);
    $process->setTimeout(45);
    $process->mustRun();
}

function fanClipMakeVideo(string $path, float $duration): string
{
    fanClipRun([
        fanClipBinary('ffmpeg'), '-y', '-hide_banner', '-loglevel', 'error', '-nostats',
        '-f', 'lavfi', '-i', "testsrc2=size=320x240:rate=30:duration={$duration}",
        '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-an',
        '-movflags', '+faststart', '-t', (string) $duration, $path,
    ]);

    return $path;
}

function fanClipUploadFile(string $source, string $extension = 'mp4'): UploadedFile
{
    $path = sys_get_temp_dir().'/seed-upload-'.Str::uuid().'.'.$extension;
    copy($source, $path);

    return new UploadedFile($path, 'fan.'.$extension, $extension === 'mov' ? 'video/quicktime' : 'video/mp4', null, true);
}

function fanClipOpenKit(Kit $kit, string $key): KitOpen
{
    return KitOpen::query()->create([
        'kit_id' => $kit->id,
        'version_id' => $kit->version_id,
        'key_hash' => hash('sha256', $key),
        'source' => 'aplicatie',
        'entry' => 'qr',
    ]);
}

function fanClipCreateUpload(Kit $kit, string $key, string $requestId, string $videoPath, array $fields = []): TestResponse
{
    return test()->withHeader('X-Fan-Key', $key)->post('/api/k/'.$kit->token.'/fan-clips', [
        'video' => fanClipUploadFile($videoPath),
        'duration_ms' => 5000,
        'audio_offset_ms' => 0,
        'source' => 'camera',
        'request_id' => $requestId,
        ...$fields,
    ]);
}

beforeEach(function () {
    if (! is_executable(fanClipBinary('ffmpeg')) || ! is_executable(fanClipBinary('ffprobe'))) {
        $this->markTestSkipped('FFmpeg și ffprobe sunt necesare pentru testele clipurilor fanilor.');
    }

    $this->fanClipTempDirectory = sys_get_temp_dir().'/seed-fan-clips-'.Str::uuid();
    mkdir($this->fanClipTempDirectory, 0775, true);
    $this->fanClipVideoPath = fanClipMakeVideo($this->fanClipTempDirectory.'/five-seconds.mp4', 5);
    $audioPath = $this->fanClipTempDirectory.'/fragment.m4a';
    fanClipRun([
        fanClipBinary('ffmpeg'), '-y', '-hide_banner', '-loglevel', 'error', '-nostats',
        '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=8',
        '-c:a', 'aac', '-b:a', '128k', $audioPath,
    ]);

    $this->fanClipToken = 'f'.substr(str_replace('-', '', Str::uuid()->toString()), 0, 9);
    $kitDirectory = storage_path('app/kits/'.$this->fanClipToken);
    mkdir($kitDirectory, 0775, true);
    copy($audioPath, $kitDirectory.'/fragment.m4a');

    $fixture = json_decode((string) file_get_contents(base_path('../app/src/fixtures/kit-open.json')), true, flags: JSON_THROW_ON_ERROR);
    $this->fanClipKit = Kit::query()->create([
        'token' => $this->fanClipToken,
        'version_id' => $fixture['version_id'],
        'title' => $fixture['title'],
        'artist' => $fixture['artist'],
        'fan_prompt' => $fixture['fan_prompt'],
        'fragment_start' => 0,
        'fragment_end' => 8,
        'duration' => 8,
        'audio_path' => 'kits/'.$this->fanClipToken.'/fragment.m4a',
        'lyrics' => $fixture['lyrics'],
        'clip_video_path' => null,
        'clip_poster_path' => null,
        'ai_label' => $fixture['ai_label'],
    ]);
});

afterEach(function () {
    foreach (FanClip::query()->pluck('id') as $id) {
        File::deleteDirectory(storage_path('app/fan-clips/'.$id));
    }

    File::deleteDirectory(storage_path('app/kits/'.$this->fanClipToken));
    File::deleteDirectory($this->fanClipTempDirectory);
});

it('uploads a fan video, stores it at the contract path, and queues priority rendering', function () {
    Queue::fake();
    fanClipOpenKit($this->fanClipKit, 'fan-A');
    $requestId = (string) Str::uuid();

    $response = fanClipCreateUpload($this->fanClipKit, 'fan-A', $requestId, $this->fanClipVideoPath);
    $payload = $response->assertOk()->json();

    expect(array_keys($payload))->toBe(['status', 'request_id', 'fan_clip_id'])
        ->and($payload['status'])->toBe('in_lucru')
        ->and($payload['request_id'])->toBe($requestId);

    $clip = FanClip::query()->findOrFail($payload['fan_clip_id']);
    expect($clip->upload_path)->toBe('fan-clips/'.$clip->id.'/upload.mp4')
        ->and(is_file(storage_path('app/'.$clip->upload_path)))->toBeTrue();
    Queue::assertPushedOn('priority', RenderFanClip::class);
});

it('returns the same clip for repeated uploads and rejects a changed body', function () {
    Queue::fake();
    fanClipOpenKit($this->fanClipKit, 'fan-A');
    $requestId = (string) Str::uuid();

    $first = fanClipCreateUpload($this->fanClipKit, 'fan-A', $requestId, $this->fanClipVideoPath)
        ->assertOk()->json('fan_clip_id');
    $repeat = fanClipCreateUpload($this->fanClipKit, 'fan-A', $requestId, $this->fanClipVideoPath)
        ->assertOk()->json('fan_clip_id');
    $changed = fanClipCreateUpload($this->fanClipKit, 'fan-A', $requestId, $this->fanClipVideoPath, ['audio_offset_ms' => 125])
        ->assertConflict()
        ->assertExactJson(['message' => 'Identificatorul cererii a fost folosit pentru altă filmare.']);

    expect($repeat)->toBe($first)
        ->and(FanClip::query()->where('request_id', $requestId)->count())->toBe(1)
        ->and($changed->status())->toBe(409);
});

it('requires a prior kit open and rejects filmings shorter than three seconds', function () {
    Queue::fake();
    $noOpen = fanClipCreateUpload($this->fanClipKit, 'fan-A', (string) Str::uuid(), $this->fanClipVideoPath)
        ->assertStatus(409)
        ->assertExactJson(['message' => 'Deschide kitul înainte să trimiți filmarea.']);

    fanClipOpenKit($this->fanClipKit, 'fan-A');
    $twoSeconds = fanClipMakeVideo($this->fanClipTempDirectory.'/two-seconds.mp4', 2);
    $short = fanClipCreateUpload($this->fanClipKit, 'fan-A', (string) Str::uuid(), $twoSeconds)
        ->assertStatus(422)
        ->assertExactJson(['message' => 'Filmarea are sub 3 secunde. Filmează puțin mai mult.']);

    expect($noOpen->status())->toBe(409)
        ->and($short->status())->toBe(422)
        ->and(FanClip::query()->count())->toBe(0);
});

it('rejects an MP4 container that has no video stream', function () {
    Queue::fake();
    fanClipOpenKit($this->fanClipKit, 'fan-A');
    $audioOnlyPath = $this->fanClipTempDirectory.'/audio-only.mp4';
    fanClipRun([
        fanClipBinary('ffmpeg'), '-y', '-hide_banner', '-loglevel', 'error', '-nostats',
        '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=5',
        '-c:a', 'aac', '-t', '5', $audioOnlyPath,
    ]);

    fanClipCreateUpload($this->fanClipKit, 'fan-A', (string) Str::uuid(), $audioOnlyPath)
        ->assertStatus(422)
        ->assertExactJson(['message' => 'Fișierul nu conține o filmare video.']);

    expect(FanClip::query()->count())->toBe(0);
});

it('renders a video synchronously, returns signed HTTPS media URLs, and serves byte ranges', function () {
    config(['queue.default' => 'sync']);
    fanClipOpenKit($this->fanClipKit, 'fan-A');
    $upload = fanClipCreateUpload($this->fanClipKit, 'fan-A', (string) Str::uuid(), $this->fanClipVideoPath)
        ->assertOk()->json();

    $status = $this->withServerVariables([
        'HTTP_HOST' => 'seed.test',
        'HTTPS' => 'on',
        'HTTP_X_FORWARDED_PROTO' => 'https',
        'SERVER_PORT' => 443,
    ])
        ->withHeader('X-Fan-Key', 'fan-A')
        ->getJson('/api/fan-clips/'.$upload['fan_clip_id'])
        ->assertOk()
        ->assertJsonStructure(['id', 'status', 'message', 'warning', 'video_url', 'poster_url', 'render_ms', 'display_consent'])
        ->json();

    expect($status['status'])->toBe('gata')
        ->and($status['message'])->toBeNull()
        ->and($status['video_url'])->toStartWith('https://seed.test/api/fan-clips/'.$upload['fan_clip_id'].'/video?')
        ->and($status['poster_url'])->toStartWith('https://seed.test/api/fan-clips/'.$upload['fan_clip_id'].'/poster?')
        ->and($status['render_ms'])->toBeInt();

    $video = $this->withHeader('X-Fan-Key', 'fan-A')->withHeader('Range', 'bytes=0-31')->get($status['video_url']);
    $video->assertStatus(206);
    expect($video->headers->get('Content-Range'))->toMatch('/^bytes 0-31\/\d+$/');
    $this->flushHeaders()->withHeader('X-Fan-Key', 'fan-A')->get($status['poster_url'])->assertOk();
});

it('hides a fan clip from a second phone on status, video, poster, and consent', function () {
    Queue::fake();
    $open = fanClipOpenKit($this->fanClipKit, 'fan-A');
    $payload = fanClipCreateUpload($this->fanClipKit, 'fan-A', (string) Str::uuid(), $this->fanClipVideoPath)->assertOk()->json();
    $clip = FanClip::query()->findOrFail($payload['fan_clip_id']);
    $clipDirectory = storage_path('app/fan-clips/'.$clip->id);
    file_put_contents($clipDirectory.'/ready.mp4', 'private video');
    file_put_contents($clipDirectory.'/ready.jpg', 'private poster');
    $clip->forceFill([
        'status' => 'gata',
        'output_path' => 'fan-clips/'.$clip->id.'/ready.mp4',
        'poster_path' => 'fan-clips/'.$clip->id.'/ready.jpg',
    ])->save();
    $urls = $this->withHeader('X-Fan-Key', 'fan-A')->getJson('/api/fan-clips/'.$clip->id)->assertOk()->json();

    $this->withHeader('X-Fan-Key', 'phone-B')->getJson('/api/fan-clips/'.$clip->id)
        ->assertNotFound()->assertExactJson(['message' => 'Clipul nu există sau nu e al tău.']);
    $this->withHeader('X-Fan-Key', 'phone-B')->get($urls['video_url'])
        ->assertNotFound()->assertExactJson(['message' => 'Clipul nu există sau nu e al tău.']);
    $this->withHeader('X-Fan-Key', 'phone-B')->get($urls['poster_url'])
        ->assertNotFound()->assertExactJson(['message' => 'Clipul nu există sau nu e al tău.']);
    $this->withHeader('X-Fan-Key', 'phone-B')->putJson('/api/fan-clips/'.$clip->id.'/consent', ['consent' => true])
        ->assertNotFound()->assertExactJson(['message' => 'Clipul nu există sau nu e al tău.']);

    expect($open->id)->toBe($clip->kit_open_id);
});

it('rejects expired and tampered signed media URLs', function () {
    Queue::fake();
    fanClipOpenKit($this->fanClipKit, 'fan-A');
    $payload = fanClipCreateUpload($this->fanClipKit, 'fan-A', (string) Str::uuid(), $this->fanClipVideoPath)->assertOk()->json();
    $clip = FanClip::query()->findOrFail($payload['fan_clip_id']);
    file_put_contents(storage_path('app/fan-clips/'.$clip->id.'/ready.mp4'), 'private video');
    $clip->forceFill(['output_path' => 'fan-clips/'.$clip->id.'/ready.mp4'])->save();
    $expiredUrl = URL::temporarySignedRoute('fan-clips.video', now()->subMinute(), ['fanClip' => $clip->id]);
    $validUrl = $this->withHeader('X-Fan-Key', 'fan-A')->getJson('/api/fan-clips/'.$clip->id)->assertOk()->json('video_url');
    $parts = parse_url($validUrl);
    parse_str($parts['query'] ?? '', $query);
    $query['signature'] = str_repeat('0', 64);
    $tamperedUrl = $parts['scheme'].'://'.$parts['host'].$parts['path'].'?'.http_build_query($query);

    $this->withHeader('X-Fan-Key', 'fan-A')->get($expiredUrl)->assertForbidden();
    $this->withHeader('X-Fan-Key', 'fan-A')->get($tamperedUrl)->assertForbidden();
});

it('sets and clears consent, counts saves, and counts kit share taps', function () {
    Queue::fake();
    fanClipOpenKit($this->fanClipKit, 'fan-A');
    $payload = fanClipCreateUpload($this->fanClipKit, 'fan-A', (string) Str::uuid(), $this->fanClipVideoPath)->assertOk()->json();
    $clipId = $payload['fan_clip_id'];

    $this->withHeader('X-Fan-Key', 'fan-A')->putJson('/api/fan-clips/'.$clipId.'/consent', ['consent' => true])
        ->assertExactJson(['id' => $clipId, 'display_consent' => true]);
    expect(FanClip::query()->findOrFail($clipId)->display_consent_at)->not->toBeNull();

    $this->withHeader('X-Fan-Key', 'fan-A')->putJson('/api/fan-clips/'.$clipId.'/consent', ['consent' => false])
        ->assertExactJson(['id' => $clipId, 'display_consent' => false]);
    expect(FanClip::query()->findOrFail($clipId)->display_consent_at)->toBeNull();

    $this->withHeader('X-Fan-Key', 'fan-A')->postJson('/api/fan-clips/'.$clipId.'/saved')->assertExactJson(['id' => $clipId, 'saved_count' => 1]);
    $this->withHeader('X-Fan-Key', 'fan-A')->postJson('/api/fan-clips/'.$clipId.'/saved')->assertExactJson(['id' => $clipId, 'saved_count' => 2]);
    $this->postJson('/api/k/'.$this->fanClipKit->token.'/share')->assertExactJson(['ok' => true]);
    $this->withHeader('X-Fan-Key', 'fan-A')->postJson('/api/k/'.$this->fanClipKit->token.'/share', ['fan_clip_id' => $clipId])->assertExactJson(['ok' => true]);
    $this->withHeader('X-Fan-Key', 'phone-B')->postJson('/api/k/'.$this->fanClipKit->token.'/share', ['fan_clip_id' => $clipId])
        ->assertNotFound()->assertExactJson(['message' => 'Clipul nu există sau nu e al tău.']);

    expect($this->fanClipKit->fresh()->share_count)->toBe(2)
        ->and(FanClip::query()->findOrFail($clipId)->saved_count)->toBe(2);
});

it('marks a renderer failure as final without leaking server details to the fan', function () {
    Queue::fake();
    fanClipOpenKit($this->fanClipKit, 'fan-A');
    $payload = fanClipCreateUpload($this->fanClipKit, 'fan-A', (string) Str::uuid(), $this->fanClipVideoPath)->assertOk()->json();
    $this->fanClipKit->forceFill(['audio_path' => 'kits/missing/fragment.m4a'])->save();

    (new RenderFanClip($payload['fan_clip_id']))->handle();

    $status = $this->withHeader('X-Fan-Key', 'fan-A')->getJson('/api/fan-clips/'.$payload['fan_clip_id'])
        ->assertOk()->json();
    expect($status['status'])->toBe('eroare')
        ->and($status['message'])->toBe('Nu am putut monta clipul. Filmarea rămâne pe telefon pentru o nouă încercare.');
});

it('marks an unhandled queue failure final with a Romanian fallback message', function () {
    Queue::fake();
    fanClipOpenKit($this->fanClipKit, 'fan-A');
    $payload = fanClipCreateUpload($this->fanClipKit, 'fan-A', (string) Str::uuid(), $this->fanClipVideoPath)
        ->assertOk()->json();
    $clip = FanClip::query()->findOrFail($payload['fan_clip_id']);
    $clip->forceFill(['status' => 'randare'])->save();

    (new RenderFanClip($clip->id))->failed(new RuntimeException('Worker failed'));

    $status = $this->withHeader('X-Fan-Key', 'fan-A')->getJson('/api/fan-clips/'.$clip->id)
        ->assertOk()->json();
    expect($status['status'])->toBe('eroare')
        ->and($status['message'])->toBe('Nu am putut monta clipul. Filmarea rămâne pe telefon pentru o nouă încercare.');
});

it('returns the owner-safe 404 when a fan key is missing', function () {
    Queue::fake();
    fanClipOpenKit($this->fanClipKit, 'fan-A');
    $payload = fanClipCreateUpload($this->fanClipKit, 'fan-A', (string) Str::uuid(), $this->fanClipVideoPath)->assertOk()->json();

    $this->withHeader('X-Fan-Key', '')->getJson('/api/fan-clips/'.$payload['fan_clip_id'])
        ->assertNotFound()->assertExactJson(['message' => 'Clipul nu există sau nu e al tău.']);
});
