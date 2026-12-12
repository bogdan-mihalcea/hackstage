<?php

namespace App\Songs;

use App\Jobs\GenerateBatch;
use App\Models\Footage;
use App\Models\Song;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

class LoadDemoSong
{
    private const DEFAULT_TITLE = 'Drumul de hârtie';

    private const DEFAULT_ARTIST = 'Mira de Hârtie';

    private const FALLBACK_FOOTAGES = [
        'clip-pov.webp' => 'Gașcă pe drum la apus',
        'clip-festival.webp' => 'Confetti în lumina serii',
        'clip-mesaj.webp' => 'Prietenii privind apusul',
        'clip-tranzitie.webp' => 'Dans în ploaie de confetti',
        'fan-1.webp' => 'Mână cu brățări colorate',
        'fan-2.webp' => 'Ochelari roz pe prosop',
        'fan-3.webp' => 'Pantofi colorați în pași de dans',
        'fan-4.webp' => 'Steag sclipitor la apus',
    ];

    public function load(bool $fresh = false): Song
    {
        $existing = Song::query()->where('is_demo', true)->where('is_stage', false)->first();

        if ($existing && ! $fresh) {
            $shouldDispatch = DB::transaction(function () use ($existing): bool {
                $song = Song::query()->lockForUpdate()->find($existing->id);
                if (! $song || $song->batch_id !== null || $song->status !== 'versuri') {
                    return false;
                }

                $song->forceFill(['status' => 'analiza'])->save();

                return true;
            });

            if ($shouldDispatch) {
                GenerateBatch::dispatch($existing->id)->onQueue('priority');
            }

            return $existing->fresh();
        }

        if ($existing) {
            $existing->delete();
        }

        $disk = Storage::disk('local');
        $materialDirectory = storage_path('app/private/demo-song');
        $audioFile = $this->findAudio($materialDirectory);
        $usesPlaceholder = $audioFile === null;

        if ($usesPlaceholder) {
            $audioPath = 'demo-song/placeholder-audio.m4a';
            $absoluteAudioPath = $disk->path($audioPath);
            if (! $disk->exists($audioPath)) {
                $this->generatePlaceholderAudio($absoluteAudioPath);
            }
        } else {
            $audioPath = 'demo-song/'.basename($audioFile);
            $absoluteAudioPath = $audioFile;
        }

        $duration = $this->probeDuration($absoluteAudioPath);
        $metadata = $this->songMetadata($materialDirectory);
        $lyricsFile = is_file($materialDirectory.'/lyrics.lrc')
            ? $materialDirectory.'/lyrics.lrc'
            : database_path('demo/lyrics.lrc');
        $lyrics = app(LrcParser::class)->parse((string) file_get_contents($lyricsFile));

        $song = DB::transaction(function () use ($metadata, $audioPath, $duration, $lyrics, $materialDirectory, $usesPlaceholder): Song {
            $song = Song::query()->create([
                'title' => $metadata['title'],
                'artist' => $metadata['artist'],
                'audio_path' => $audioPath,
                'duration' => $duration,
                'lyrics' => $lyrics,
                'lyrics_source' => 'lrc',
                'status' => 'versuri',
                'prep_step' => 'refren',
                'is_demo' => true,
                'is_stage' => false,
            ]);

            $this->loadFootages($song, $materialDirectory, $usesPlaceholder);
            $song->forceFill(['status' => 'analiza'])->save();

            return $song;
        });

        GenerateBatch::dispatch($song->id)->onQueue('priority');

        return $song;
    }

    private function findAudio(string $directory): ?string
    {
        foreach (['mp3', 'wav', 'm4a'] as $extension) {
            $path = $directory.'/audio.'.$extension;
            if (is_file($path)) {
                return $path;
            }
        }

        return null;
    }

