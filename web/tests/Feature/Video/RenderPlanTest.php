<?php

use App\Video\RenderFailed;
use App\Video\RenderPlan;
use Illuminate\Support\Facades\File;
use Symfony\Component\Process\Process;

function videoTestHasCommand(string $binary): bool
{
    try {
        return (new Process([$binary, '-version']))->run() === 0;
    } catch (Throwable) {
        return false;
    }
}

function videoTestProbe(string $binary, string $videoPath): array
{
    $process = new Process([
        $binary,
        '-v', 'error',
        '-show_entries', 'stream=codec_type,codec_name,width,height,r_frame_rate,pix_fmt:stream_tags=language:format=duration:format_tags=comment',
        '-of', 'json',
        $videoPath,
    ]);
    $process->mustRun();

    return json_decode($process->getOutput(), true, flags: JSON_THROW_ON_ERROR);
}

it('creates lyric highlight sprites with timed and fallback words', function () {
    $ffmpeg = (string) config('video.ffmpeg');

    if (! videoTestHasCommand($ffmpeg)) {
        test()->markTestSkipped('FFmpeg is required for lyric rendering tests.');
    }

    if (! function_exists('imagettftext') || ! function_exists('imagecreatetruecolor')) {
        test()->markTestSkipped('GD with FreeType is required for lyric rendering tests.');
    }

    $temporaryDirectory = storage_path('framework/testing/video-'.bin2hex(random_bytes(5)));
    mkdir($temporaryDirectory, 0775, true);

    try {
        $method = new ReflectionMethod(RenderPlan::class, 'buildTextOverlays');
        $method->setAccessible(true);
        $overlays = $method->invoke(app(RenderPlan::class), [
            'format' => 'pov',
            'texts' => [
                [
                    'role' => 'vers',
                    'text' => 'Noaptea e',
                    'start' => 0.1,
                    'end' => 0.8,
                    'words' => [['Noaptea', 0.1], ['e', 0.45]],
                ],
                [
                    'role' => 'vers',
                    'text' => 'Mergem încet acasă',
                    'start' => 1.0,
                    'end' => 1.9,
                ],
            ],
        ], 2.0, $temporaryDirectory);

        expect($overlays)->toHaveCount(7);

        foreach ([
            $temporaryDirectory.'/text-0-dim.png',
            $temporaryDirectory.'/text-0-word-0.png',
            $temporaryDirectory.'/text-0-word-1.png',
            $temporaryDirectory.'/text-1-dim.png',
            $temporaryDirectory.'/text-1-word-0.png',
            $temporaryDirectory.'/text-1-word-1.png',
            $temporaryDirectory.'/text-1-word-2.png',
        ] as $path) {
            $image = is_file($path) ? getimagesize($path) : false;

            expect($image)->not->toBeFalse()
                ->and($image[2])->toBe(IMAGETYPE_PNG);
        }
    } finally {
        File::deleteDirectory($temporaryDirectory);
    }
});

it('renders a short plan to a vertical mp4 and poster', function () {
    $ffmpeg = (string) config('video.ffmpeg');
    $ffprobe = (string) config('video.ffprobe');

    if (! videoTestHasCommand($ffmpeg) || ! videoTestHasCommand($ffprobe)) {
        test()->markTestSkipped('FFmpeg and ffprobe are required for video rendering tests.');
    }

    $temporaryDirectory = storage_path('framework/testing/video-'.bin2hex(random_bytes(5)));
    mkdir($temporaryDirectory, 0775, true);
    $audioPath = $temporaryDirectory.'/tone.wav';
    $tone = new Process([$ffmpeg, '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=220:duration=2', '-y', $audioPath]);
    $tone->mustRun();

    $footagePath = public_path('images/landing/clip-pov.webp');
    $outputBase = $temporaryDirectory.'/short';

    try {
        $result = app(RenderPlan::class)->run([
            'format' => 'pov',
            'fragment' => ['start' => 0],
            'duration' => 2,
            'ai_label' => 'Montaj asistat de AI',
            'shots' => [
                ['footage_id' => 1, 'in' => 0, 'start' => 0, 'duration' => 2],
            ],
            'texts' => [
                [
                    'role' => 'vers',
                    'text' => 'Ținem drumul aproape',
                    'start' => 0.1,
                    'end' => 0.9,
                    'words' => [['Ținem', 0.1], ['drumul', 0.35], ['aproape', 0.6]],
                ],
                [
                    'role' => 'vers',
                    'text' => 'de noi, împreună',
                    'start' => 1.0,
                    'end' => 1.8,
                ],
            ],
            'lyrics' => [
                ['id' => 'L1', 'start' => 0.1, 'end' => 1.8, 'text' => 'Ținem drumul aproape de noi'],
            ],
        ], $audioPath, [1 => $footagePath], $outputBase);

        expect($result['video_path'])->toBe($outputBase.'.mp4')
            ->and($result['poster_path'])->toBe($outputBase.'.jpg')
            ->and($result['render_ms'])->toBeGreaterThan(0)
            ->and(is_file($result['video_path']))->toBeTrue()
            ->and(is_file($result['poster_path']))->toBeTrue();

        $probe = videoTestProbe($ffprobe, $result['video_path']);
        $video = collect($probe['streams'])->firstWhere('codec_type', 'video');
        $audio = collect($probe['streams'])->firstWhere('codec_type', 'audio');
        $subtitles = collect($probe['streams'])->firstWhere('codec_type', 'subtitle');

        expect($video['codec_name'])->toBe('h264')
            ->and($video['width'])->toBe(1080)
            ->and($video['height'])->toBe(1920)
            ->and($video['r_frame_rate'])->toBe('30/1')
            ->and($video['pix_fmt'])->toBe('yuv420p')
            ->and($audio['codec_name'])->toBe('aac')
            ->and($subtitles['codec_name'])->toBe('mov_text')
            ->and($subtitles['tags']['language'])->toBe('ron')
            ->and((float) $probe['format']['duration'])->toBeBetween(1.85, 2.15)
            ->and($probe['format']['tags']['comment'])->toBe('Montaj asistat de AI');
    } finally {
        File::deleteDirectory($temporaryDirectory);
    }
});

it('fails cleanly when a plan references missing footage', function () {
    $temporaryDirectory = storage_path('framework/testing/video-'.bin2hex(random_bytes(5)));
    mkdir($temporaryDirectory, 0775, true);
    $audioPath = $temporaryDirectory.'/audio.wav';
    file_put_contents($audioPath, 'audio');

    try {
        app(RenderPlan::class)->run([
            'duration' => 1,
            'shots' => [
                ['footage_id' => 42, 'start' => 0, 'duration' => 1],
            ],
        ], $audioPath, [], $temporaryDirectory.'/missing');
        test()->fail('Expected rendering to fail on missing footage.');
    } catch (RenderFailed $exception) {
        expect($exception->getMessage())->toBe('Unul dintre cadrele video nu este disponibil.')
            ->and(file_exists($temporaryDirectory.'/missing.mp4'))->toBeFalse()
            ->and(file_exists($temporaryDirectory.'/missing.jpg'))->toBeFalse();
    } finally {
        File::deleteDirectory($temporaryDirectory);
    }
});
