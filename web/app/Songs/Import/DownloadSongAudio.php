<?php

namespace App\Songs\Import;

use App\Media\AudioProcessEnvironment;
use DomainException;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Symfony\Component\Process\Exception\ProcessTimedOutException;
use Symfony\Component\Process\Process;
use Throwable;

class DownloadSongAudio
{
    public const FAILED = 'Nu am putut descărca sunetul de pe YouTube. Încearcă din nou sau încarcă fișierul audio.';

    private const NO_VIDEO = 'Nu am găsit un videoclip disponibil pe YouTube pentru această piesă.';

    private const TOO_LARGE = 'Fișierul audio depășește limita de 60 MB.';

    /**
     * The caller owns the temporary directory containing the returned file.
     *
     * @return array{path: string, metadata: array}
     */
    public function download(string $target): array
    {
        $directory = sys_get_temp_dir().'/seed-link-import-'.bin2hex(random_bytes(16));
        $process = null;
        $downloaded = false;
        $maxSeconds = (int) config('seed.link_import.max_seconds');

        try {
            if (! mkdir($directory, 0700)) {
                throw $this->failure('could not prepare temporary directory');
            }

            $binary = (string) config('seed.link_import.uvx');
            $process = new Process([
                $binary, '--python', '3.12', '--from', 'yt-dlp[default]', '--with', 'certifi', 'yt-dlp',
                ...$this->jsRuntime(),
                '--ignore-config', '--no-playlist', '--quiet', '--no-simulate',
                '-f', 'bestaudio[ext=m4a]/bestaudio', '-x', '--audio-format', 'm4a',
                '--match-filter', "duration <= {$maxSeconds}", '--max-filesize', '60M',
                '--print', 'pre_process:%(.{id,title,channel,uploader,duration,track,artist})j',
                '-o', $directory.'/audio.%(ext)s', '--', $target,
            ], $directory, AudioProcessEnvironment::for($binary, config('seed.link_import.home')),
                timeout: (int) config('seed.link_import.timeout'));
            $exitCode = $process->run();
            $metadata = json_decode(trim($process->getOutput()), associative: true);
            $duration = $metadata['duration'] ?? null;
            if (is_numeric($duration) && $duration > $maxSeconds) {
                $limit = $maxSeconds === 600 ? '10 minute' : "{$maxSeconds} de secunde";
                throw $this->failure('duration limit exceeded', $process, "Piesa depășește limita de {$limit}.");
            }

            if ($exitCode !== 0) {
                $message = str_contains(strtolower($process->getErrorOutput()), 'video unavailable')
                    ? self::NO_VIDEO : self::FAILED;
                throw $this->failure('exit code '.$exitCode, $process, $message);
            }

            $id = $metadata['id'] ?? null;
            if (! is_string($id) || ! preg_match('/^[a-zA-Z0-9_-]{11}$/D', $id)) {
                throw $this->failure('missing video metadata', $process, self::NO_VIDEO);
            }

            $path = $directory.'/audio.m4a';
            $size = is_file($path) ? filesize($path) : false;
            if (! $size) {
                throw $this->failure('missing or empty audio file', $process);
            }
            if ($size > 60 * 1024 * 1024) {
                throw $this->failure('file size limit exceeded', $process, self::TOO_LARGE);
            }

            $downloaded = true;

            return ['path' => $path, 'metadata' => $metadata];
        } catch (ProcessTimedOutException) {
            throw $this->failure('timeout', $process);
        } catch (DomainException $exception) {
            throw $exception;
        } catch (Throwable $exception) {
            throw $this->failure('runner error ('.$exception::class.')', $process);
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

    private function failure(string $reason, ?Process $process = null, string $message = self::FAILED): DomainException
    {
        $stderr = $process?->isStarted() ? trim($process->getErrorOutput()) : '';
        Log::warning('Song audio download failed', [
            'reason' => $reason,
            'stderr_tail' => mb_strcut($stderr, max(0, strlen($stderr) - 500), 500),
        ]);

        return new DomainException($message);
    }
}
