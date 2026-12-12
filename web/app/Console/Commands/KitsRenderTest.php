<?php

namespace App\Console\Commands;

use App\Kits\Render\FanClipInput;
use App\Kits\Render\FanClipRenderer;
use App\Kits\Render\FanClipRenderException;
use Illuminate\Console\Command;
use RuntimeException;

final class KitsRenderTest extends Command
{
    protected $signature = 'kits:render-test {footage} {--fragment=}';

    protected $description = 'Randează un clip de probă dintr-o filmare de fan';

    public function handle(FanClipRenderer $renderer): int
    {
        $footage = (string) $this->argument('footage');
        $requestedFragment = trim((string) $this->option('fragment'));
        $demoFragment = storage_path('app/kits/demoKit001/fragment.m4a');
        $fragment = $requestedFragment !== '' ? $requestedFragment : $demoFragment;
        $outputDirectory = storage_path('app/kits/fan-clips');

        try {
            if ($requestedFragment === '' && ! is_file($fragment)) {
                $fragment = $this->generateSampleFragment(storage_path('app/kits/.render-test/fragment.m4a'));
            }

            $result = $renderer->render(new FanClipInput(
                footagePath: $footage,
                fragmentAudioPath: $fragment,
                lyrics: [
                    ['id' => 'demo-1', 'start' => 0, 'end' => 2.4, 'text' => 'Și inimile spun: rămâi'],
                    ['id' => 'demo-2', 'start' => 2.4, 'end' => 5.2, 'text' => 'Lumina zilei ne va găsi'],
                    ['id' => 'demo-3', 'start' => 5.2, 'end' => 8, 'text' => 'Cântăm împreună, până-n zori'],
                ],
                maxSeconds: 8,
                aiLabel: 'Montaj asistat de AI',
                outputDirectory: $outputDirectory,
            ));
        } catch (FanClipRenderException|RuntimeException $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        $this->info('Clip randat: '.$result->outputPath);
        $this->line('Poster: '.$result->posterPath);
        $this->line('Durată: '.number_format($result->duration, 2, '.', '').' secunde');
        $this->line('Randare: '.$result->renderMs.' ms');

        if ($result->warning !== null) {
            $this->warn($result->warning);
        }

        return self::SUCCESS;
    }

    private function generateSampleFragment(string $path): string
    {
        $directory = dirname($path);

        if (! is_dir($directory) && ! mkdir($directory, 0775, true) && ! is_dir($directory)) {
            throw new RuntimeException('Nu am putut crea dosarul fragmentului audio de probă.');
        }

        $binary = getenv('FFMPEG_BINARY') ?: 'ffmpeg';
        $command = [
            $binary, '-y', '-hide_banner', '-loglevel', 'error', '-nostats',
            '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000:duration=8',
            '-c:a', 'aac', '-b:a', '192k', $path,
        ];
        $process = proc_open($command, [0 => ['file', '/dev/null', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);

        if (! is_resource($process)) {
            throw new RuntimeException('Nu am putut porni FFmpeg pentru fragmentul de probă.');
        }

        stream_get_contents($pipes[1]);
        fclose($pipes[1]);
        $error = trim((string) stream_get_contents($pipes[2]));
        fclose($pipes[2]);

        if (proc_close($process) !== 0 || ! is_file($path)) {
            throw new RuntimeException('Nu am putut genera fragmentul audio de probă. '.$error);
        }

        return $path;
    }
}
