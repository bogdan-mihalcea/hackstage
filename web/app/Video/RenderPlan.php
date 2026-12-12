<?php

namespace App\Video;

use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Throwable;

/**
 * The video engine: one edit plan in, one vertical MP4 and its poster out.
 *
 * The plan is the JSON described in plan/03 ("Planul de montaj"); the output
 * follows plan/05 ("Ieșirea").
 */
class RenderPlan
{
    private const WIDTH = 1080;

    private const HEIGHT = 1920;

    private const FPS = 30;

    private const AI_LABEL_FALLBACK = 'Montaj asistat de AI';

    /**
     * @param  array<string, mixed>  $plan  the edit plan
     * @param  string  $audioPath  absolute path of the full song audio
     * @param  array<int|string, string>  $footage  footage id => absolute path of an image or a video
     * @param  string  $outputBase  absolute path without extension; writes "$outputBase.mp4" and "$outputBase.jpg"
     * @return array{video_path: string, poster_path: string, render_ms: int}
     *
     * @throws RenderFailed
     */
    public function run(array $plan, string $audioPath, array $footage, string $outputBase): array
    {
        $startedAt = hrtime(true);
        $duration = $this->planDuration($plan);

        if (! is_file($audioPath) || ! is_readable($audioPath)) {
            throw new RenderFailed('Fișierul audio nu este disponibil.');
        }

        if (! str_starts_with($outputBase, DIRECTORY_SEPARATOR) || basename($outputBase) === '') {
            throw new RenderFailed('Calea pentru export nu este validă.');
        }

        $outputDirectory = dirname($outputBase);

        if (! is_dir($outputDirectory) && ! @mkdir($outputDirectory, 0775, true) && ! is_dir($outputDirectory)) {
            throw new RenderFailed('Directorul pentru export nu poate fi creat.');
        }

        $workspace = $outputDirectory.'/.'.basename($outputBase).'-'.bin2hex(random_bytes(6));

        if (! @mkdir($workspace, 0700)) {
            throw new RenderFailed('Directorul temporar pentru export nu poate fi creat.');
        }

        $videoPath = $outputBase.'.mp4';
        $posterPath = $outputBase.'.jpg';
        $temporaryVideo = $workspace.'/render.mp4';
        $temporaryPoster = $workspace.'/poster.jpg';
        $temporaryOutputs = [];

        try {
            $label = $this->aiLabel($plan);
            $labelPath = $workspace.'/ai-label.png';
            $this->writeAiLabel($label, $labelPath);
            $temporaryOutputs[] = $labelPath;

            $command = $this->buildFfmpegCommand(
                $plan,
                $audioPath,
                $footage,
                $labelPath,
                $label,
                $duration,
                $temporaryVideo,
                $temporaryPoster,
            );

            $this->executeFfmpeg($command, (int) config('video.timeout', 120));

            if (! is_file($temporaryVideo) || filesize($temporaryVideo) === 0 || ! is_file($temporaryPoster) || filesize($temporaryPoster) === 0) {
                throw new RenderFailed('Clipul nu a putut fi randat. Încearcă din nou.');
            }

            $this->publishOutputs($temporaryVideo, $temporaryPoster, $videoPath, $posterPath);

            return [
                'video_path' => $videoPath,
                'poster_path' => $posterPath,
                'render_ms' => (int) round((hrtime(true) - $startedAt) / 1_000_000),
            ];
        } catch (RenderFailed $exception) {
            throw $exception;
        } catch (Throwable $exception) {
            Log::warning('Randarea clipului a eșuat.', [
                'error' => $exception->getMessage(),
            ]);

            throw new RenderFailed('Clipul nu a putut fi randat. Încearcă din nou.', previous: $exception);
        } finally {
            foreach ($temporaryOutputs as $temporaryOutput) {
                if (is_file($temporaryOutput)) {
                    @unlink($temporaryOutput);
                }
            }

            File::deleteDirectory($workspace);
        }
    }

