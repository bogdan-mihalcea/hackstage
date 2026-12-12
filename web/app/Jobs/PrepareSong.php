<?php

namespace App\Jobs;

use App\Lyrics\PrepareLyrics;
use App\Models\Song;
use App\Songs\LrcParser;
use App\Songs\MediaDuration;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Storage;
use Throwable;

class PrepareSong implements ShouldQueue
{
    use Queueable;

    public int $timeout = 180;

    public int $tries = 1;

    public bool $failOnTimeout = true;

    public function __construct(public int $songId)
    {
        if (config('seed.whisper.enabled')) {
            $this->timeout = min(300, max($this->timeout, (int) config('seed.whisper.timeout') + 30));
        }
    }

    public function handle(LrcParser $parser, MediaDuration $probe, PrepareLyrics $preparation): void
    {
        $song = Song::query()->find($this->songId);
        if (! $song) {
            return;
        }

        $claimed = Song::query()->whereKey($song->id)->where('status', 'nou')->update([
            'status' => 'pregatire',
            'prep_step' => 'import',
        ]);
        if ($claimed === 0) {
            return;
        }

        $message = 'Nu am putut importa versurile. Verifică fișierul LRC și încarcă piesa din nou.';

        try {
            $disk = Storage::disk('local');
            $lrcPath = "songs/{$song->id}/lyrics.lrc";
            $hasLrc = $disk->fileExists($lrcPath);

            if (! $hasLrc && ! config('seed.whisper.enabled') && ! $preparation->lookupAvailable($song)) {
                $this->markError(PrepareLyrics::LRC_REQUIRED);

                return;
            }

            $audioPath = $disk->path($song->audio_path);
            $message = 'Nu am putut citi fișierul audio. Verifică fișierul și încarcă piesa din nou.';
            $duration = $probe->seconds($audioPath);

            if ($hasLrc) {
                $message = 'Nu am putut importa versurile. Verifică fișierul LRC și încarcă piesa din nou.';
                $lrc = $disk->get($lrcPath);
                $lyrics = $parser->parse(str_starts_with($lrc, "\u{FEFF}") ? substr($lrc, 3) : $lrc);
                $source = 'lrc';
                $message = 'Fișierul LRC nu conține versuri cu timpi pe rând.';
            } else {
                $message = PrepareLyrics::TRANSCRIPTION_FAILED;
                $result = $preparation->prepare($song, $duration, progress: function (string $step) use ($song): void {
                    Song::query()->whereKey($song->id)->where('status', 'pregatire')->update(['prep_step' => $step]);
                });
                $lyrics = $result['rows'] ?? [];
                $source = $result['source'] ?? null;
                $message = $result['error'] ?? $message;
            }

            if ($lyrics === []) {
                $this->markError($message);

                return;
            }

            foreach ($lyrics as &$row) {
                $row['section'] ??= 'strofa';
            }
            unset($row);

            foreach ($song->footages()->whereNull('thumb_path')->get() as $footage) {
                $message = "Nu am putut citi filmarea „{$footage->label}”. Verifică fișierul și încarcă piesa din nou.";
                $footage->update(['duration' => $probe->seconds($disk->path($footage->path))]);
            }

            $message = 'Nu am putut salva piesa pregătită. Încarcă piesa din nou.';
            Song::query()->whereKey($song->id)->where('status', 'pregatire')->update([
                'duration' => $duration,
                'lyrics' => json_encode($lyrics, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
                'lyrics_source' => $source,
                'status' => 'versuri',
                'prep_step' => 'refren',
                'error' => null,
            ]);
        } catch (Throwable $exception) {
            report($exception);
            $this->markError($message);
        }
    }

    public function failed(?Throwable $exception): void
    {
        $this->markError('Nu am putut termina pregătirea piesei. Încarcă piesa din nou.');
    }

    private function markError(string $message): void
    {
        Song::query()->whereKey($this->songId)->whereIn('status', ['nou', 'pregatire'])->update([
            'status' => 'eroare',
            'prep_step' => null,
            'error' => $message,
        ]);
    }
}
