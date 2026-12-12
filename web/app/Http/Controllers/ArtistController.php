<?php

namespace App\Http\Controllers;

use App\Access\Viewer;
use App\Models\Artist;
use App\Studio\ArtistRoster;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ArtistController extends Controller
{
    public function index(Viewer $viewer, ArtistRoster $roster): Response
    {
        return Inertia::render('artists/Index', ['artists' => $roster->for($viewer)]);
    }

    public function show(Artist $artist, Viewer $viewer, ArtistRoster $roster): Response
    {
        $artist = Artist::visibleTo($viewer)->findOrFail($artist->id);

        return Inertia::render('artists/Show', [
            ...$roster->forArtist($viewer, $artist),
            'can_delete_artists' => $viewer->isTeam(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $artist = DB::transaction(fn () => Artist::query()->create($this->validateArtist($request)), attempts: 3);

        return redirect()->route('artists.show', $artist);
    }

    public function update(Request $request, Artist $artist, Viewer $viewer): RedirectResponse
    {
        DB::transaction(function () use ($request, $artist, $viewer): void {
            $artist = Artist::visibleTo($viewer)->lockForUpdate()->findOrFail($artist->id);
            $data = $this->validateArtist($request, $artist);

            if ($artist->name !== $data['name']) {
                $artist->songs()->update(['artist' => $data['name']]);
            }
            $artist->update($data);
        }, attempts: 3);

        return redirect()->route('artists.show', $artist);
    }

    public function destroy(Artist $artist, Viewer $viewer): RedirectResponse
    {
        abort_unless($viewer->isTeam(), 404);

        DB::transaction(function () use ($artist): void {
            $artist = Artist::query()->lockForUpdate()->findOrFail($artist->id);
            if ($artist->songs()->exists()) {
                throw ValidationException::withMessages([
                    'delete_artist' => 'Șterge sau mută mai întâi piesele acestui artist.',
                ])->errorBag('deleteArtist');
            }

            $artist->delete();
        }, attempts: 3);

        return redirect()->route('artists.index');
    }

    private function validateArtist(Request $request, ?Artist $artist = null): array
    {
        if (is_string($request->input('name'))) {
            $request->merge(['name' => Str::trim($request->input('name'))]);
        }
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'genre' => 'nullable|string|max:60',
            'note' => 'nullable|string|max:500',
        ], [
            'name.required' => 'Scrie numele artistului.',
            'name.string' => 'Numele artistului trebuie să fie text.',
            'name.max' => 'Numele poate avea cel mult 255 de caractere.',
            'genre.string' => 'Genul muzical trebuie să fie text.',
            'genre.max' => 'Genul muzical poate avea cel mult 60 de caractere.',
            'note.string' => 'Nota trebuie să fie text.',
            'note.max' => 'Nota poate avea cel mult 500 de caractere.',
        ]);
        $key = Artist::nameKey($data['name']);
        if (Artist::query()->where('name_key', $key)->when($artist, fn ($query) => $query->whereKeyNot($artist->id))->exists()) {
            throw ValidationException::withMessages(['name' => 'Există deja un artist cu acest nume.']);
        }

        return [...$data, 'name_key' => $key];
    }
}
