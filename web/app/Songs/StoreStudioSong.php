<?php

namespace App\Songs;

use App\Models\Song;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use RuntimeException;
use Throwable;

class StoreStudioSong
{
    public const RULES = [
        'lrc' => 'bail|nullable|file|extensions:lrc,txt|max:1024',
        'lyrics_text' => 'nullable|string|max:10000',
        'footage' => 'required|array|list|min:4|max:12',
        'footage.*' => 'bail|required|file|extensions:jpg,jpeg,png,webp,mp4,mov|mimetypes:image/jpeg,image/png,image/webp,video/mp4,video/quicktime|max:102400',
        'labels' => 'nullable|array|list|max:12',
        'labels.*' => 'nullable|string|max:255',
    ];

    public const MESSAGES = [
        'title.required' => 'Scrie titlul piesei.',
        'title.string' => 'Titlul trebuie să fie text.',
        'title.max' => 'Titlul poate avea cel mult 255 de caractere.',
        'artist.required' => 'Scrie numele artistului.',
        'artist.string' => 'Numele artistului trebuie să fie text.',
        'artist.max' => 'Numele artistului poate avea cel mult 255 de caractere.',
        'lrc.file' => 'Alege un fișier LRC valid.',
        'lrc.uploaded' => 'Nu am putut primi fișierul LRC. Limita este de 1 MB.',
        'lrc.extensions' => 'Alege un fișier .lrc sau .txt.',
        'lrc.max' => 'Fișierul LRC poate avea cel mult 1 MB.',
        'lyrics_text.string' => 'Versurile trebuie să fie text.',
        'lyrics_text.max' => 'Versurile pot avea cel mult 10.000 de caractere.',
        'footage.required' => 'Adaugă cel puțin 4 imagini sau filmări.',
        'footage.array' => 'Trimite imaginile și filmările ca listă de fișiere.',
        'footage.list' => 'Trimite imaginile și filmările ca listă de fișiere.',
        'footage.min' => 'Adaugă cel puțin 4 imagini sau filmări.',
        'footage.max' => 'Poți adăuga cel mult 12 imagini sau filmări.',
        'footage.*.required' => 'Alege o imagine sau o filmare.',
        'footage.*.file' => 'Alege o imagine sau o filmare validă.',
        'footage.*.uploaded' => 'Nu am putut primi fișierul. Limita este de 100 MB.',
        'footage.*.extensions' => 'Alege o imagine JPG, PNG, WEBP sau o filmare MP4, MOV.',
        'footage.*.mimetypes' => 'Alege o imagine JPG, PNG, WEBP sau o filmare MP4, MOV.',
        'footage.*.max' => 'Fiecare imagine sau filmare poate avea cel mult 100 MB.',
        'labels.array' => 'Trimite etichetele ca listă.',
        'labels.list' => 'Trimite etichetele ca listă.',
        'labels.max' => 'Poți adăuga cel mult 12 etichete.',
        'labels.*.string' => 'Eticheta trebuie să fie text.',
        'labels.*.max' => 'Eticheta poate avea cel mult 255 de caractere.',
    ];

    public function store(array $data, bool $isStage = false): Song
    {
        $directory = null;
        try {
            return DB::transaction(function () use ($data, $isStage, &$directory): Song {
                $song = Song::query()->create([
                    'title' => $data['title'],
                    'artist' => $data['artist'],
                    'audio_path' => '',
                    'status' => 'nou',
                    'is_stage' => $isStage,
                ]);
                $directory = "songs/{$song->id}";
                if (isset($data['audio'])) {
                    $audioPath = $this->storeFile($data['audio'], $directory, 'audio');
                    $song->update(['audio_path' => $audioPath]);
                }

                if (isset($data['lrc'])) {
                    $this->storeFile($data['lrc'], $directory, 'lyrics', 'lrc');
                } elseif (isset($data['lyrics_text']) && ! Storage::disk('local')->put($directory.'/lyrics.txt', $data['lyrics_text'])) {
                    throw new RuntimeException('Nu s-au putut salva versurile piesei.');
                }

                foreach ($data['footage'] ?? [] as $index => $file) {
                    $name = (string) Str::uuid();
                    $path = $this->storeFile($file, $directory.'/images', $name);
                    $isImage = str_starts_with($file->getMimeType() ?? '', 'image/');
                    $dimensions = $isImage ? @getimagesize($file->getRealPath()) : false;
                    $defaultLabel = Str::squish(str_replace(['_', '-'], ' ', pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME)));

                    $song->footages()->create([
                        'label' => $data['labels'][$index] ?? Str::limit($defaultLabel ?: 'Material încărcat', 255, ''),
                        'path' => $path,
                        'thumb_path' => $isImage ? $path : null,
                        'width' => $dimensions[0] ?? null,
                        'height' => $dimensions[1] ?? null,
                        'origin' => 'upload',
                    ]);
                }

                return $song;
            });
        } catch (Throwable $exception) {
            if ($directory !== null) {
                Storage::disk('local')->deleteDirectory($directory);
            }
            report($exception);

            throw ValidationException::withMessages([
                'upload' => 'Nu am putut salva fișierele piesei. Încearcă din nou.',
            ]);
        }
    }

    private function storeFile(UploadedFile $file, string $directory, string $name, ?string $extension = null): string
    {
        $extension ??= strtolower($file->getClientOriginalExtension());
        $path = $file->storeAs($directory, $name.'.'.$extension, 'local');
        if ($path === false) {
            throw new RuntimeException('Nu s-a putut salva un fișier al piesei.');
        }

        return $path;
    }
}
