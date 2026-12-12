<?php

namespace App\Http\Controllers;

use App\Jobs\GenerateBatch;
use App\Models\Song;
use App\Songs\LoadDemoSong;
use Illuminate\Http\RedirectResponse;

class SongDemoController extends Controller
{
    public function store(LoadDemoSong $loader): RedirectResponse
    {
        $loader->load();

        return redirect()->route('studio');
    }

    public function generate(int $id): RedirectResponse
    {
        $song = Song::query()->findOrFail($id);
        GenerateBatch::dispatch($song->id)->onQueue('priority');

        return redirect()->back();
    }
}
