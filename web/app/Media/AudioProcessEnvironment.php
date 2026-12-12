<?php

namespace App\Media;

class AudioProcessEnvironment
{
    public static function for(string $binary, ?string $home): array
    {
        $home = $home ?: getenv('HOME');
        if (! $home && function_exists('posix_getpwuid') && function_exists('posix_geteuid')) {
            $home = posix_getpwuid(posix_geteuid())['dir'] ?? '';
        }

        $path = [];
        foreach ([$binary, config('seed.ffmpeg', 'ffmpeg')] as $executable) {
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
        ];
    }
}
