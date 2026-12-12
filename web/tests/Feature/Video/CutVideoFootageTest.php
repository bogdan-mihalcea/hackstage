<?php

use App\Songs\Import\CutVideoFootage;
use Illuminate\Support\Facades\File;
use Symfony\Component\Process\Exception\ProcessStartFailedException;
use Symfony\Component\Process\Process;

it('cuts moving scenes across the source and writes a poster for each clip', function (bool $staticSlice, array $expectedStarts) {
    $ffmpeg = (string) config('seed.ffmpeg');
    $ffprobe = (string) config('seed.ffprobe');
    foreach ([$ffmpeg, $ffprobe] as $binary) {
        try {
            $available = (new Process([$binary, '-version']))->run() === 0;
        } catch (ProcessStartFailedException) {
            $available = false;
        }
        if (! $available) {
            $this->markTestSkipped('FFmpeg and ffprobe are required for video footage tests.');
        }
    }

    config(['seed.link_import.footage_clips' => 4]);
    $directory = sys_get_temp_dir().'/seed-cut-test-'.bin2hex(random_bytes(6));
    mkdir($directory, 0700);
    $source = $directory.'/source.mp4';

    try {
        $arguments = [$ffmpeg, '-hide_banner', '-loglevel', 'error'];
        $size = 's=192x108:r=16';
        foreach ([
            "color=c=white:{$size}:d=5",
            "color=c=black:{$size}:d=5",
            "testsrc2={$size}:d=6",
            "color=c=white:{$size}:d=5",
            $staticSlice ? "color=c=white:{$size}:d=6" : "testsrc2={$size}:d=6,eq=brightness=-0.20",
            "testsrc2={$size}:d=11,eq=brightness=0.25",
            "testsrc2={$size}:d=11,eq=brightness=-0.20",
            "color=c=white:{$size}:d=8",
        ] as $segment) {
            array_push($arguments, '-f', 'lavfi', '-i', $segment);
        }
        (new Process([
            ...$arguments, '-filter_complex', 'concat=n=8:v=1:a=0', '-c:v', 'libx264', '-preset', 'ultrafast',
            '-pix_fmt', 'yuv420p', $source,
        ]))->mustRun();

        $clips = app(CutVideoFootage::class)->cut($source);

        expect($clips)->toHaveCount(4);
        foreach ($expectedStarts as $index => $sceneStart) {
            $clip = $clips[$index];
            $poster = getimagesize($clip['poster']);
            expect($clip['start'])->toBeGreaterThanOrEqual($sceneStart)
                ->and($clip['start'])->toBeLessThan($sceneStart + 0.5)
                ->and($clip['duration'])->toBeBetween(4.9, 5.1)
                ->and($poster[0])->toBe(192)
                ->and($poster[1])->toBe(108)
                ->and($poster[2])->toBe(IMAGETYPE_JPEG);
        }

        $process = new Process([
            $ffprobe, '-v', 'error', '-show_entries', 'stream=codec_type,codec_name,pix_fmt,width,height',
            '-of', 'json', $clips[0]['file'],
        ]);
        $streams = json_decode($process->mustRun()->getOutput(), true, flags: JSON_THROW_ON_ERROR)['streams'];
        expect($streams)->toBe([
            ['codec_name' => 'h264', 'codec_type' => 'video', 'width' => 192, 'height' => 108, 'pix_fmt' => 'yuv420p'],
        ]);
    } finally {
        File::deleteDirectory($directory);
    }
})->with([
    'a usable scene per slice' => [false, [10, 21, 27, 38]],
    'a still slice is replaced elsewhere' => [true, [10, 27, 38, 44]],
]);
