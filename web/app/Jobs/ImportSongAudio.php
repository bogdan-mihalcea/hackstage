<?php

namespace App\Jobs;

use App\Models\Song;
use App\Songs\Import\CutVideoFootage;
use App\Songs\Import\DownloadSongAudio;
use App\Songs\Import\DownloadSongVideo;
use App\Songs\Import\ResolveSongLink;
use DomainException;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

class ImportSongAudio implements ShouldQueue
{
    use Queueable;

    private const FOOTAGE_FAILED = 'Nu am putut lua imagini din videoclipul piesei. Adaugă tu imagini sau filmări și încearcă din nou.';

    public int $timeout;

    public int $tries = 1;

    public bool $failOnTimeout = true;

    public function __construct(public int $songId, public string $link, public bool $fillTitle, public bool $fillArtist)
    {
        $this->timeout = (int) config('seed.link_import.timeout') + (int) config('seed.link_import.video_timeout')
            + CutVideoFootage::TIMEOUT + 60;
    }

    public function handle(ResolveSongLink $resolver, DownloadSongAudio $downloader, DownloadSongVideo $videoDownloader, CutVideoFootage $cutter): void
    {
        $claimed = $this->pendingSong()->whereNull('prep_step')->where('audio_path', '')->update([
            'prep_step' => 'descarcare',
        ]);
        if ($claimed === 0) {
            return;
        }

        $audio = null;
        $video = null;
        $destination = null;
        $saved = false;
        $needsFootage = false;
        $footageSaved = false;
        $disk = Storage::disk('local');
        $message = DownloadSongAudio::FAILED;

        try {
            $resolved = $resolver->resolve($this->link);
            $audio = $downloader->download($resolved['target']);
            $metadata = $audio['metadata'];
            $channel = $this->metadataText($metadata['channel'] ?? null, $metadata['uploader'] ?? null);
            $videoTitle = $this->metadataText($metadata['title'] ?? null);

            $message = 'Nu am putut salva fișierul audio al piesei. Încearcă din nou.';
            $directory = "songs/{$this->songId}";
            $destination = $directory.'/audio.m4a';
            if ($disk->putFileAs($directory, $audio['path'], 'audio.m4a') === false) {
                throw new RuntimeException('Could not store imported audio.');
            }

            $updates = [
                'audio_path' => $destination,
                'import_source' => json_encode([
                    'link' => $this->link,
                    'source' => $resolved['source'],
                    'youtube_id' => $metadata['id'],
                    'youtube_title' => $videoTitle,
                    'channel' => $channel,
                    'searched' => $resolved['source'] !== 'youtube',
                ], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
            ];
            [$namedArtist, $namedTitle] = $this->fromVideoTitle($videoTitle);
            $title = $this->metadataText($resolved['title'] ?? null, $metadata['track'] ?? null, $namedTitle, $videoTitle);
            $artist = $this->metadataText($resolved['artist'] ?? null, $metadata['artist'] ?? null, $namedArtist, $channel);
            if ($this->fillTitle && $title !== null) {
                $updates['title'] = Str::limit($title, 255, '');
            }
            if ($this->fillArtist && $artist !== null) {
                $updates['artist'] = Str::limit($artist, 255, '');
            }

            $needsFootage = $this->pendingSong()->whereDoesntHave('footages')->exists();
            if ($needsFootage) {
                $updates['prep_step'] = 'imagini';
            }
            $saved = $this->pendingSong()->update($updates) > 0;
            if (! $saved) {
                return;
            }

            if ($needsFootage) {
                $message = self::FOOTAGE_FAILED;
                $video = $videoDownloader->download($metadata['id']);
                $this->pendingSong()->where('prep_step', 'imagini')->touch();
                $footageSaved = $this->storeFootage($cutter->cut($video));
                if (! $footageSaved) {
                    return;
                }
            }

            $message = 'Nu am putut porni pregătirea piesei. Încearcă din nou.';
            PrepareSong::dispatch($this->songId)->onQueue('default');
        } catch (DomainException $exception) {
            $discardAudio = $needsFootage && ! $footageSaved;
            $this->markError($discardAudio ? $message : $exception->getMessage(), $discardAudio);
        } catch (Throwable $exception) {
            report($exception);
            $this->markError($message, $needsFootage && ! $footageSaved);
        } finally {
            if ($audio !== null) {
                File::deleteDirectory(dirname($audio['path']));
            }
            if ($video !== null) {
                File::deleteDirectory(dirname($video));
            }
            if ($needsFootage && ! $footageSaved) {
                $disk->deleteDirectory($this->footageDirectory());
            }
            if ($destination !== null && (! $saved || ($needsFootage && ! $footageSaved))) {
                $disk->delete($destination);
            }
        }
    }

    public function failed(?Throwable $exception): void
    {
        $expired = $this->pendingSong()->where('prep_step', 'imagini')->update([
            'status' => 'eroare',
            'prep_step' => null,
            'error' => self::FOOTAGE_FAILED,
            'audio_path' => '',
        ]);
        if ($expired > 0) {
            $disk = Storage::disk('local');
            $disk->deleteDirectory($this->footageDirectory());
            $disk->delete("songs/{$this->songId}/audio.m4a");

            return;
        }

        $this->markError(DownloadSongAudio::FAILED);
    }

    /** @param list<array{file: string, poster: string, start: float, duration: float}> $clips */
    private function storeFootage(array $clips): bool
    {
        if (count($clips) < 4) {
            throw new RuntimeException('Fewer than four usable clips in the song video.');
        }

        $disk = Storage::disk('local');
        $directory = $this->footageDirectory();
        $rows = [];
        foreach ($clips as $index => $clip) {
            $name = 'clip-'.($index + 1);
            $path = $disk->putFileAs($directory, $clip['file'], $name.'.mp4');
            $poster = $disk->putFileAs($directory, $clip['poster'], $name.'.jpg');
            if ($path === false || $poster === false) {
                throw new RuntimeException('Could not store imported video footage.');
            }

            $start = (int) floor($clip['start']);
            $rows[] = [
                'label' => sprintf('Videoclip %d:%02d', intdiv($start, 60), $start % 60),
                'path' => $path,
                'poster_path' => $poster,
                'duration' => $clip['duration'],
                'origin' => 'videoclip',
            ];
        }

        return DB::transaction(function () use ($rows): bool {
            if ($this->pendingSong()->where('prep_step', 'imagini')->update(['prep_step' => null]) === 0) {
                return false;
            }

            Song::query()->findOrFail($this->songId)->footages()->createMany($rows);

            return true;
        });
    }

    private function footageDirectory(): string
    {
        return "songs/{$this->songId}/images/videoclip";
    }

    private function pendingSong(): Builder
    {
        return Song::query()->whereKey($this->songId)->where('status', 'nou');
    }

    private function markError(string $message, bool $discardAudio = false): void
    {
        $updates = ['status' => 'eroare', 'prep_step' => null, 'error' => $message];
        if ($discardAudio) {
            $updates['audio_path'] = '';
        }
        $this->pendingSong()->update($updates);
    }

    /**
     * Music videos are named "Artist - Title | Videoclip Oficial"; the lyrics search needs them apart.
     *
     * @return array{?string, ?string}
     */
    private function fromVideoTitle(?string $videoTitle): array
    {
        $name = preg_replace('/\s*[\(\[][^\)\]]*[\)\]]|\s*[|•].*$/u', '', (string) $videoTitle);
        if (! preg_match('/^(.{2,80}?)\s+[-–—]\s+(.{1,120})$/u', trim((string) $name), $parts)) {
            return [null, null];
        }

        return [trim($parts[1]), trim($parts[2], " \t\"„”«»")];
    }

    private function metadataText(mixed ...$values): ?string
    {
        foreach ($values as $value) {
            if (is_string($value) && ($text = Str::squish($value)) !== '') {
                return $text;
            }
        }

        return null;
    }
}