    private function planDuration(array $plan): float
    {
        $duration = $plan['duration'] ?? null;

        if (! is_numeric($duration) || (float) $duration <= 0) {
            throw new RenderFailed('Planul de montaj nu este valid.');
        }

        return (float) $duration;
    }

    private function aiLabel(array $plan): string
    {
        $label = $plan['ai_label'] ?? self::AI_LABEL_FALLBACK;

        if (! is_string($label) || trim($label) === '') {
            return self::AI_LABEL_FALLBACK;
        }

        return trim(str_replace(["\r", "\n", "\0"], ' ', $label));
    }

    private function writeAiLabel(string $label, string $path): void
    {
        if (! function_exists('imagettftext') || ! function_exists('imagecreatetruecolor')) {
            throw new RenderFailed('Randarea textului nu este disponibilă pe server.');
        }

        $font = resource_path('fonts/BricolageGrotesque-ExtraBold.ttf');

        if (! is_file($font)) {
            throw new RenderFailed('Fontul pentru randare nu este disponibil.');
        }

        $scale = 2;
        $fontSize = 22 * $scale;
        $paddingX = 12 * $scale;
        $paddingY = 7 * $scale;
        $bounds = imagettfbbox($fontSize, 0, $font, $label);

        if ($bounds === false) {
            throw new RenderFailed('Eticheta AI nu poate fi desenată.');
        }

        $textWidth = max($bounds[2], $bounds[4]) - min($bounds[0], $bounds[6]);
        $textHeight = max($bounds[1], $bounds[3], $bounds[5], $bounds[7]) - min($bounds[1], $bounds[3], $bounds[5], $bounds[7]);
        $width = $textWidth + $paddingX * 2;
        $height = $textHeight + $paddingY * 2;
        $large = imagecreatetruecolor($width, $height);
        imagealphablending($large, false);
        imagesavealpha($large, true);
        $transparent = imagecolorallocatealpha($large, 0, 0, 0, 127);
        imagefill($large, 0, 0, $transparent);
        imagealphablending($large, true);

        $pill = imagecolorallocatealpha($large, 8, 4, 20, 34);
        imagefilledrectangle($large, 0, 0, $width, $height, $pill);
        $white = imagecolorallocatealpha($large, 255, 255, 255, 0);
        $baseline = $paddingY - min($bounds[1], $bounds[3], $bounds[5], $bounds[7]);

        imagettftext($large, $fontSize, 0, $paddingX - min($bounds[0], $bounds[6]), $baseline, $white, $font, $label);

        $small = imagecreatetruecolor((int) ceil($width / $scale), (int) ceil($height / $scale));
        imagealphablending($small, false);
        imagesavealpha($small, true);
        imagecopyresampled($small, $large, 0, 0, 0, 0, imagesx($small), imagesy($small), $width, $height);
        imagealphablending($small, true);
        $saved = imagepng($small, $path);
        imagedestroy($small);
        imagedestroy($large);

        if (! $saved) {
            throw new RenderFailed('Eticheta AI nu poate fi salvată.');
        }
    }

