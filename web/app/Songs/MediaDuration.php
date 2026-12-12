<?php

namespace App\Songs;

use Illuminate\Support\Facades\Process;
use RuntimeException;

class MediaDuration
{
    public function seconds(string $path): float
    {
        $result = Process::timeout(10)->run([
            config('seed.ffprobe', 'ffprobe'),
            '-v', 'error',
            '-show_entries', 'format=duration',
            '-of', 'default=noprint_wrappers=1:nokey=1',
            $path,
        ]);
        $output = trim($result->output());
        $seconds = is_numeric($output) ? round((float) $output, 2) : 0;

        if (! $result->successful() || ! is_finite($seconds) || $seconds <= 0) {
            throw new RuntimeException('Nu s-a putut citi durata fișierului media.');
        }

        return $seconds;
    }
}
