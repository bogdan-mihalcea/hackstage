<?php

namespace App\Songs\Import;

use App\Songs\MediaDuration;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Symfony\Component\Process\Process;

class CutVideoFootage
{
    public const TIMEOUT = 240;

    private const CLIP_SECONDS = 5;

    private const SCENE_FRAME_SECONDS = 0.125;

    public function __construct(private MediaDuration $duration) {}

    /**
     * Writes the clips and posters alongside the source in its temporary directory.
     *
     * @return list<array{file: string, poster: string, start: float, duration: float}>
     */
    public function cut(string $source): array
    {
        $started = microtime(true);
        $deadline = $started + self::TIMEOUT;
        $first = 5.0;
        $last = $this->duration->seconds($source) - 8;
        $count = min((int) config('seed.link_import.footage_clips'), (int) floor(($last - $first) / self::CLIP_SECONDS));
        if ($count <= 0) {
            return [];
        }

        $scenes = $this->ffmpeg([
            '-i', $source, '-an', '-sn', '-dn',
            '-vf', "fps=8,scale=320:-2,select='gt(scene,0.3)',showinfo", '-f', 'null', '-',
        ], $deadline, 90);
        preg_match_all('/\bpts_time:([\d.]+)/', $scenes, $matches);
        $changes = array_map('floatval', $matches[1]);
        $detected = microtime(true);
        $slice = ($last - $first) / $count;
        $starts = [];
        $rejected = [];

        for ($index = 0; $index < $count; $index++) {
            $from = $first + $slice * $index;
            $to = $first + $slice * ($index + 1) - self::CLIP_SECONDS;
            foreach ($this->candidates($changes, $from, $to) as $start) {
                if ($this->isUsable($source, $start, $deadline)) {
                    $starts[] = $start;
                    break;
                }
                $rejected[(string) $start] = true;
            }
        }

        if (count($starts) < $count) {
            $end = $last - self::CLIP_SECONDS;
            $grid = array_map(fn (int $index) => $first + $index * self::CLIP_SECONDS, range(0, (int) floor(($end - $first) / self::CLIP_SECONDS)));
            $alternatives = [...$this->candidates($changes, $first, $end), ...$grid];
            foreach ($alternatives as $start) {
                $overlaps = array_filter($starts, fn (float $selected) => abs($selected - $start) < self::CLIP_SECONDS);
                if (isset($rejected[(string) $start]) || $overlaps !== []) {
                    continue;
                }
                if (! $this->isUsable($source, $start, $deadline)) {
                    $rejected[(string) $start] = true;

                    continue;
                }
                $starts[] = $start;
                if (count($starts) === $count) {
                    break;
                }
            }
        }

        sort($starts);
        $clips = [];
        foreach ($starts as $index => $start) {
            $base = dirname($source).'/clip-'.($index + 1);
            $file = $base.'.mp4';
            $poster = $base.'.jpg';
            $this->ffmpeg([
                '-ss', (string) $start, '-i', $source, '-t', (string) self::CLIP_SECONDS,
                '-map', '0:v:0', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
                '-crf', '20', '-preset', 'veryfast', '-movflags', '+faststart', $file,
            ], $deadline, 30);
            $duration = $this->duration->seconds($file);
            $this->ffmpeg([
                '-ss', (string) ($duration / 2), '-i', $file, '-frames:v', '1',
                '-vf', "scale='min(640,iw)':-2", '-q:v', '3', '-update', '1', $poster,
            ], $deadline, 10);
            $clips[] = compact('file', 'poster', 'start', 'duration');
        }

        Log::info('Cut song video footage', [
            'clips' => count($clips),
            'detection_seconds' => round($detected - $started, 2),
            'cutting_seconds' => round(microtime(true) - $detected, 2),
        ]);

        return $clips;
    }

    /**
     * @param  list<float>  $changes
     * @return list<float>
     */
    private function candidates(array $changes, float $from, float $to): array
    {
        $center = ($from + $to) / 2;
        $scenes = [];
        foreach ($changes as $index => $change) {
            $start = $change + self::SCENE_FRAME_SECONDS;
            if ($start < $from || $start > $to) {
                continue;
            }
            $scenes[] = [
                'start' => $start,
                'crosses' => $start + self::CLIP_SECONDS > ($changes[$index + 1] ?? INF) - self::SCENE_FRAME_SECONDS,
            ];
        }
        usort($scenes, fn (array $a, array $b) => [$a['crosses'], abs($a['start'] - $center)] <=> [$b['crosses'], abs($b['start'] - $center)]);

        $starts = [...array_column($scenes, 'start'), $center, $from, $to, ($from + $center) / 2, ($center + $to) / 2];

        return array_values(array_unique(array_map(fn (float $start) => round($start, 3), $starts)));
    }

    private function isUsable(string $source, float $start, float $deadline): bool
    {
        $analysis = $this->ffmpeg([
            '-ss', (string) $start, '-i', $source, '-t', (string) self::CLIP_SECONDS, '-an', '-sn', '-dn',
            '-vf', 'fps=10,scale=320:-2,blackdetect=d=3:pix_th=0.12:pic_th=0.95,freezedetect=n=-50dB:d=3',
            '-f', 'null', '-',
        ], $deadline, 15);

        return ! str_contains($analysis, 'black_start:') && ! str_contains($analysis, 'lavfi.freezedetect.freeze_start:');
    }

    private function ffmpeg(array $arguments, float $deadline, int $timeout): string
    {
        $remaining = $deadline - microtime(true);
        if ($remaining <= 0) {
            throw new RuntimeException('Song video cutting timed out.');
        }

        $process = new Process([
            config('seed.ffmpeg', 'ffmpeg'), '-hide_banner', '-nostdin', '-nostats', '-y', ...$arguments,
        ], timeout: min($remaining, $timeout));
        $process->mustRun();

        return $process->getErrorOutput();
    }
}
