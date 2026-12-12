<?php

namespace App\Kits;

use InvalidArgumentException;
use RuntimeException;
use Symfony\Component\Process\ExecutableFinder;
use Symfony\Component\Process\Process;

class IssueKit
{
    /**
     * Create an immutable kit snapshot for an approved version.
     *
     * @param  array<int, array<string, mixed>>  $lyrics
     */
    public static function run(
        string $token,
        ?int $version_id,
        string $title,
        string $artist,
        ?string $fan_prompt,
        string $song_audio_path,
        float $fragment_start,
        float $fragment_end,
        array $lyrics,
        ?string $clip_video_path,
        ?string $clip_poster_path,
        string $ai_label,
    ): Kit {
        $existing = Kit::query()->where('token', $token)->first();
        if ($existing !== null) {
            return $existing;
        }

        if (strlen($token) !== 10) {
            throw new InvalidArgumentException('Tokenul kitului trebuie să aibă 10 caractere.');
        }

        $duration = $fragment_end - $fragment_start;
        if (! is_finite($duration) || $fragment_start < 0 || $duration < 0.4) {
            throw new InvalidArgumentException('Intervalul fragmentului audio nu este valid.');
        }

        if (! is_file($song_audio_path)) {
            throw new InvalidArgumentException('Fișierul audio al piesei nu există.');
        }

        $ffmpeg = (new ExecutableFinder)->find('ffmpeg');
        if ($ffmpeg === null) {
            throw new RuntimeException('FFmpeg nu este disponibil pe server.');
        }

        $directory = storage_path('app/kits/'.$token);
        if (! is_dir($directory) && ! mkdir($directory, 0775, true) && ! is_dir($directory)) {
            throw new RuntimeException('Nu se poate crea directorul kitului.');
        }

        $audioRelativePath = 'kits/'.$token.'/fragment.m4a';
        $audioPath = storage_path('app/'.$audioRelativePath);
        $fadeStart = max(0, $duration - 0.4);
        $filter = sprintf(
            'loudnorm=I=-14:TP=-1.5,alimiter=limit=0.75:level=disabled,afade=t=out:st=%.3F:d=0.4',
            $fadeStart,
        );

        $process = new Process([
            $ffmpeg,
            '-hide_banner',
            '-loglevel', 'error',
            '-y',
            // Seek on the input, so the filter's clock starts at 0. With the seek after
            // `-i`, the fade-out (timed from the fragment's start) ran on the song's own
            // clock and silenced every fragment that begins later than its own length.
            '-ss', (string) $fragment_start,
            '-t', (string) $duration,
            '-i', $song_audio_path,
            '-map', '0:a:0',
            '-vn',
            '-af', $filter,
            '-ar', '48000',
            '-c:a', 'aac',
            '-b:a', '192k',
            $audioPath,
        ]);
        $process->setTimeout(120);
        $process->run();

        if (! $process->isSuccessful() || ! is_file($audioPath)) {
            @unlink($audioPath);
            $stderr = trim($process->getErrorOutput());
            if ($stderr === '') {
                $stderr = trim($process->getOutput());
            }
            $tail = substr($stderr, -4000);

            throw new RuntimeException('FFmpeg nu a putut pregăti fragmentul audio: '.($tail ?: 'procesul a eșuat fără mesaj.'));
        }

        $storedClipPath = self::copyApprovedAsset($clip_video_path, $directory, 'clip.mp4');
        $storedPosterPath = self::copyApprovedAsset($clip_poster_path, $directory, 'poster.jpg');

        return Kit::query()->create([
            'token' => $token,
            'version_id' => $version_id,
            'title' => $title,
            'artist' => $artist,
            'fan_prompt' => $fan_prompt,
            'fragment_start' => $fragment_start,
            'fragment_end' => $fragment_end,
            'duration' => $duration,
            'audio_path' => $audioRelativePath,
            'lyrics' => $lyrics,
            'clip_video_path' => $storedClipPath,
            'clip_poster_path' => $storedPosterPath,
            'ai_label' => $ai_label,
        ]);
    }

    private static function copyApprovedAsset(?string $sourcePath, string $directory, string $fileName): ?string
    {
        if ($sourcePath === null || ! is_file($sourcePath)) {
            return null;
        }

        $destination = $directory.'/'.$fileName;
        if (realpath($sourcePath) !== realpath($destination) && ! copy($sourcePath, $destination)) {
            throw new RuntimeException('Nu se poate păstra fișierul aprobat în kit.');
        }

        return 'kits/'.basename($directory).'/'.$fileName;
    }
}
