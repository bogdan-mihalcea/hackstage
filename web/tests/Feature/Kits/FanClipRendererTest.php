<?php

use App\Kits\Render\FanClipInput;
use App\Kits\Render\FanClipRenderer;
use App\Kits\Render\FanClipRenderException;

function kitsBinary(string $name): string
{
    $envName = strtoupper($name).'_BINARY';
    $configured = getenv($envName);

    if (is_string($configured) && $configured !== '') {
        return $configured;
    }

    $homebrew = '/opt/homebrew/bin/'.$name;

    return is_executable($homebrew) ? $homebrew : $name;
}

function kitsBinaryAvailable(string $binary): bool
{
    if (str_contains($binary, DIRECTORY_SEPARATOR)) {
        return is_executable($binary);
    }

    $process = proc_open(['which', $binary], [0 => ['file', '/dev/null', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);

    if (! is_resource($process)) {
        return false;
    }

    stream_get_contents($pipes[1]);
    fclose($pipes[1]);
    stream_get_contents($pipes[2]);
    fclose($pipes[2]);

    return proc_close($process) === 0;
}

/** @param array<int, string> $command */
function kitsRun(array $command): string
{
    $process = proc_open($command, [0 => ['file', '/dev/null', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);

    if (! is_resource($process)) {
        throw new RuntimeException('Nu am putut porni comanda de test.');
    }

    $stdout = stream_get_contents($pipes[1]);
    fclose($pipes[1]);
    $stderr = stream_get_contents($pipes[2]);
    fclose($pipes[2]);
    $exitCode = proc_close($process);

    if ($exitCode !== 0) {
        throw new RuntimeException(trim((string) $stderr));
    }

    return (string) $stdout."\n".(string) $stderr;
}

/** @return array<string, mixed> */
function kitsProbe(string $path): array
{
    $json = kitsRun([kitsBinary('ffprobe'), '-v', 'error', '-show_streams', '-show_format', '-of', 'json', $path]);

    return json_decode($json, true, flags: JSON_THROW_ON_ERROR);
}

function kitsMakeFragment(string $path, float $duration = 12, bool $silence = true): string
{
    $input = $silence ? 'anullsrc=channel_layout=stereo:sample_rate=48000' : 'sine=frequency=440:sample_rate=48000';
    kitsRun([
        kitsBinary('ffmpeg'), '-y', '-hide_banner', '-loglevel', 'error', '-nostats',
        '-f', 'lavfi', '-i', $input, '-t', (string) $duration, '-c:a', 'aac', '-b:a', '192k', $path,
    ]);

    return $path;
}

function kitsMakeVideo(string $path, float $duration, bool $cameraTone = false, string $size = '1920x1080'): string
{
    $command = [
        kitsBinary('ffmpeg'), '-y', '-hide_banner', '-loglevel', 'error', '-nostats',
        '-f', 'lavfi', '-i', "testsrc2=size={$size}:rate=30:duration={$duration}",
    ];

    if ($cameraTone) {
        $command = [...$command, '-f', 'lavfi', '-i', "sine=frequency=880:sample_rate=48000:duration={$duration}"];
    }

    $command = [...$command, '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p'];

    if ($cameraTone) {
        $command = [...$command, '-c:a', 'aac', '-b:a', '192k'];
    } else {
        $command[] = '-an';
    }

    $command = [...$command, '-t', (string) $duration, $path];
    kitsRun($command);

    return $path;
}

function kitsRemoveDirectory(string $directory): void
{
    if (! is_dir($directory)) {
        return;
    }

    foreach (new FilesystemIterator($directory) as $entry) {
        if ($entry->isDir() && ! $entry->isLink()) {
            kitsRemoveDirectory($entry->getPathname());
        } else {
            @unlink($entry->getPathname());
        }
    }

    @rmdir($directory);
}

beforeEach(function () {
    if (! kitsBinaryAvailable(kitsBinary('ffmpeg')) || ! kitsBinaryAvailable(kitsBinary('ffprobe'))) {
        $this->markTestSkipped('FFmpeg și ffprobe sunt necesare pentru acest test.');
    }

    $this->kitsDirectory = sys_get_temp_dir().'/seed-kits-'.bin2hex(random_bytes(6));
    mkdir($this->kitsDirectory, 0775, true);
});

afterEach(function () {
    kitsRemoveDirectory($this->kitsDirectory);
});

it('Kits renderer normalizes phone footage to vertical H.264 and keeps only fragment audio', function () {
    $footage = kitsMakeVideo($this->kitsDirectory.'/camera.mp4', 5, cameraTone: true);
    $fragment = kitsMakeFragment($this->kitsDirectory.'/fragment.m4a', 5);
    $result = (new FanClipRenderer)->render(new FanClipInput(
        footagePath: $footage,
        fragmentAudioPath: $fragment,
        lyrics: [['id' => 'line-1', 'start' => 0, 'end' => 4.8, 'text' => 'Și inimile spun: rămâi']],
        maxSeconds: 8,
        aiLabel: 'Montaj asistat de AI',
        outputDirectory: $this->kitsDirectory.'/output',
    ));

    $probe = kitsProbe($result->outputPath);
    $streams = $probe['streams'];
    $video = collect($streams)->firstWhere('codec_type', 'video');
    $audio = collect($streams)->where('codec_type', 'audio')->values();
    $tags = array_change_key_case($probe['format']['tags'] ?? [], CASE_LOWER);

    expect($video['codec_name'])->toBe('h264')
        ->and($video['profile'])->toBe('High')
        ->and($video['width'])->toBe(1080)
        ->and($video['height'])->toBe(1920)
        ->and($video['pix_fmt'])->toBe('yuv420p')
        ->and($video['avg_frame_rate'])->toBe('30/1')
        ->and($audio)->toHaveCount(1)
        ->and($audio[0]['codec_name'])->toBe('aac')
        ->and((float) $probe['format']['duration'])->toBeGreaterThanOrEqual(4.9)
        ->and((float) $probe['format']['duration'])->toBeLessThanOrEqual(5.2)
        ->and($tags['comment'] ?? null)->toBe('Montaj asistat de AI')
        ->and($tags['description'] ?? null)->toBe('Montaj asistat de AI')
        ->and(is_file($result->posterPath))->toBeTrue();

    $volume = kitsRun([
        kitsBinary('ffmpeg'), '-hide_banner', '-loglevel', 'info', '-i', $result->outputPath,
        '-af', 'volumedetect', '-f', 'null', '-',
    ]);
    preg_match('/mean_volume:\s*(-?[0-9.]+) dB/', $volume, $matches);
    expect(isset($matches[1]))->toBeTrue()
        ->and((float) $matches[1])->toBeLessThan(-75);

    file_put_contents(sys_get_temp_dir().'/kits-render-a-ms.txt', (string) $result->renderMs);
});

it('Kits renderer applies portrait rotation metadata once', function () {
    $raw = $this->kitsDirectory.'/portrait-raw.mp4';
    $rotated = $this->kitsDirectory.'/portrait-rotated.mp4';
    kitsRun([
        kitsBinary('ffmpeg'), '-y', '-hide_banner', '-loglevel', 'error', '-nostats',
        '-f', 'lavfi', '-i', 'color=c=black:s=720x1280:r=30:d=5',
        '-vf', 'drawbox=x=0:y=0:w=360:h=1280:color=red:t=fill',
        '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-an', $raw,
    ]);
    kitsRun([
        kitsBinary('ffmpeg'), '-y', '-hide_banner', '-loglevel', 'error', '-nostats',
        '-display_rotation', '90', '-i', $raw, '-c', 'copy', $rotated,
    ]);

    $inputProbe = kitsProbe($rotated);
    $inputVideo = collect($inputProbe['streams'])->firstWhere('codec_type', 'video');
    expect((float) ($inputVideo['tags']['rotate'] ?? $inputVideo['side_data_list'][0]['rotation'] ?? 0))->not->toBe(0.0);

    $fragment = kitsMakeFragment($this->kitsDirectory.'/fragment.m4a', 5);
    $result = (new FanClipRenderer)->render(new FanClipInput(
        footagePath: $rotated,
        fragmentAudioPath: $fragment,
        lyrics: [],
        maxSeconds: 8,
        aiLabel: 'Montaj asistat de AI',
        outputDirectory: $this->kitsDirectory.'/output',
    ));

    $probe = kitsProbe($result->outputPath);
    $video = collect($probe['streams'])->firstWhere('codec_type', 'video');
    expect($video['width'])->toBe(1080)->and($video['height'])->toBe(1920);

    $samples = [];

    foreach ([480, 1440] as $y) {
        $pixel = $this->kitsDirectory.'/pixel-'.$y.'.rgb';
        kitsRun([
            kitsBinary('ffmpeg'), '-y', '-hide_banner', '-loglevel', 'error', '-ss', '0.5', '-i', $result->outputPath,
            '-vf', "crop=1:1:540:{$y},format=rgb24", '-frames:v', '1', '-f', 'rawvideo', $pixel,
        ]);
        $rgb = file_get_contents($pixel);
        $samples[] = is_string($rgb) && strlen($rgb) >= 3 && ord($rgb[0]) > 150 && ord($rgb[1]) < 100 && ord($rgb[2]) < 100;
    }

    expect(in_array(true, $samples, true))->toBeTrue();
    expect(count(array_filter($samples)))->toBe(1);
});

it('Kits renderer rejects a two second camera video with the Romanian message', function () {
    $footage = kitsMakeVideo($this->kitsDirectory.'/short.mp4', 2);
    $fragment = kitsMakeFragment($this->kitsDirectory.'/fragment.m4a', 8);

    try {
        (new FanClipRenderer)->render(new FanClipInput(
            footagePath: $footage,
            fragmentAudioPath: $fragment,
            lyrics: [],
            maxSeconds: 8,
            aiLabel: 'Montaj asistat de AI',
            outputDirectory: $this->kitsDirectory.'/output',
        ));
        $this->fail('Filmarea scurtă trebuia respinsă.');
    } catch (FanClipRenderException $exception) {
        expect($exception->getMessage())->toBe('Filmarea are sub 3 secunde. Filmează puțin mai mult.');
    }
});

it('Kits renderer rejects a file without a video stream', function () {
    $audioOnly = kitsMakeFragment($this->kitsDirectory.'/audio-only.m4a', 5);
    $fragment = kitsMakeFragment($this->kitsDirectory.'/fragment.m4a', 8);

    try {
        (new FanClipRenderer)->render(new FanClipInput(
            footagePath: $audioOnly,
            fragmentAudioPath: $fragment,
            lyrics: [],
            maxSeconds: 8,
            aiLabel: 'Montaj asistat de AI',
            outputDirectory: $this->kitsDirectory.'/output',
        ));
        $this->fail('Fișierul fără video trebuia respins.');
    } catch (FanClipRenderException $exception) {
        expect($exception->getMessage())->toBe('Fișierul nu conține o filmare video.');
    }
});

it('Kits renderer trims long footage to the limit and returns its warning', function () {
    $footage = kitsMakeVideo($this->kitsDirectory.'/long.mp4', 12);
    $fragment = kitsMakeFragment($this->kitsDirectory.'/fragment.m4a', 12);
    $result = (new FanClipRenderer)->render(new FanClipInput(
        footagePath: $footage,
        fragmentAudioPath: $fragment,
        lyrics: [],
        maxSeconds: 8,
        aiLabel: 'Montaj asistat de AI',
        outputDirectory: $this->kitsDirectory.'/output',
    ));

    expect($result->duration)->toBe(8.0)
        ->and($result->warning)->toBe('Am păstrat primele 8 secunde din filmare.');
    expect((float) kitsProbe($result->outputPath)['format']['duration'])->toBeGreaterThanOrEqual(7.9)
        ->and((float) kitsProbe($result->outputPath)['format']['duration'])->toBeLessThanOrEqual(8.1);
});

it('Kits renderer converts an HLG HEVC clip to BT.709 when libx265 is available', function () {
    $encoders = kitsRun([kitsBinary('ffmpeg'), '-hide_banner', '-encoders']);

    if (! str_contains($encoders, 'libx265')) {
        $this->markTestSkipped('libx265 nu este disponibil în acest build FFmpeg.');
    }

    $footage = $this->kitsDirectory.'/hlg.mp4';
    kitsRun([
        kitsBinary('ffmpeg'), '-y', '-hide_banner', '-loglevel', 'error', '-nostats',
        '-f', 'lavfi', '-i', 'testsrc2=size=320x240:rate=30:duration=3',
        '-vf', 'format=yuv420p10le,setparams=color_primaries=bt2020:color_trc=arib-std-b67:colorspace=bt2020nc:range=limited',
        '-c:v', 'libx265', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p10le',
        '-color_primaries', 'bt2020', '-color_trc', 'arib-std-b67', '-colorspace', 'bt2020nc', '-an', $footage,
    ]);
    $fragment = kitsMakeFragment($this->kitsDirectory.'/fragment.m4a', 3);
    $result = (new FanClipRenderer)->render(new FanClipInput(
        footagePath: $footage,
        fragmentAudioPath: $fragment,
        lyrics: [],
        maxSeconds: 8,
        aiLabel: 'Montaj asistat de AI',
        outputDirectory: $this->kitsDirectory.'/output',
    ));
    $probe = kitsProbe($result->outputPath);
    $video = collect($probe['streams'])->firstWhere('codec_type', 'video');

    expect($video['color_transfer'])->toBe('bt709')
        ->and($result->warning)->toContain('Filmarea era HDR');
});
