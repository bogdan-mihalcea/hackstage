<?php

namespace App\Ai\Codex;

use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;
use JsonException;
use Symfony\Component\Process\Exception\ProcessTimedOutException;
use Symfony\Component\Process\Process;
use Throwable;

class CodexRunner
{
    public function run(string $prompt, array $schema, int $timeoutSeconds): ?array
    {
        $directory = null;
        $process = null;

        try {
            $directory = sys_get_temp_dir().'/seed-codex-'.bin2hex(random_bytes(16));
            $cwd = $directory.'/work';
            $schemaPath = $directory.'/schema.json';
            $outputPath = $directory.'/output.json';

            if (! mkdir($cwd, 0700, true)
                || file_put_contents($schemaPath, json_encode($schema, JSON_THROW_ON_ERROR)) === false) {
                return $this->failure('could not prepare temporary files', $prompt);
            }

            $binary = (string) config('seed.ai.codex_binary', 'codex');
            $process = new Process(
                $this->command($binary, $cwd, $schemaPath, $outputPath),
                $cwd,
                $this->environment($binary),
                $prompt,
                $timeoutSeconds,
            );
            // A rate-limited call ("429", "Reconnecting...") retries for a long time inside
            // the CLI. Stop at the first error event so the rule-based fallback answers fast.
            $rateLimited = false;
            $exitCode = $process->run(function (string $type, string $chunk) use (&$rateLimited, $process): void {
                if ($type === Process::OUT && str_contains($chunk, '"type":"error"')) {
                    $rateLimited = true;
                    $process->stop(0);
                }
            });
            if ($rateLimited) {
                return $this->failure('service error event (rate limit or reconnect)', $prompt, $process);
            }

            if ($exitCode !== 0) {
                return $this->failure('exit code '.$exitCode, $prompt, $process);
            }

            if (! is_file($outputPath) || ($output = file_get_contents($outputPath)) === false) {
                return $this->failure('missing output', $prompt, $process);
            }

            if (! CodexSchema::accepts(json_decode($output, flags: JSON_THROW_ON_ERROR), $schema)) {
                return $this->failure('output does not match schema', $prompt, $process);
            }

            return json_decode($output, associative: true, flags: JSON_THROW_ON_ERROR);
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

    private function command(string $binary, string $cwd, string $schemaPath, string $outputPath): array
    {
        return [
            $binary, 'exec',
            '--skip-git-repo-check', '--ephemeral', '--ignore-user-config',
            // JSON events keep the CLI's human-readable prompt echo off stderr.
            '--json', '-s', 'read-only',
            '-m', config('seed.ai.codex_model', 'gpt-6.2-sol'),
            '-c', 'model_reasoning_effort='.config('seed.ai.codex_reasoning_effort', 'low'),
            '-c', 'service_tier='.config('seed.ai.codex_service_tier', 'priority'),
            '--output-schema', $schemaPath,
            '-o', $outputPath,
            '-C', $cwd,
            '-',
        ];
    }

    private function environment(string $binary): array
    {
        $home = config('seed.ai.codex_home') ?: getenv('HOME');
        if (! $home && function_exists('posix_getpwuid') && function_exists('posix_geteuid')) {
            $home = posix_getpwuid(posix_geteuid())['dir'] ?? '';
        }

        $path = getenv('PATH') ?: '/usr/bin:/bin';
        if (str_contains($binary, DIRECTORY_SEPARATOR)) {
            $path = dirname($binary).PATH_SEPARATOR.$path;
        }

        // Symfony merges the parent environment unless inherited keys are explicitly excluded.
        return [
            ...array_fill_keys(array_keys(getenv() + $_ENV), false),
            'HOME' => (string) $home,
            'PATH' => $path,
        ];
    }

    private function failure(string $reason, string $prompt, ?Process $process = null): null
    {
        $stderr = $process?->isStarted() ? $process->getErrorOutput() : '';
        $promptLines = preg_split('/\R/u', $prompt) ?: [$prompt];
        $promptLines = array_filter(array_map(trim(...), $promptLines), fn (string $line) => $line !== '');
        $stderr = trim(str_replace($promptLines, '[redacted]', $stderr));

        Log::warning('Codex CLI failed', [
            'reason' => $reason,
            'stderr_tail' => mb_strcut($stderr, max(0, strlen($stderr) - 500), 500),
        ]);

        return null;
    }
}
