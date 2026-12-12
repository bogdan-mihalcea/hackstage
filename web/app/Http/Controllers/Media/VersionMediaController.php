<?php

namespace App\Http\Controllers\Media;

use App\Access\Viewer;
use App\Http\Controllers\Controller;
use App\Models\Version;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Storage;

class VersionMediaController extends Controller
{
    public function __invoke(Viewer $viewer, string $file)
    {
        if (! preg_match('/\A(\d+)\.(?:mp4|jpg)\z/', $file, $matches)) {
            return response()->json(['message' => 'Fișierul nu există.'], 404);
        }

        $path = Storage::disk('local')->path('media/versions/'.$file);
        if (! is_file($path) || (! $viewer->isTeam() && ! Version::query()->whereKey($matches[1])
            ->whereHas('variant', fn (Builder $variants) => $variants->visibleTo($viewer))->exists())) {
            return response()->json(['message' => 'Fișierul nu există.'], 404);
        }

        // Never let a shared cache keep a clip: the stage song's files are for the team only.
        $response = response()->file($path);
        $response->setPrivate();
        $response->headers->addCacheControlDirective('no-store');

        return $response;
    }
}
