<?php

return [
    'ffmpeg' => env('SEED_FFMPEG', 'ffmpeg'),
    'ffprobe' => env('SEED_FFPROBE', 'ffprobe'),

    // Folders added to PATH so FFmpeg is found from web requests too.
    'extra_path' => env('SEED_EXTRA_PATH', '/opt/homebrew/bin:/usr/local/bin'),
];
