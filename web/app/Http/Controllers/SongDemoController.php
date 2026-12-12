<?php

namespace App\Http\Controllers;

use App\Access\Viewer;
use App\Jobs\GenerateBatch;
use App\Models\Song;
use App\Songs\LoadDemoSong;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SongDemoController extends Controller
{
    public function store(LoadDemoSong $loader): RedirectResponse
    {
        $loader->load();

        return redirect()->route('studio');
    }

    public function generate(int $id, Viewer $viewer): RedirectResponse
    {
        DB::transaction(function () use ($id, $viewer): void {
            $song = Song::visibleTo($viewer)->lockForUpdate()->find($id) ?? abort(404, 'Piesa nu există.');
            if (! in_array($song->status, ['versuri', 'gata'], true)) {
                throw ValidationException::withMessages([
                    'batch' => 'Poți genera un lot din pagina de verificare a versurilor sau după ce lotul curent este gata.',
                ]);
            }

            $song->update(['status' => 'analiza', 'error' => null]);
        });

        (new GenerateBatch($id))->enqueue();

        return redirect()->route('songs.show', $id);
    }
}
