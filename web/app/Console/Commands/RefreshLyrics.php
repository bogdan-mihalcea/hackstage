<?php

namespace App\Console\Commands;

use App\Lyrics\PrepareLyrics;
use App\Models\Song;
use App\Models\Version;
use App\Songs\MediaDuration;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Throwable;

class RefreshLyrics extends Command
{
    protected $signature = 'seed:refresh-lyrics {song : Song ID}';

    protected $description = 'Prepare the lyrics of a stored song again and return it to review';

    public function handle(PrepareLyrics $preparation, MediaDuration $probe): int
    {
        $id = (string) $this->argument('song');
        $song = ctype_digit($id) ? Song::query()->find($id) : null;
        if (($reason = $this->refusal($song)) !== null) {
            $this->error($reason);

            return self::FAILURE;
        }

        $disk = Storage::disk('local');
        if ($song->audio_path === '' || ! $disk->fileExists($song->audio_path)) {
            $this->error('Fișierul audio al piesei nu mai este disponibil.');

            return self::FAILURE;
        }

        $message = 'Nu am putut citi fișierul audio al piesei.';
        try {
            $duration = $probe->seconds($disk->path($song->audio_path));
            $message = 'Nu am putut reîmprospăta versurile piesei.';
            $result = $preparation->prepare($song, $duration, forceLookup: true);
            $reason = $result['error'] ?? $this->saveLyrics($song, $result);
        } catch (Throwable $exception) {
            report($exception);
            $reason = $message;
        }

        if ($reason !== null) {
            $this->error($reason);

            return self::FAILURE;
        }

        $offset = $result['offset'] === null ? 'indisponibil' : sprintf('%+.2f s', $result['offset']);
        $this->info("Sursă {$result['source']}");
        $this->info('Rânduri pregătite '.count($result['rows']));
        $this->info("Rânduri LRCLIB verificate {$result['verified']}");
        $this->info("Rânduri cu timpi pe cuvinte {$result['with_words']}");
        $this->info("Rânduri LRCLIB înlocuite cu transcrierea {$result['replaced_by_transcript']}");
        $this->info("Rânduri adăugate din transcriere {$result['transcript_rows']}");
        $this->info("Decalaj estimat {$offset}");

        return self::SUCCESS;
    }

    private function saveLyrics(Song $song, array $result): ?string
    {
        return DB::transaction(function () use ($song, $result): ?string {
            // Generation and studio edits can run while the audio is being transcribed.
            $current = Song::query()->lockForUpdate()->find($song->id);
            if (($reason = $this->refusal($current)) !== null) {
                return $reason;
            }
            if ($current->getRawOriginal() !== $song->getRawOriginal()) {
                return 'Piesa a fost modificată în timpul pregătirii. Rulează comanda din nou.';
            }

            $current->update([
                'lyrics' => $result['rows'],
                'lyrics_source' => $result['source'],
                'status' => 'versuri',
                'prep_step' => 'refren',
                'error' => null,
            ]);

            return null;
        });
    }

    private function refusal(?Song $song): ?string
    {
        if ($song === null) {
            return 'Piesa nu există.';
        }
        if (in_array($song->status, ['nou', 'pregatire', 'analiza'], true)) {
            return 'Piesa sau lotul ei este în pregătire. Așteaptă să se termine.';
        }
        if ($song->lyrics_source === 'lrc' || Storage::disk('local')->fileExists("songs/{$song->id}/lyrics.lrc")) {
            return 'Piesa are versuri dintr-un fișier LRC încărcat.';
        }
        if (Version::query()->whereIn('render_status', Version::PENDING_RENDER_STATUSES)
            ->whereHas('variant', fn ($query) => $query->where('song_id', $song->id))->exists()) {
            return 'Piesa are clipuri în coadă sau în randare. Așteaptă să se termine.';
        }

        return null;
    }
}