    private function generatePlaceholderAudio(string $outputPath): void
    {
        $directory = dirname($outputPath);
        if (! is_dir($directory) && ! mkdir($directory, 0775, true) && ! is_dir($directory)) {
            throw new RuntimeException('Nu s-a putut pregăti folderul pentru audio-ul demo.');
        }

        $source = 'aevalsrc=0.12*sin(2*PI*110*t)+0.06*sin(2*PI*220*t)+0.12*sin(2*PI*60*t)*if(lt(mod(t\,0.5)\,0.08)\,1\,0):s=44100:d=60';
        $result = Process::timeout(120)->run([
            config('seed.ffmpeg', 'ffmpeg'),
            '-hide_banner',
            '-loglevel', 'error',
            '-f', 'lavfi',
            '-i', $source,
            '-c:a', 'aac',
            '-b:a', '128k',
            '-y',
            $outputPath,
        ]);

        if (! $result->successful() || ! is_file($outputPath)) {
            throw new RuntimeException('Nu s-a putut genera audio-ul demonstrativ.');
        }
    }

    private function probeDuration(string $audioPath): float
    {
        $result = Process::timeout(30)->run([
            config('seed.ffprobe', 'ffprobe'),
            '-v', 'error',
            '-show_entries', 'format=duration',
            '-of', 'default=noprint_wrappers=1:nokey=1',
            $audioPath,
        ]);
        $duration = trim($result->output());

        if (! $result->successful() || ! is_numeric($duration)) {
            throw new RuntimeException('Nu s-a putut citi durata audio-ului demo.');
        }

        return round((float) $duration, 2);
    }

    /**
     * @return array{title: string, artist: string}
     */
    private function songMetadata(string $directory): array
    {
        $metadataPath = $directory.'/song.json';
        if (! is_file($metadataPath)) {
            return ['title' => self::DEFAULT_TITLE, 'artist' => self::DEFAULT_ARTIST];
        }

        $metadata = json_decode((string) file_get_contents($metadataPath), true);

        return [
            'title' => is_string($metadata['title'] ?? null) && $metadata['title'] !== ''
                ? $metadata['title']
                : self::DEFAULT_TITLE,
            'artist' => is_string($metadata['artist'] ?? null) && $metadata['artist'] !== ''
                ? $metadata['artist']
                : self::DEFAULT_ARTIST,
        ];
    }

    private function loadFootages(Song $song, string $materialDirectory, bool $usesPlaceholder): void
    {
        $disk = Storage::disk('local');
        $imageDirectory = $materialDirectory.'/images';
        $uploads = [];

        if (! $usesPlaceholder && is_dir($imageDirectory)) {
            $labelFile = $imageDirectory.'/labels.json';
            $labels = is_file($labelFile)
                ? json_decode((string) file_get_contents($labelFile), true)
                : [];

            foreach (glob($imageDirectory.'/*') ?: [] as $source) {
                $extension = strtolower(pathinfo($source, PATHINFO_EXTENSION));
                if (! in_array($extension, ['jpg', 'jpeg', 'png', 'webp', 'mp4', 'mov'], true)) {
                    continue;
                }

                $name = basename($source);
                $uploads[] = [
                    'source' => $source,
                    'name' => $name,
                    'label' => is_string($labels[$name] ?? null) && $labels[$name] !== ''
                        ? $labels[$name]
                        : pathinfo($name, PATHINFO_FILENAME),
                ];
            }
        }

        if ($uploads !== []) {
            foreach ($uploads as $upload) {
                $path = 'demo-song/footage/'.$upload['name'];
                if (! $disk->exists($path)) {
                    $disk->put($path, fopen($upload['source'], 'r'));
                }

                $this->createFootage($song, $path, $upload['label'], 'upload');
            }

            return;
        }

        foreach (self::FALLBACK_FOOTAGES as $name => $label) {
            $source = public_path('images/landing/'.$name);
            $path = 'demo-song/footage/'.$name;
            if (! $disk->exists($path)) {
                $disk->put($path, file_get_contents($source));
            }

            $this->createFootage($song, $path, $label, 'ai_image');
        }
    }

    private function createFootage(Song $song, string $path, string $label, string $origin): void
    {
        $dimensions = @getimagesize(Storage::disk('local')->path($path));

        Footage::query()->create([
            'song_id' => $song->id,
            'label' => $label,
            'path' => $path,
            'thumb_path' => $dimensions ? $path : null,
            'width' => $dimensions[0] ?? null,
            'height' => $dimensions[1] ?? null,
            'hdr' => false,
            'origin' => $origin,
        ]);
    }
}
