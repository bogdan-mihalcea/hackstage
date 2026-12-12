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
     * @return array{source: string, rows: array, offset: ?float, verified: int, with_words: int, replaced_by_transcript: int, transcript_rows: int}|array{error: string}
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
        }

        $synced = isset($found['synced']) ? $this->parser->parse(Str::chopStart($found['synced'], "\u{FEFF}")) : [];
        $whisperEnabled = config('seed.whisper.enabled');
        $segments = null;
        if ($whisperEnabled) {
            $progress?->__invoke('transcriere');
            try {
                $segments = $this->whisper->transcribe($disk->path($song->audio_path), $knownLyrics);
            } catch (Throwable $exception) {
                if ($synced === []) {
                    throw $exception;
                }

                report($exception);
            }
        }

        if ($synced !== []) {
            return $this->merger->merge($synced, $segments ?? []);
        }

        $rows = $this->transcript->build($segments ?? [], $knownLyrics);
        if ($rows === []) {
            return ['error' => $whisperEnabled ? self::TRANSCRIPTION_FAILED : self::LRC_REQUIRED];
        }

        return [
            'source' => 'transcriere',
            'rows' => $rows,
            'offset' => null,
            'verified' => 0,
            'with_words' => count(array_filter($rows, fn (array $row) => isset($row['words']))),
            'replaced_by_transcript' => 0,
            'transcript_rows' => 0,
        ];
    }

    private function writtenPath(Song $song): string
    {
        return "songs/{$song->id}/lyrics.txt";
    }
}