    /**
     * @param  array<string, mixed>  $plan
     * @param  array<int|string, string>  $footage
     * @return list<string>
     */
    private function buildFfmpegCommand(
        array $plan,
        string $audioPath,
        array $footage,
        string $labelPath,
        string $label,
        float $duration,
        string $temporaryVideo,
        string $temporaryPoster,
    ): array {
        $shots = $plan['shots'] ?? null;

        if (! is_array($shots) || $shots === []) {
            throw new RenderFailed('Planul de montaj nu conține cadre.');
        }

        $arguments = [(string) config('video.ffmpeg', 'ffmpeg'), '-hide_banner', '-loglevel', 'error', '-y'];
        $filters = [];
        $shotLabels = [];
        $inputIndex = 0;
        $expectedStart = 0.0;

        foreach (array_values($shots) as $shotIndex => $shot) {
            if (! is_array($shot) || ! is_numeric($shot['duration'] ?? null) || (float) $shot['duration'] <= 0) {
                throw new RenderFailed('Un cadru din plan nu este valid.');
            }

            $shotStart = is_numeric($shot['start'] ?? null) ? (float) $shot['start'] : $expectedStart;

            if (abs($shotStart - $expectedStart) > 0.05) {
                throw new RenderFailed('Timpii cadrelor din plan nu sunt consecutivi.');
            }

            $shotDuration = (float) $shot['duration'];
            $footageId = $shot['footage_id'] ?? null;
            $footagePath = is_int($footageId) || is_string($footageId)
                ? ($footage[(string) $footageId] ?? $footage[$footageId] ?? null)
                : null;

            if (! is_string($footagePath) || ! is_file($footagePath) || ! is_readable($footagePath)) {
                throw new RenderFailed('Unul dintre cadrele video nu este disponibil.');
            }

            $extension = strtolower(pathinfo($footagePath, PATHINFO_EXTENSION));

            if (in_array($extension, ['jpg', 'jpeg', 'png', 'webp'], true)) {
                if (@getimagesize($footagePath) === false) {
                    throw new RenderFailed('Unul dintre cadrele video nu este valid.');
                }

                array_push($arguments, '-loop', '1', '-framerate', (string) self::FPS, '-t', $this->seconds($shotDuration), '-i', $footagePath);
            } elseif (in_array($extension, ['mp4', 'mov'], true)) {
                array_push($arguments, '-ss', $this->seconds(max(0, (float) ($shot['in'] ?? 0))), '-t', $this->seconds($shotDuration), '-i', $footagePath);
            } else {
                throw new RenderFailed('Formatul unuia dintre cadre nu este acceptat.');
            }

            $shotLabel = 'shot'.$shotIndex;
            $shotLabels[] = '['.$shotLabel.']';
            $filters[] = sprintf(
                '[%d:v]scale=%d:%d:force_original_aspect_ratio=increase:flags=lanczos,crop=%d:%d,fps=%d,setsar=1,trim=duration=%s,setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=%s,trim=duration=%s,setpts=PTS-STARTPTS[%s]',
                $inputIndex,
                self::WIDTH,
                self::HEIGHT,
                self::WIDTH,
                self::HEIGHT,
                self::FPS,
                $this->seconds($shotDuration),
                $this->seconds($shotDuration),
                $this->seconds($shotDuration),
                $shotLabel,
            );

            $inputIndex++;
            $expectedStart += $shotDuration;
        }

        if (abs($expectedStart - $duration) > 0.15) {
            throw new RenderFailed('Durata cadrelor nu corespunde planului.');
        }

        $filters[] = implode('', $shotLabels).'concat=n='.count($shotLabels).':v=1:a=0[scene]';
        array_push($arguments, '-loop', '1', '-framerate', (string) self::FPS, '-i', $labelPath);
        $labelInput = $inputIndex++;
        $filters[] = sprintf(
            '[scene][%d:v]overlay=x=%d:y=%d:format=auto:enable=\'between(t,0,%s)\'[labelled]',
            $labelInput,
            (int) round(self::WIDTH * 0.055),
            (int) round(self::HEIGHT * 0.125),
            $this->seconds($duration),
        );

        $fragmentStart = is_numeric($plan['fragment']['start'] ?? null) ? (float) $plan['fragment']['start'] : 0.0;
        array_push($arguments, '-ss', $this->seconds(max(0, $fragmentStart)), '-t', $this->seconds($duration), '-i', $audioPath);
        $audioInput = $inputIndex++;

        $posterFrame = max(0, min(
            (int) floor($this->posterTime($duration) * self::FPS),
            (int) floor($duration * self::FPS) - 1,
        ));
        $filters[] = sprintf(
            '[labelled]split=2[videoout][posterbase];[posterbase]select=\'eq(n,%d)\',setpts=PTS-STARTPTS[poster]',
            $posterFrame,
        );

        array_push(
            $arguments,
            '-filter_complex', implode(';', $filters),
            '-map', '[videoout]',
            '-map', $audioInput.':a:0',
            '-c:v', 'libx264',
            '-preset', 'veryfast',
            '-crf', '23',
            '-pix_fmt', 'yuv420p',
            '-r', (string) self::FPS,
            '-color_primaries', 'bt709',
            '-color_trc', 'bt709',
            '-colorspace', 'bt709',
            '-color_range', 'tv',
            '-af', sprintf(
                'aresample=48000,atrim=duration=%1$s,asetpts=PTS-STARTPTS,loudnorm=I=-14:TP=-1.5:LRA=11,alimiter=limit=0.75,afade=t=out:st=%2$s:d=0.4',
                $this->seconds($duration),
                $this->seconds(max(0, $duration - 0.4)),
            ),
            '-t', $this->seconds($duration),
            '-metadata', 'comment='.$label,
            '-metadata', 'description='.$label,
            '-movflags', '+faststart',
            $temporaryVideo,
            '-map', '[poster]',
            '-frames:v', '1',
            '-q:v', '3',
            '-update', '1',
            $temporaryPoster,
        );

        return $arguments;
    }

