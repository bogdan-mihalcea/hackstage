<?php

$aiDriver = env('SEED_AI_DRIVER');

return [
    'label_name' => env('SEED_LABEL_NAME', 'Casa ta de discuri'),
    'ffmpeg' => env('SEED_FFMPEG', 'ffmpeg'),
    'ffprobe' => env('SEED_FFPROBE', 'ffprobe'),
    // Public address used in links meant for phones (the kit link and its QR code).
    'public_url' => env('SEED_PUBLIC_URL'),

    'team_users' => env('SEED_TEAM_USERS', ''),

    // On the laptop that runs the server: a request without an account that
    // did not come through the tunnel or a proxy counts as the team.
    'local_is_team' => env('SEED_LOCAL_IS_TEAM', false),
    'stale_minutes' => 10,

    // Folders added to PATH so FFmpeg is found from web requests too.
    'extra_path' => env('SEED_EXTRA_PATH', '/opt/homebrew/bin:/usr/local/bin'),

    'whisper' => [
        'enabled' => env('SEED_WHISPER', false),
        'uvx' => env('SEED_UVX_BINARY', 'uvx'),
        'model' => 'mlx-community/whisper-large-v3-turbo',
        'language' => 'ro',
        'timeout' => 240,
        'home' => env('SEED_WHISPER_HOME'),
    ],

    'lyrics_lookup' => [
        'enabled' => env('SEED_LYRICS_LOOKUP', false),
        'timeout' => 8,
    ],

    'link_import' => [
        'enabled' => env('SEED_LINK_IMPORT', false),
        // Imported songs are team-only unless this is switched off.
        'as_stage' => env('SEED_IMPORT_AS_STAGE', true),
        'uvx' => env('SEED_UVX_BINARY', 'uvx'),
        'home' => env('SEED_WHISPER_HOME'),
        // Node binary handed to yt-dlp; without it YouTube downloads are throttled or refused.
        'node' => env('SEED_NODE_BINARY'),
        'timeout' => 150,
        'video_timeout' => 420,
        'max_seconds' => 600,
        'footage_clips' => 8,
    ],

    'ai' => [
        'driver' => $aiDriver,
        'mode' => env('SEED_AI_MODE', $aiDriver === 'codex' ? 'codex' : 'claude'),
        'codex_binary' => env('SEED_CODEX_BINARY', 'codex'),
        'codex_home' => env('SEED_CODEX_HOME'),
        'codex_model' => env('SEED_CODEX_MODEL', 'gpt-6.2-sol'),
        'codex_reasoning_effort' => env('SEED_CODEX_REASONING_EFFORT', 'low'),
        'codex_service_tier' => env('SEED_CODEX_SERVICE_TIER', 'priority'),
    ],
];
