<?php

namespace App\Songs\Import;

use App\Media\AudioProcessEnvironment;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Symfony\Component\Process\Exception\ProcessTimedOutException;
use Symfony\Component\Process\Process;
use Throwable;

class DownloadSongVideo
{
    private const FORMAT = 'bv[height<=720][ext=mp4][vcodec^=avc1]/bv[height<=720][ext=mp4]/bv[height<=720]'
        .'/b[height<=720][ext=mp4][vcodec^=avc1]/b[height<=720][ext=mp4]/b[height<=720]';

    /**
     * The caller owns the temporary directory containing the returned file.
     */
    public function download(string $youtubeId): string
    {
        $directory = sys_get_temp_dir().'/seed-link-video-'.bin2hex(random_bytes(16));
        $process = null;
        $downloaded = false;
        $maxSeconds = (int) config('seed.link_import.max_seconds');

        try {
            if (! preg_match('/^[a-zA-Z0-9_-]{11}$/D', $youtubeId)) {
                throw new RuntimeException('Invalid YouTube video ID.');
            }
            if (! mkdir($directory, 0700)) {
                throw new RuntimeException('Could not prepare temporary directory.');
            }

            $binary = (string) config('seed.link_import.uvx');
            $process = new Process([
                $binary, '--python', '3.12', '--from', 'yt-dlp[default]', '--with', 'certifi', 'yt-dlp',
                ...$this->jsRuntime(),
                '--ignore-config', '--no-playlist', '--quiet', '--no-simulate',
                '-f', self::FORMAT,
                '--match-filter', "duration <= {$maxSeconds}", '--max-filesize', '200M',
                '--print', 'after_move:filepath',
                '-o', $directory.'/source.%(ext)s', '--', 'https://www.youtube.com/watch?v='.$youtubeId,
            ], $directory, AudioProcessEnvironment::for($binary, config('seed.link_import.home')),
                timeout: (int) config('seed.link_import.video_timeout'));
            $exitCode = $process->run();
            if ($exitCode !== 0) {
                throw new RuntimeException('yt-dlp exit code '.$exitCode);
            }

            $path = trim($process->getOutput());
            $size = dirname($path) === $directory && is_file($path) ? filesize($path) : false;
            if (! $size || $size > 200 * 1024 * 1024) {
                throw new RuntimeException('Video file is missing, empty, or above 200 MB.');
            }

            $downloaded = true;

            return $path;
        } catch (Throwable $exception) {
            $stderr = $process?->isStarted() ? trim($process->getErrorOutput()) : '';
            Log::warning('Song video download failed', [
                'reason' => match (true) {
                    $exception instanceof ProcessTimedOutException => 'timeout',
                    $exception::class === RuntimeException::class => $exception->getMessage(),
                    default => 'runner error ('.$exception::class.')',
                },
                'stderr_tail' => mb_strcut($stderr, max(0, strlen($stderr) - 500), 500),
            ]);

            throw $exception;
        } finally {
            if (! $downloaded && is_dir($directory)) {
                File::deleteDirectory($directory);
            }
        }
    }

    /**
     * Without a JavaScript runtime YouTube throttles or refuses the transfer.
     *
     * @return list<string>
     */
    private function jsRuntime(): array
    {
        $node = (string) config('seed.link_import.node');

        return $node === '' ? [] : ['--js-runtimes', 'node:'.$node];
    }
}
