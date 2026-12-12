<?php

namespace App\Http\Controllers\Media;

use App\Http\Controllers\Controller;
use App\Models\Song;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class StudioSongMediaController extends Controller
{
    public function audio(Song $song): BinaryFileResponse
    {
        return $this->file($song->audio_path);
    }

    public function footage(Song $song, int $footage): BinaryFileResponse
    {
        $material = $song->footages()->findOrFail($footage);

        return $this->file($material->thumb_path ?? $material->poster_path ?? $material->path);
    }

    private function file(string $path): BinaryFileResponse
    {
        abort_if($path === '', 404);
        $absolutePath = Storage::disk('local')->path($path);
        abort_unless(is_file($absolutePath), 404);

        return response()->file($absolutePath)->setPrivate();
    }
}
