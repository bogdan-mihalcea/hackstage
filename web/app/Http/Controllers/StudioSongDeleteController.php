<?php

namespace App\Http\Controllers;

use App\Access\Viewer;
use App\Models\ApiRequest;
use App\Models\Song;
use App\Models\Version;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Throwable;

class StudioSongDeleteController extends Controller
{
    public function __invoke(Song $song, Viewer $viewer): RedirectResponse
    {
        abort_unless($viewer->isTeam(), 404);

        $error = DB::transaction(function () use ($song): ?string {
            $song = Song::query()->lockForUpdate()->findOrFail($song->id);
            $busy = 'Piesa este în lucru. Așteaptă să se termine, apoi șterge-o.';
            if (in_array($song->status, ['nou', 'pregatire', 'analiza'], true)) {
                return $busy;
            }

            // Match the lock order used by rendering, approval and correction.
            $song->batches()->orderBy('id')->lockForUpdate()->get(['id']);
            $variants = $song->variants()->orderBy('id')->lockForUpdate()->get(['id']);
            $versions = Version::query()->whereIn('variant_id', $variants->modelKeys())
                ->orderBy('id')->lockForUpdate()->get();

            if ($versions->contains(fn (Version $version) => in_array($version->render_status, Version::PENDING_RENDER_STATUSES, true))) {
                return $busy;
            }
            if ($versions->contains(fn (Version $version) => $version->kit_token !== null)) {
                return 'Piesa are un kit emis pentru fani și nu poate fi ștearsă.';
            }

            $paths = $versions->flatMap(fn (Version $version) => [
                $version->output_path,
                $version->poster_path,
                "media/versions/{$version->id}.mp4",
                "media/versions/{$version->id}.jpg",
            ])->filter()->unique()->values()->all();
            $directory = "songs/{$song->id}";

            ApiRequest::query()->whereIn('route', [
                "POST /api/songs/{$song->id}/generate",
                ...$variants->map(fn ($variant) => "POST /api/variants/{$variant->id}/correct"),
            ])->delete();
            $song->delete();

            DB::afterCommit(function () use ($paths, $directory): void {
                try {
                    $disk = Storage::disk('local');
                    $filesDeleted = $disk->delete($paths);
                    $directoryDeleted = $disk->deleteDirectory($directory);
                    if (! $filesDeleted || ! $directoryDeleted) {
                        throw new RuntimeException("Could not remove all studio media for {$directory}.");
                    }
                } catch (Throwable $exception) {
                    report($exception);
                }
            });

            return null;
        }, attempts: 3);

        if ($error !== null) {
            return back()->withErrors(['delete_song' => $error], 'deleteSong');
        }

        return redirect()->route('studio')->with('song_deleted', 'Piesa a fost ștearsă.');
    }
}
