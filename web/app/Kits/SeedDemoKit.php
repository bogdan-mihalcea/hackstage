<?php

namespace App\Kits;

use Closure;
use RuntimeException;
use Symfony\Component\Process\ExecutableFinder;
use Symfony\Component\Process\Process;
use Throwable;

class SeedDemoKit
{
    /**
     * @param  Closure(string): void  $info
     * @param  Closure(string): void  $line
     * @param  Closure(string): void  $error
     */
    public function handle(Closure $info, Closure $line, Closure $error): int
    {
        $token = 'demoKit001';
        $existing = Kit::query()->where('token', $token)->first();
        if ($existing !== null) {
            $this->printReadyDetails($existing->token, $info, $line);

            return 0;
        }

        $ffmpeg = (new ExecutableFinder)->find('ffmpeg');
        if ($ffmpeg === null) {
            $error('FFmpeg nu este disponibil pe server.');

            return 1;
        }

        try {
            $sourceDirectory = storage_path('app/kit-seed-source');
            if (! is_dir($sourceDirectory) && ! mkdir($sourceDirectory, 0775, true) && ! is_dir($sourceDirectory)) {
                throw new RuntimeException('Nu se poate crea directorul pentru fișierele demo.');
            }

            $audioPath = $sourceDirectory.'/synthetic-song.wav';
            $clipPath = $sourceDirectory.'/approved-clip.mp4';
            $posterPath = $sourceDirectory.'/approved-poster.jpg';
            $this->generateSyntheticSong($ffmpeg, $audioPath);
            $this->generateSyntheticClip($ffmpeg, $sourceDirectory, $clipPath, $posterPath);

            $fixturePath = base_path('../app/src/fixtures/kit-open.json');
            $fixture = is_file($fixturePath)
                ? json_decode((string) file_get_contents($fixturePath), true)
                : null;
            $lyrics = is_array($fixture) && is_array($fixture['lyrics'] ?? null)
                ? $fixture['lyrics']
                : self::builtInLyrics();

            $aiLabel = is_array($fixture) && is_string($fixture['ai_label'] ?? null)
                ? $fixture['ai_label']
                : 'Montaj asistat de AI';

            $kit = IssueKit::run(
                token: $token,
                version_id: 407,
                title: 'Drumul de hârtie',
                artist: 'Mira de Hârtie',
                fan_prompt: 'Filmează un obiect care îți amintește de piesă.',
                song_audio_path: $audioPath,
                fragment_start: 4,
                fragment_end: 12,
                lyrics: $lyrics,
                clip_video_path: $clipPath,
                clip_poster_path: $posterPath,
                ai_label: $aiLabel,
            );

            $this->printReadyDetails($kit->token, $info, $line);

            return 0;
        } catch (Throwable $exception) {
            $error($exception->getMessage());

            return 1;
        }
    }

    /** @param array<int, string> $args */
    private function runFfmpeg(string $ffmpeg, array $args, string $failureMessage): void
    {
        $process = new Process([$ffmpeg, '-hide_banner', '-loglevel', 'error', '-y', ...$args]);
        $process->setTimeout(120);
        $process->run();

        if (! $process->isSuccessful()) {
            $stderr = trim($process->getErrorOutput());
            if ($stderr === '') {
                $stderr = trim($process->getOutput());
            }

            throw new RuntimeException($failureMessage.': '.(substr($stderr, -4000) ?: 'procesul a eșuat fără mesaj.'));
        }
    }

    private function generateSyntheticSong(string $ffmpeg, string $audioPath): void
    {
        $this->runFfmpeg($ffmpeg, [
            '-f', 'lavfi',
            '-i', 'sine=frequency=220:sample_rate=44100:duration=20',
            '-af', 'volume=0.25',
            '-c:a', 'pcm_s16le',
            $audioPath,
        ], 'Nu s-a putut crea piesa sintetică');
    }

    private function generateSyntheticClip(string $ffmpeg, string $sourceDirectory, string $clipPath, string $posterPath): void
    {
        $labelPath = $sourceDirectory.'/clip-label.png';
        $this->generateClipLabel($labelPath);
        $this->runFfmpeg($ffmpeg, [
            '-f', 'lavfi',
            '-i', 'color=c=0x20243A:s=1080x1920:r=30:d=8',
            '-loop', '1',
            '-framerate', '30',
            '-i', $labelPath,
            '-filter_complex', '[0:v][1:v]overlay=(W-w)/2:(H-h)/2:format=auto',
            '-t', '8',
            '-an',
            '-c:v', 'libx264',
            '-preset', 'ultrafast',
            '-crf', '28',
            '-pix_fmt', 'yuv420p',
            '-movflags', '+faststart',
            $clipPath,
        ], 'Nu s-a putut crea clipul aprobat demo');

        $this->runFfmpeg($ffmpeg, [
            '-ss', '0.5',
            '-i', $clipPath,
            '-frames:v', '1',
            '-q:v', '3',
            $posterPath,
        ], 'Nu s-a putut crea posterul demo');
    }

    private function generateClipLabel(string $labelPath): void
    {
        if (! function_exists('imagettftext')) {
            throw new RuntimeException('PHP GD are nevoie de suport FreeType pentru eticheta clipului demo.');
        }

        $fontPath = collect([
            '/System/Library/Fonts/Supplemental/Arial.ttf',
            '/System/Library/Fonts/Helvetica.ttc',
            '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
        ])->first(fn (string $path): bool => is_file($path));

        if (! is_string($fontPath)) {
            throw new RuntimeException('Nu s-a găsit un font TTF pentru eticheta clipului demo.');
        }

        $image = imagecreatetruecolor(1080, 180);
        imagealphablending($image, false);
        imagesavealpha($image, true);
        imagefill($image, 0, 0, imagecolorallocatealpha($image, 0, 0, 0, 127));

        $label = 'Clip aprobat · probă';
        $bounds = imagettfbbox(54, 0, $fontPath, $label);
        if ($bounds === false) {
            imagedestroy($image);
            throw new RuntimeException('Nu s-a putut măsura textul etichetei demo.');
        }

        $textWidth = $bounds[4] - $bounds[0];
        $color = imagecolorallocatealpha($image, 255, 255, 255, 0);
        $drawn = imagettftext($image, 54, 0, (int) ((1080 - $textWidth) / 2), 120, $color, $fontPath, $label);
        $written = $drawn !== false && imagepng($image, $labelPath);
        imagedestroy($image);

        if (! $written) {
            throw new RuntimeException('Nu s-a putut genera eticheta clipului demo.');
        }
    }

    /** @return array<int, array<string, mixed>> */
    private static function builtInLyrics(): array
    {
        return [
            ['id' => 'L1', 'start' => 0, 'end' => 4, 'text' => 'Lumina cade peste drum', 'words' => [['Lumina', 0], ['cade', 1], ['peste', 2], ['drum', 3]]],
            ['id' => 'L2', 'start' => 4, 'end' => 8, 'text' => 'Mergem împreună mai departe', 'words' => [['Mergem', 4], ['împreună', 5], ['mai', 6], ['departe', 7]]],
        ];
    }

    private function printReadyDetails(string $token, Closure $info, Closure $line): void
    {
        $info('Kit URL: /k/'.$token);
        $line("curl -s -X POST -H 'X-Fan-Key: test123' -H 'Content-Type: application/json' -d '{\"entry\":\"qr\"}' http://127.0.0.1:8010/api/k/{$token}/open");
    }
}
