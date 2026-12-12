<?php

namespace App\Jobs;

use App\Models\Song;
use App\Songs\Import\DownloadSongAudio;
use App\Songs\Import\ResolveSongLink;
use DomainException;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;
use Throwable;

class ImportSongAudio implements ShouldQueue
{
    use Queueable;

    public int $timeout;

    public int $tries = 1;

    public bool $failOnTimeout = true;

    public function __construct(public int $songId, public string $link, public bool $fillTitle, public bool $fillArtist)
    {
        $this->timeout = (int) config('seed.link_import.timeout') + 30;
    }

    public function handle(ResolveSongLink $resolver, DownloadSongAudio $downloader): void
    {
        $claimed = $this->pendingSong()->whereNull('prep_step')->where('audio_path', '')->update([
            'prep_step' => 'descarcare',
        ]);
        if ($claimed === 0) {
            return;
        }

        $audio = null;
        $destination = null;
        $saved = false;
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
            $title = $this->metadataText($resolved['title'] ?? null, $metadata['track'] ?? null, $videoTitle);
            $artist = $this->metadataText($resolved['artist'] ?? null, $metadata['artist'] ?? null, $channel);
            if ($this->fillTitle && $title !== null) {
                $updates['title'] = Str::limit($title, 255, '');
            }
            if ($this->fillArtist && $artist !== null) {
                $updates['artist'] = Str::limit($artist, 255, '');
            }

            $saved = $this->pendingSong()->update($updates) > 0;
            if ($saved) {
                $message = 'Nu am putut porni pregătirea piesei. Încearcă din nou.';
                PrepareSong::dispatch($this->songId)->onQueue('default');
            }
        } catch (DomainException $exception) {
            $this->markError($exception->getMessage());
        } catch (Throwable $exception) {
            report($exception);
            $this->markError($message);
        } finally {
            if ($audio !== null) {
                File::deleteDirectory(dirname($audio['path']));
            }
            if ($destination !== null && ! $saved) {
                $disk->delete($destination);
            }
        }
    }

    public function failed(?Throwable $exception): void
    {
        $this->markError(DownloadSongAudio::FAILED);
    }

    private function pendingSong(): Builder
    {
        return Song::query()->whereKey($this->songId)->where('status', 'nou');
    }

    private function markError(string $message): void
    {
        $this->pendingSong()->update(['status' => 'eroare', 'prep_step' => null, 'error' => $message]);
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
