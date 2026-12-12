<?php

namespace App\Http\Middleware;

use App\Access\Viewer;
use App\Campaigns\Campaign;
use App\Models\Song;
use App\Studio\BatchProgress;
use App\Tracking\PostGrowth;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $props = [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $request->user(),
            ],
        ];

        if ($request->routeIs('studio', 'songs.show')) {
            $props['can_delete_songs'] = app(Viewer::class)->isTeam();
        }

        if ($request->routeIs('studio')) {
            $artist = $request->query('artist');
            $props['prefill_artist'] = is_string($artist) ? $artist : '';
            $props['song_deleted'] = fn () => $request->session()->get('song_deleted');
            $props['transcription_available'] = (bool) config('seed.whisper.enabled');
            $props['link_import'] = config('seed.link_import.enabled') && app(Viewer::class)->isTeam();
            $props['songs'] = fn () => $this->studioSongs(app(Viewer::class));
        }

        if ($request->routeIs('campaigns.show')) {
            $props['entry_growth'] = function () use ($request) {
                $campaign = Campaign::query()->with('kit')->find($request->route('id'));
                if (! $campaign || ! $campaign->kit->isVisibleTo(app(Viewer::class))) {
                    return [];
                }

                return collect(app(PostGrowth::class)->forEntries(
                    $campaign->entries()->pluck('id'),
                    maxPosts: 12,
                    maxPoints: 120,
                ))->keyBy('code');
            };
        }

        return $props;
    }

    private function studioSongs(Viewer $viewer): Collection
    {
        $songs = Song::visibleTo($viewer)
            ->with(['batch:id,number', 'firstFootage:id,song_id,thumb_path,poster_path'])
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get(['id', 'title', 'artist', 'status', 'duration', 'is_stage', 'is_demo', 'lyrics_source', 'import_source', 'batch_id', 'created_at', 'error']);
        $counts = BatchProgress::query()
            ->whereIn('fragments.batch_id', $songs->pluck('batch_id')->filter()->unique())
            ->get()->keyBy('batch_id');

        return $songs->map(function (Song $song) use ($counts): array {
            $footage = $song->firstFootage;
            $clips = $counts->get($song->batch_id);

            return [
                ...$song->only(['id', 'title', 'artist', 'status', 'duration', 'is_stage', 'is_demo', 'lyrics_source', 'created_at', 'error']),
                'has_batch' => $song->batch_id !== null,
                'from_link' => $song->import_source !== null,
                'batch' => $song->batch ? [
                    'number' => $song->batch->number,
                    'rendered' => (int) ($clips->rendered ?? 0),
                    'total' => (int) ($clips->total ?? 0),
                    'pending' => (int) ($clips->pending ?? 0),
                ] : null,
                'cover_url' => ($footage?->thumb_path ?? $footage?->poster_path) !== null
                    ? route('media.songs.footage', [$song, $footage], absolute: false)
                    : null,
            ];
        });
    }
}
