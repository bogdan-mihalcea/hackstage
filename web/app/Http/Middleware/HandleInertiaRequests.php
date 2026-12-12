<?php

namespace App\Http\Middleware;

use App\Access\Viewer;
use App\Models\Song;
use Illuminate\Http\Request;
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
            $props['songs'] = fn () => Song::visibleTo(app(Viewer::class))
                ->orderByDesc('created_at')
                ->orderByDesc('id')
                ->get(['id', 'title', 'artist', 'status', 'duration', 'is_demo', 'batch_id', 'created_at', 'error'])
                ->map(fn (Song $song) => [
                    ...$song->only(['id', 'title', 'artist', 'status', 'duration', 'is_demo', 'created_at', 'error']),
                    'has_batch' => $song->batch_id !== null,
                ]);
        }

        return $props;
    }
}
