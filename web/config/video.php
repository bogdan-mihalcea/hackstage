<?php

$homebrewFfmpeg = '/opt/homebrew/bin/ffmpeg';
$homebrewFfprobe = '/opt/homebrew/bin/ffprobe';

return [
    'ffmpeg' => env('FFMPEG_BINARY', is_executable($homebrewFfmpeg) ? $homebrewFfmpeg : 'ffmpeg'),
    'ffprobe' => env('FFPROBE_BINARY', is_executable($homebrewFfprobe) ? $homebrewFfprobe : 'ffprobe'),
    'timeout' => (int) env('FFMPEG_TIMEOUT', 120),
    'still_motion' => env('VIDEO_STILL_MOTION', true),
];
