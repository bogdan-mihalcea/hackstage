<?php

use App\Lyrics\WhisperTranscriber;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;

beforeEach(function () {
    $this->whisperFixture = sys_get_temp_dir().'/seed-whisper-test-'.bin2hex(random_bytes(8));
    mkdir($this->whisperFixture.'/ffmpeg-bin', 0700, true);
    mkdir($this->whisperFixture.'/uvx-bin', 0700);

    $ffmpeg = $this->whisperFixture.'/ffmpeg-bin/ffmpeg';
    file_put_contents($ffmpeg, <<<'SH'
        #!/bin/sh
        printf '%s\n' "$@" > "$HOME/ffmpeg_args"
        for last do :; done
        printf fake > "$last"
        SH);
    chmod($ffmpeg, 0700);
    config([
        'seed.ffmpeg' => $ffmpeg,
        'seed.whisper.enabled' => true,
        'seed.whisper.uvx' => $this->whisperFixture.'/uvx-bin/uvx',
        'seed.whisper.home' => $this->whisperFixture,
        'seed.whisper.timeout' => 3,
    ]);
});

afterEach(function () {
    File::deleteDirectory($this->whisperFixture);
});

function fakeWhisperBinary(string $action): void
{
    $binary = config('seed.whisper.uvx');
    file_put_contents($binary, <<<'SH'
        #!/bin/sh
        printf '%s\n' "$@" > "$HOME/whisper_args"
        printf '%s\n' "$HOME" "$PATH" "$HF_HUB_OFFLINE" "${SEED_TEST_PRIVATE-unset}" > "$HOME/environment"
        printf '%s' "$PWD" > "$HOME/work"
        SH.PHP_EOL.$action.PHP_EOL);
    chmod($binary, 0700);
}

it('runs an isolated offline transcription with explicit audio and prompt options', function () {
    fakeWhisperBinary(<<<'SH'
        printf '%s' '{"segments":[{"text":"Bună","start":0,"end":1,"words":[{"word":" Bună","start":0,"end":1}]}]}' > audio.json
        SH);
    $prompt = 'Cântec de probă '.str_repeat('î', 900);
    putenv('SEED_TEST_PRIVATE=fictiv');

    try {
        $segments = app(WhisperTranscriber::class)->transcribe('/private/track.mp3', "  Cântec\n de probă ".str_repeat('î', 900));
    } finally {
        putenv('SEED_TEST_PRIVATE');
    }

    $directory = $this->whisperFixture;
    $work = file_get_contents($directory.'/work');
    $environment = file($directory.'/environment', FILE_IGNORE_NEW_LINES);
    $ffmpegArgs = file($directory.'/ffmpeg_args', FILE_IGNORE_NEW_LINES);
    $wav = $ffmpegArgs[array_key_last($ffmpegArgs)];
    $output = dirname($wav);
    expect($segments)->toBe([['text' => 'Bună', 'start' => 0, 'end' => 1, 'words' => [['word' => ' Bună', 'start' => 0, 'end' => 1]]]])
        ->and(basename($wav))->toBe('audio.wav')
        ->and(basename($output))->toBe(basename($work))
        ->and($ffmpegArgs)->toBe([
            '-nostdin', '-hide_banner', '-loglevel', 'error', '-i', '/private/track.mp3',
            '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', $wav,
        ])
        ->and(file($directory.'/whisper_args', FILE_IGNORE_NEW_LINES))->toBe([
            '--offline', '--python', '3.12', '--from', 'mlx-whisper', 'mlx_whisper', $wav,
            '--model', 'mlx-community/whisper-large-v3-turbo', '--language', 'ro',
            '--word-timestamps', 'True', '--condition-on-previous-text', 'False', '--hallucination-silence-threshold', '2',
            '--output-format', 'json', '--output-dir', $output, '--verbose', 'False', '--initial-prompt='.mb_substr($prompt, 0, 800),
        ])
        ->and($environment[0])->toBe($directory)
        ->and($environment[1])->toStartWith($directory.'/uvx-bin:'.$directory.'/ffmpeg-bin:')
        ->and(array_slice($environment, 2))->toBe(['1', 'unset'])
        ->and(is_dir($work))->toBeFalse();
});

it('cleans up and logs a short diagnostic when transcription fails', function (string $command, string $reason) {
    fakeWhisperBinary($command);
    config(['seed.whisper.timeout' => 1]);
    Log::spy();

    $start = hrtime(true);
    expect(app(WhisperTranscriber::class)->transcribe('/private/track.mp3', "Vers privat\nÎn proba fictivă"))->toBeNull()
        ->and((hrtime(true) - $start) / 1e9)->toBeLessThan(3)
        ->and(is_dir(file_get_contents($this->whisperFixture.'/work')))->toBeFalse();

    Log::shouldHaveReceived('warning')->once()->withArgs(function (string $message, array $context) use ($reason): bool {
        expect($message)->toBe('Whisper transcription failed')
            ->and($context['reason'])->toBe($reason)
            ->and($context['stderr_tail'])->not->toContain('Vers privat')
            ->and(strlen($context['stderr_tail']))->toBeLessThanOrEqual(500);
        if ($reason === 'exit code 1') {
            expect($context['stderr_tail'])->toContain('deliberate failure');
        }

        return true;
    });
})->with([
    'exit' => ['for last do :; done; printf "%s\n" "$last" "deliberate failure" >&2; exit 1', 'exit code 1'],
    'timeout' => ['exec sleep 5', 'timeout'],
    'garbage' => ['printf "{" > audio.json', 'invalid JSON'],
    'missing output' => ['exit 0', 'missing or unreadable output'],
    'wrong shape' => ['printf "{}" > audio.json', 'missing segments'],
]);

it('returns null when the uvx binary is missing', function () {
    Log::spy();

    expect(app(WhisperTranscriber::class)->transcribe('/private/track.mp3'))->toBeNull();

    Log::shouldHaveReceived('warning')->once();
});

it('does not start any binary when transcription is disabled', function () {
    config(['seed.whisper.enabled' => false]);
    Log::spy();

    expect(app(WhisperTranscriber::class)->transcribe('/private/track.mp3'))->toBeNull()
        ->and(file_exists($this->whisperFixture.'/ffmpeg_args'))->toBeFalse();

    Log::shouldHaveReceived('warning')->once()->with('Whisper transcription failed', ['reason' => 'disabled', 'stderr_tail' => '']);
});
