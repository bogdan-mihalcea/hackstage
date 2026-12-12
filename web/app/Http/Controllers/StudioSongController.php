<?php

namespace App\Http\Controllers;

use App\Jobs\PrepareSong;
use App\Models\Footage;
use App\Models\Song;
use App\Models\Version;
use App\Songs\ExpireStaleWork;
use App\Songs\StoreStudioSong;
use App\Studio\SongInsights;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class StudioSongController extends Controller
{
    public function store(Request $request, StoreStudioSong $store): RedirectResponse
    {
        $data = $request->validate([
            'title' => 'required|string|max:255',
            'artist' => 'required|string|max:255',
            'audio' => 'bail|required|file|extensions:mp3,wav,m4a,aac|mimetypes:audio/*,video/mp4,video/x-m4a,video/quicktime|max:61440',
            ...StoreStudioSong::RULES,
        ], [
            'audio.required' => 'Alege fișierul audio al piesei.',
            'audio.file' => 'Alege un fișier audio valid.',
            'audio.uploaded' => 'Nu am putut primi fișierul audio. Limita este de 60 MB.',
            'audio.extensions' => 'Alege un fișier MP3, WAV, M4A sau AAC.',
            'audio.mimetypes' => 'Alege un fișier MP3, WAV, M4A sau AAC.',
            'audio.max' => 'Fișierul audio poate avea cel mult 60 MB.',
            ...StoreStudioSong::MESSAGES,
        ]);

        $song = $store->store($data);

        try {
            PrepareSong::dispatch($song->id)->onQueue('default');
        } catch (Throwable $exception) {
            report($exception);
            Song::query()->whereKey($song->id)->where('status', 'nou')->update([
                'status' => 'eroare',
                'error' => 'Nu am putut porni pregătirea piesei. Încarcă piesa din nou.',
            ]);
        }

        return redirect()->route('songs.show', $song);
    }

    public function show(Song $song, ExpireStaleWork $expiry, SongInsights $insights): Response
    {
        $expiry->runThrottled(Song::query()->whereKey($song->id), 'song:'.$song->id);
        $song->refresh();

        return Inertia::render('songs/Show', [
            'song' => $song->only(['id', 'title', 'artist', 'status', 'duration', 'is_demo', 'is_stage', 'prep_step', 'error', 'lyrics_source', 'import_source']),
            'lyrics' => fn () => $song->lyrics ?? [],
            'footages' => fn () => $song->footages()->orderBy('id')->get()->map(fn (Footage $footage) => [
                'id' => $footage->id,
                'label' => $footage->label,
                'origin' => $footage->origin,
                'thumbnail_url' => ($footage->thumb_path ?? $footage->poster_path) !== null
                    ? route('media.songs.footage', [$song, $footage], absolute: false)
                    : null,
            ]),
            'audio_url' => route('media.songs.audio', $song, absolute: false),
            'batch' => fn () => $this->batchData($song),
            'insights' => fn () => $insights->for($song),
            'has_kit' => fn () => $song->variants()->whereHas('versions', fn ($query) => $query->whereNotNull('kit_token'))->exists(),
        ]);
    }

    public function lyrics(Request $request, Song $song): RedirectResponse
    {
        DB::transaction(function () use ($request, $song): void {
            $song = Song::query()->lockForUpdate()->findOrFail($song->id);
            if ($song->status !== 'versuri') {
                throw ValidationException::withMessages([
                    'lyrics' => 'Versurile pot fi modificate doar în pasul de verificare.',
                ]);
            }

            $data = $request->validate([
                'lyrics' => 'required|array|list|min:1',
                'lyrics.*' => 'required|array:id,start,end,text,section',
                'lyrics.*.id' => 'required|string|distinct:strict',
                'lyrics.*.start' => 'required|numeric|min:0|lt:lyrics.*.end',
                'lyrics.*.end' => 'required|numeric',
                'lyrics.*.text' => 'required|string',
                'lyrics.*.section' => 'required|in:refren,strofa',
            ], [
                'lyrics.required' => 'Păstrează cel puțin un rând de versuri.',
                'lyrics.array' => 'Trimite versurile ca listă de rânduri.',
                'lyrics.list' => 'Trimite versurile ca listă de rânduri.',
                'lyrics.min' => 'Păstrează cel puțin un rând de versuri.',
                'lyrics.*.required' => 'Completează rândul de versuri.',
                'lyrics.*.array' => 'Rândul de versuri nu are formatul corect.',
                'lyrics.*.id.required' => 'Rândul de versuri trebuie să aibă un identificator.',
                'lyrics.*.id.string' => 'Identificatorul rândului nu este valid.',
                'lyrics.*.id.distinct' => 'Fiecare rând trebuie să apară o singură dată.',
                'lyrics.*.start.required' => 'Completează timpul de început.',
                'lyrics.*.start.numeric' => 'Timpul de început trebuie să fie în secunde.',
                'lyrics.*.start.min' => 'Timpul de început trebuie să fie cel puțin zero.',
                'lyrics.*.start.lt' => 'Începutul trebuie să fie înaintea sfârșitului.',
                'lyrics.*.end.required' => 'Completează timpul de sfârșit.',
                'lyrics.*.end.numeric' => 'Timpul de sfârșit trebuie să fie în secunde.',
                'lyrics.*.text.required' => 'Scrie textul rândului.',
                'lyrics.*.text.string' => 'Versul trebuie să fie text.',
                'lyrics.*.section.required' => 'Alege Refren sau Strofă.',
                'lyrics.*.section.in' => 'Alege Refren sau Strofă.',
            ]);

            $previous = collect($song->lyrics ?? [])->keyBy('id');
            $previousEnd = 0;
            $rows = [];
            foreach ($data['lyrics'] as $index => $row) {
                $original = $previous->get($row['id']);
                if ($original === null) {
                    throw ValidationException::withMessages([
                        "lyrics.{$index}.id" => 'Rândul nu mai există. Reîncarcă pagina înainte de a salva.',
                    ]);
                }

                $row['start'] = (float) $row['start'];
                $row['end'] = (float) $row['end'];
                if (! is_finite($row['start']) || ! is_finite($row['end'])) {
                    throw ValidationException::withMessages([
                        "lyrics.{$index}.end" => 'Folosește timpi valizi în secunde.',
                    ]);
                }
                if ($row['start'] < $previousEnd) {
                    throw ValidationException::withMessages([
                        "lyrics.{$index}.start" => 'Rândurile trebuie să fie în ordine și să nu se suprapună.',
                    ]);
                }

                $newWords = preg_split('/\s+/u', $row['text'], flags: PREG_SPLIT_NO_EMPTY) ?: [];
                if (isset($original['words']) && count($original['words']) === count($newWords)) {
                    $row['words'] = array_map(fn (array $word, string $text) => [$text, $word[1]], $original['words'], $newWords);
                }
                if (isset($original['fixed_from'])) {
                    $row['fixed_from'] = $original['fixed_from'];
                }

                $rows[] = $row;
                $previousEnd = $row['end'];
            }

            $song->update(['lyrics' => $rows]);
        });

        return redirect()->route('songs.show', $song);
    }

    private function batchData(Song $song): ?array
    {
        $batch = $song->batch;
        if (! $batch) {
            return null;
        }

        $counts = Version::query()
            ->whereHas('variant.fragment', fn ($query) => $query->where('batch_id', $batch->id))
            ->where('number', 1)
            ->selectRaw('render_status, count(*) as clips')
            ->groupBy('render_status')
            ->pluck('clips', 'render_status');

        return [
            'number' => $batch->number,
            'rendered' => (int) $counts->get('gata', 0),
            'total' => (int) $counts->sum(),
            'pending' => (int) ($counts->get('in_coada', 0) + $counts->get('randare', 0)),
        ];
    }
}
