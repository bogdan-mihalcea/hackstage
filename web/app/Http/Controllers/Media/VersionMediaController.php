<?php

namespace App\Http\Controllers\Media;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class VersionMediaController extends Controller
{
    public function __invoke(Request $request, string $file)
    {
        if (! preg_match('/\A\d+\.(?:mp4|jpg)\z/', $file)) {
            return response()->json(['message' => 'Fișierul nu există.'], 404);
        }

        $path = Storage::disk('local')->path('media/versions/'.$file);
        if (! is_file($path)) {
            return response()->json(['message' => 'Fișierul nu există.'], 404);
        }

        return response()->file($path);
    }
}