    private function posterTime(float $duration): float
    {
        return $duration < 1 ? $duration / 2 : 0.5;
    }

    private function seconds(float $seconds): string
    {
        return number_format($seconds, 3, '.', '');
    }

    /**
     * @param  list<string>  $command
     */
    private function executeFfmpeg(array $command, int $timeout): void
    {
        $process = @proc_open($command, [
            0 => ['pipe', 'r'],
            1 => ['pipe', 'w'],
            2 => ['pipe', 'w'],
        ], $pipes);

        if (! is_resource($process)) {
            throw new RenderFailed('FFmpeg nu poate porni pe server.');
        }

        fclose($pipes[0]);
        stream_set_blocking($pipes[1], false);
        stream_set_blocking($pipes[2], false);
        $stderr = '';
        $deadline = microtime(true) + max(1, $timeout);
        $timedOut = false;
        $exitCode = null;

        do {
            $status = proc_get_status($process);
            $stderr .= (string) stream_get_contents($pipes[2]);
            $stderr = substr($stderr, -16_000);

            if (! $status['running']) {
                $exitCode = $status['exitcode'];
                break;
            }

            if (microtime(true) >= $deadline) {
                $timedOut = true;
                proc_terminate($process, 9);
                break;
            }

            usleep(100_000);
        } while (true);

        if ($timedOut) {
            $stderr .= (string) stream_get_contents($pipes[2]);
        }

        fclose($pipes[1]);
        fclose($pipes[2]);
        proc_close($process);

        if ($timedOut || $exitCode !== 0) {
            Log::warning('FFmpeg a eșuat la randarea clipului.', [
                'timed_out' => $timedOut,
                'exit_code' => $exitCode,
                'stderr_tail' => trim(substr($stderr, -4_000)),
            ]);

            throw new RenderFailed($timedOut
                ? 'Randarea a durat prea mult. Încearcă din nou.'
                : 'Clipul nu a putut fi randat. Încearcă din nou.');
        }
    }

    private function publishOutputs(string $temporaryVideo, string $temporaryPoster, string $videoPath, string $posterPath): void
    {
        if (! @rename($temporaryPoster, $posterPath)) {
            throw new RenderFailed('Posterul clipului nu a putut fi salvat.');
        }

        if (! @rename($temporaryVideo, $videoPath)) {
            @unlink($posterPath);

            throw new RenderFailed('Clipul nu a putut fi salvat.');
        }
    }
}
