<?php

namespace App\Kits;

use App\Access\Viewer;
use App\Campaigns\CampaignEntry;
use App\Campaigns\TikTokMetrics;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\URL;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\Response;

class KitLiveController
{
    public function show(Request $request, string $token, TikTokMetrics $metrics, Viewer $viewer): Response
    {
        $kit = Kit::query()->visibleTo($viewer)->where('token', $token)->firstOrFail();
        $campaign = $kit->campaigns()->oldest('id')->first();

        // Keep the projector's view counts fresh: at most two entries per poll,
        // each read from TikTok at most once a minute.
        $campaign?->entries()
            ->whereNotNull('tiktok_account_id')
            ->whereNotNull('video_id')
            ->where('status', '!=', 'respinsa')
            ->where(fn ($query) => $query->whereNull('metrics_checked_at')->orWhere('metrics_checked_at', '<=', now()->subSeconds(60)))
            ->orderByRaw('metrics_checked_at IS NULL DESC')
            ->orderBy('metrics_checked_at')
            ->limit(2)
            ->get()
            ->each(fn (CampaignEntry $entry) => $metrics->refresh($entry));
        $now = now();
        $expiresAt = $now->copy()->addMinutes(30);

        $wall = $kit->fanClips()
            ->where('status', 'gata')
            ->whereNotNull('display_consent_at')
            ->latest('created_at')
            ->latest('id')
            ->limit(12)
            ->get(['id', 'output_path'])
            ->map(fn (FanClip $clip): array => [
                'id' => $clip->id,
                'video_url' => URL::temporarySignedRoute('wall.clips.video', $expiresAt, ['fanClip' => $clip->id]),
                'poster_url' => URL::temporarySignedRoute('wall.clips.poster', $expiresAt, ['fanClip' => $clip->id]),
                'ready_at' => $this->readyAt($clip),
            ]);

        $top = $campaign?->entries()
            ->where('status', '!=', 'respinsa')
            ->orderByRaw('views IS NULL ASC')
            ->orderByDesc('views')
            ->orderBy('id')
            ->limit(5)
            ->get(['code', 'post_author', 'views', 'likes', 'metrics_at', 'status'])
            ->map(fn (CampaignEntry $entry): array => [
                ...$entry->only(['code', 'post_author', 'views', 'likes']),
                'measured_at' => $entry->metrics_at?->toIso8601String(),
                'status' => $entry->status,
            ]);

        $props = [
            'kit' => $kit->only(['title', 'artist', 'ai_label']),
            'campaign' => $campaign?->only(['partner_name', 'title', 'reward', 'hashtag']),
            'path' => KitActivity::counts($kit),
            'wall' => $wall,
            'top' => $top ?? [],
            'updated_at' => $now->toIso8601String(),
        ];

        $response = $request->query('json') === '1'
            ? response()->json($props)
            : Inertia::render('kit/Live', $props)->toResponse($request);

        $response->headers->set('Cache-Control', 'private, no-store');

        return $response;
    }

    public function video(FanClip $fanClip): BinaryFileResponse
    {
        return $this->wallMedia($fanClip, $fanClip->output_path, 'video/mp4');
    }

    public function poster(FanClip $fanClip): BinaryFileResponse
    {
        return $this->wallMedia($fanClip, $fanClip->poster_path, 'image/jpeg');
    }

    private function readyAt(FanClip $clip): ?string
    {
        // Consent and save events also update the row timestamp.
        $modifiedAt = $clip->output_path === null ? false : @filemtime(storage_path('app/'.$clip->output_path));

        return $modifiedAt === false ? null : Carbon::createFromTimestamp($modifiedAt)->toIso8601String();
    }

    private function wallMedia(FanClip $clip, ?string $relativePath, string $contentType): BinaryFileResponse
    {
        abort_unless($clip->status === 'gata' && $clip->display_consent_at !== null, 404);
        abort_if($relativePath === null || $relativePath === $clip->upload_path, 404);

        $path = storage_path('app/'.$relativePath);
        abort_unless(is_file($path), 404);

        return response()->file($path, [
            'Content-Type' => $contentType,
            'Cache-Control' => 'no-store',
        ])->setPrivate();
    }
}
