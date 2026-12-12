<?php

namespace App\Campaigns;

use App\Access\Viewer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The campaigns a partner's app would list: each one leads to its kit by token,
 * so the fan gets in with a button instead of a QR code.
 */
class CampaignListController
{
    public function __invoke(Request $request, Viewer $viewer): JsonResponse
    {
        $campaigns = Campaign::query()
            ->whereHas('kit', fn ($kit) => $kit->visibleTo($viewer))
            ->with('kit:id,token,title,artist,clip_poster_path')
            ->latest('id')
            ->get()
            ->map(function (Campaign $campaign) use ($request): array {
                $kit = $campaign->kit;
                $hasPoster = $kit->clip_poster_path !== null && is_file(storage_path('app/'.$kit->clip_poster_path));

                return [
                    'id' => (int) $campaign->id,
                    'partner_name' => $campaign->partner_name,
                    'title' => $campaign->title,
                    'reward' => $campaign->reward,
                    'hashtag' => $campaign->hashtag,
                    'ends_at' => $campaign->ends_at?->toIso8601String(),
                    'entry_open' => $campaign->status === 'activa'
                        && ($campaign->ends_at === null || $campaign->ends_at->greaterThanOrEqualTo(now())),
                    'kit' => [
                        'token' => $kit->token,
                        'title' => $kit->title,
                        'artist' => $kit->artist,
                        'poster_url' => $hasPoster
                            ? $request->getSchemeAndHttpHost().'/api/k/'.rawurlencode($kit->token).'/poster'
                            : null,
                    ],
                ];
            });

        return response()->json(['campaigns' => $campaigns]);
    }
}
