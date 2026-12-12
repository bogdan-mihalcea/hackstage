<?php

namespace App\Lyrics;

use App\Models\Song;
use App\Songs\LrcParser;
use Closure;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

class PrepareLyrics
{
    public const LRC_REQUIRED = 'Încarcă și fișierul LRC al piesei. Transcrierea automată nu este disponibilă încă.';

    public const TRANSCRIPTION_FAILED = 'Nu am putut transcrie piesa. Încarcă fișierul LRC sau încearcă din nou.';

    public function __construct(
        private FindLyricsOnline $finder,
        private WhisperTranscriber $whisper,
        private RowsFromTranscript $transcript,
        private LrcParser $parser,
        private MergeSyncedTimes $merger,
    ) {}

    public function lookupAvailable(Song $song): bool
    {
        return config('seed.lyrics_lookup.enabled')
            && ! Storage::disk('local')->fileExists($this->writtenPath($song));
    }

    /**
     * Prepare the lyrics of a song without an uploaded LRC.
     *
     * @return array{source: string, rows: array, synced_fallbacks: int, offset: ?float}|array{error: string}
     */
    public function prepare(Song $song, float $duration, bool $forceLookup = false, ?Closure $progress = null): array
    {
        $disk = Storage::disk('local');
        $textPath = $this->writtenPath($song);
        $hasWritten = $disk->fileExists($textPath);
        $knownLyrics = $hasWritten ? $disk->get($textPath) : null;
        $found = null;
        if (! $hasWritten && ($forceLookup || config('seed.lyrics_lookup.enabled'))) {
            $progress?->__invoke('cautare');
            $found = $this->finder->find($song->title, $song->artist, $duration);
            $knownLyrics = $found['plain'] ?? null;
        }

        $synced = isset($found['synced']) ? $this->parser->parse(Str::chopStart($found['synced'], "\u{FEFF}")) : [];
        $whisperEnabled = config('seed.whisper.enabled');
        if ($whisperEnabled) {
            $progress?->__invoke('transcriere');
            try {
                $segments = $this->whisper->transcribe($disk->path($song->audio_path), $knownLyrics);
            } catch (Throwable $exception) {
                if ($synced === []) {
                    throw $exception;
                }

                report($exception);
                $segments = null;
            }

            $rows = $segments === null ? [] : $this->transcript->build($segments, $knownLyrics, keepWritten: $found !== null);
            if ($rows !== []) {
                return $found === null
                    ? ['source' => 'transcriere', 'rows' => $rows, 'synced_fallbacks' => 0, 'offset' => null]
                    : ['source' => 'internet', ...$this->merger->merge($rows, $synced)];
            }
        }

        if ($synced === []) {
            return ['error' => $whisperEnabled ? self::TRANSCRIPTION_FAILED : self::LRC_REQUIRED];
        }

        foreach ($synced as &$row) {
            $row['section'] ??= 'strofa';
            unset($row['words']);
        }
        unset($row);

        return [
            'source' => 'internet',
            ...$this->merger->merge($synced, []),
            'synced_fallbacks' => count($synced),
        ];
    }

    private function writtenPath(Song $song): string
    {
        return "songs/{$song->id}/lyrics.txt";
    }
}
