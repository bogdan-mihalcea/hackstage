<?php

namespace App\Http\Controllers;

use App\Access\Viewer;
use App\Jobs\ImportSongAudio;
use App\Models\Song;
use App\Songs\Import\ResolveSongLink;
use App\Songs\StoreStudioSong;
use Closure;
use DomainException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Throwable;

class StudioSongImportController extends Controller
{
    public function store(Request $request, Viewer $viewer, ResolveSongLink $resolver, StoreStudioSong $store): RedirectResponse
    {
        abort_unless(config('seed.link_import.enabled') && $viewer->isTeam(), 404);

        $data = $request->validate([
            'link' => ['bail', 'required', 'string', 'max:500', function (string $attribute, string $value, Closure $fail) use ($resolver): void {
                try {
                    $resolver->parse($value);
                } catch (DomainException $exception) {
                    $fail($exception->getMessage());
                }
            }],
            'rights' => 'accepted',
            'title' => 'nullable|string|max:255',
            'artist' => 'nullable|string|max:255',
            ...StoreStudioSong::RULES,
            'footage' => ['sometimes', 'array', 'list', 'max:12', Rule::when(($request->all()['footage'] ?? null) !== [], 'min:4')],
        ], [
            'link.required' => 'Adaugă linkul piesei.',
            'link.string' => 'Adaugă un link valid pentru piesă.',
            'link.max' => 'Linkul poate avea cel mult 500 de caractere.',
            'rights.accepted' => 'Confirmă că ai dreptul să folosești piesa.',
            ...StoreStudioSong::MESSAGES,
        ]);

        $fillTitle = ! isset($data['title']);
        $fillArtist = ! isset($data['artist']);
        $data['title'] ??= 'Piesă din link';
        $data['artist'] ??= 'Artist necunoscut';
        // A song taken from a link is released music: unless the server says
        // otherwise, only the team may see it, from the moment the row exists.
        $song = $store->store($data, isStage: (bool) config('seed.link_import.as_stage', true));

        try {
            ImportSongAudio::dispatch($song->id, $data['link'], $fillTitle, $fillArtist)->onQueue('default');
        } catch (Throwable $exception) {
            report($exception);
            Song::query()->whereKey($song->id)->where('status', 'nou')->update([
                'status' => 'eroare',
                'prep_step' => null,
                'error' => 'Nu am putut porni importul piesei. Încearcă din nou.',
            ]);
        }

        return redirect()->route('songs.show', $song);
    }
}
