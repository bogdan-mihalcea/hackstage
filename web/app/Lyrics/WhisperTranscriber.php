<?php

namespace App\Lyrics;

use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use JsonException;
use Symfony\Component\Process\Exception\ProcessTimedOutException;
use Symfony\Component\Process\Process;
use Throwable;

class WhisperTranscriber
{
    public function transcribe(string $audioPath, ?string $knownLyrics = null): ?array
    {
        if (! config('seed.whisper.enabled', false)) {
            return $this->failure('disabled');
        }

        $directory = null;
        $process = null;
        $prompt = '';

        try {
            $prompt = trim(mb_substr(Str::squish($knownLyrics ?? ''), 0, 800));
            $directory = sys_get_temp_dir().'/seed-whisper-'.bin2hex(random_bytes(16));
            if (! mkdir($directory, 0700)) {
                return $this->failure('could not prepare temporary directory');
            }

            $binary = (string) config('seed.whisper.uvx', 'uvx');
            $ffmpeg = (string) config('seed.ffmpeg', 'ffmpeg');
            $environment = $this->environment($binary, $ffmpeg);
            $wav = $directory.'/audio.wav';
            $timeout = min(270, max(1, (int) config('seed.whisper.timeout', 240)));
            $deadline = hrtime(true) + $timeout * 1e9;

            $process = new Process([
                $ffmpeg, '-nostdin', '-hide_banner', '-loglevel', 'error', '-i', $audioPath,
                '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', $wav,
            ], $directory, $environment, timeout: $timeout);
            if ($process->run() !== 0 || ! is_file($wav)) {
                return $this->failure('FFmpeg conversion failed', process: $process);
            }

            $remaining = ($deadline - hrtime(true)) / 1e9;
            if ($remaining <= 0) {
                return $this->failure('timeout');
            }

            $command = [
                $binary, '--offline', '--python', '3.12', '--from', 'mlx-whisper', 'mlx_whisper', $wav,
                '--model', config('seed.whisper.model', 'mlx-community/whisper-large-v3-turbo'),
                '--language', config('seed.whisper.language', 'ro'),
                '--word-timestamps', 'True', '--condition-on-previous-text', 'False',
                '--hallucination-silence-threshold', '2',
                '--output-format', 'json', '--output-dir', $directory, '--verbose', 'False',
            ];
            if ($prompt !== '') {
                $command[] = '--initial-prompt='.$prompt;
            }

            $process = new Process($command, $directory, $environment, timeout: $remaining);
            $exitCode = $process->run();
            if ($exitCode !== 0) {
                return $this->failure('exit code '.$exitCode, $prompt, $process);
            }

            $outputPath = $directory.'/audio.json';
            if (! is_readable($outputPath) || ($output = file_get_contents($outputPath)) === false) {
                return $this->failure('missing or unreadable output', $prompt, $process);
            }

            $segments = json_decode($output, associative: true, flags: JSON_THROW_ON_ERROR)['segments'] ?? null;
            if (! is_array($segments) || ! array_is_list($segments)) {
                return $this->failure('missing segments', $prompt, $process);
            }

            return $segments;
        } catch (ProcessTimedOutException) {
            return $this->failure('timeout', $prompt, $process);
        } catch (JsonException) {
            return $this->failure('invalid JSON', $prompt, $process);
        } catch (Throwable $exception) {
            return $this->failure('runner error ('.$exception::class.')', $prompt, $process);
        } finally {
            if ($directory !== null && is_dir($directory)) {
                File::deleteDirectory($directory);
            }
        }
    }

    private function environment(string $binary, string $ffmpeg): array
    {
        $home = config('seed.whisper.home') ?: getenv('HOME');
        if (! $home && function_exists('posix_getpwuid') && function_exists('posix_geteuid')) {
            $home = posix_getpwuid(posix_geteuid())['dir'] ?? '';
        }

        $path = [];
        foreach ([$binary, $ffmpeg] as $executable) {
            if (str_contains($executable, DIRECTORY_SEPARATOR)) {
                $path[] = dirname($executable);
            }
        }
        if ($home) {
            $path[] = $home.'/.local/bin';
        }
        $path[] = config('seed.extra_path', '/opt/homebrew/bin:/usr/local/bin');
        $path[] = getenv('PATH') ?: '/usr/bin:/bin';

        return [
            ...array_fill_keys(array_keys(getenv() + $_ENV), false),
            'HOME' => (string) $home,
            'PATH' => implode(PATH_SEPARATOR, array_filter($path)),
            'HF_HUB_OFFLINE' => '1',
        ];
    }

    private function failure(string $reason, string $prompt = '', ?Process $process = null): null
    {
        $stderr = $process?->isStarted() ? trim($process->getErrorOutput()) : '';
        if ($prompt !== '') {
            $stderr = str_replace($prompt, '[redacted]', $stderr);
        }

        Log::warning('Whisper transcription failed', [
            'reason' => $reason,
            'stderr_tail' => mb_strcut($stderr, max(0, strlen($stderr) - 500), 500),
        ]);

        return null;
    }
}
