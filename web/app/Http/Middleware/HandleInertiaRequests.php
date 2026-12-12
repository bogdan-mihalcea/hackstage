<?php

namespace App\Http\Middleware;

use App\Access\Viewer;
use App\Models\Song;
use App\Models\Version;
use App\Studio\StudioOverview;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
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
            $props['song_deleted'] = fn () => $request->session()->get('song_deleted');
            $props['transcription_available'] = (bool) config('seed.whisper.enabled');
            $props['link_import'] = config('seed.link_import.enabled') && app(Viewer::class)->isTeam();
            $props['songs'] = fn () => $this->studioSongs(app(Viewer::class));
            $props['overview'] = fn () => app(StudioOverview::class)->for(app(Viewer::class));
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
        $pollingStates = Version::PENDING_RENDER_STATUSES;
        $counts = DB::table('versions')
            ->join('variants', 'variants.id', '=', 'versions.variant_id')
            ->join('fragments', 'fragments.id', '=', 'variants.fragment_id')
            ->whereIn('fragments.batch_id', $songs->pluck('batch_id')->filter()->unique())
            ->where('versions.number', 1)
            ->groupBy('fragments.batch_id')
            ->selectRaw(
                'fragments.batch_id, count(*) as total,
                sum(case when versions.render_status = ? then 1 else 0 end) as rendered,
                sum(case when versions.render_status in (?, ?) then 1 else 0 end) as pending',
                ['gata', ...$pollingStates],
            )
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
