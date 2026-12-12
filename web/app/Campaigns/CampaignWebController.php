<?php

namespace App\Campaigns;

use App\Access\Viewer;
use App\Kits\Kit;
use App\Kits\KitActivity;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class CampaignWebController
{
    public function index(Viewer $viewer): Response
    {
        $campaigns = Campaign::query()
            ->whereHas('kit', fn ($kit) => $kit->visibleTo($viewer))
            ->with('kit:id,title,artist')
            ->latest('id')
            ->get()
            ->map(fn (Campaign $campaign): array => [
                'id' => $campaign->id,
                'partner_name' => $campaign->partner_name,
                'title' => $campaign->title,
                'reward' => $campaign->reward,
                'status' => $campaign->status,
                'ends_at' => $campaign->ends_at?->toIso8601String(),
                'kit' => [
                    'title' => $campaign->kit->title,
                    'artist' => $campaign->kit->artist,
                ],
            ]);

        $kits = Kit::query()
            ->visibleTo($viewer)
            ->whereDoesntHave('campaigns')
            ->orderBy('title')
            ->get(['id', 'token', 'title', 'artist'])
            ->map(fn (Kit $kit): array => [
                'token' => $kit->token,
                'title' => $kit->title,
                'artist' => $kit->artist,
            ]);

        return Inertia::render('campaigns/Index', [
            'campaigns' => $campaigns,
            'kits' => $kits,
        ]);
    }

    public function store(Request $request, string $token, Viewer $viewer): RedirectResponse
    {
        $validated = $request->validate([
            'partner_name' => ['required', 'string', 'max:120'],
            'title' => ['required', 'string', 'max:255'],
            'reward' => ['required', 'string', 'max:255'],
            'rules' => ['nullable', 'string', 'max:2000'],
            'hashtag' => ['nullable', 'string', 'max:100'],
            'ends_at' => ['nullable', 'date'],
            'winners_count' => ['required', 'integer', 'min:1', 'max:100'],
        ], [
            'partner_name.required' => 'Adaugă numele partenerului.',
            'title.required' => 'Adaugă titlul campaniei.',
            'reward.required' => 'Adaugă premiul campaniei.',
            'winners_count.min' => 'Alege cel puțin un câștigător.',
        ]);

        $kit = Kit::query()->visibleTo($viewer)->where('token', $token)->firstOrFail();
        $existing = Campaign::query()->where('kit_id', $kit->id)->first();
        if ($existing !== null) {
            return redirect()->route('campaigns.show', $existing);
        }

        $campaign = Campaign::query()->create([
            ...$validated,
            'kit_id' => $kit->id,
            'status' => 'activa',
        ]);

        return redirect()->route('campaigns.show', $campaign);
    }

    public function show(Request $request, int $id, TikTokMetrics $metrics, Viewer $viewer): Response
    {
        $campaign = Campaign::query()->with('kit')->findOrFail($id);
        abort_unless($campaign->kit->isVisibleTo($viewer), 404);
        $kit = $campaign->kit;
        $entriesQuery = $campaign->entries();
        $staleBefore = now()->subSeconds(60);
        (clone $entriesQuery)
            ->whereNotNull('tiktok_account_id')
            ->whereNotNull('video_id')
            ->where('status', '!=', 'respinsa')
            ->where(fn ($query) => $query->whereNull('metrics_checked_at')->orWhere('metrics_checked_at', '<=', $staleBefore))
            ->orderByRaw('metrics_checked_at IS NULL DESC')
            ->orderBy('metrics_checked_at')
            ->limit(5)
            ->get()
            ->each(fn (CampaignEntry $entry) => $metrics->refresh($entry));

        $entries = (clone $entriesQuery)
            ->with('tiktokAccount:id,display_name')
            ->orderByRaw('views IS NULL ASC')
            ->orderByDesc('views')
            ->orderBy('id')
            ->get();

        $activity = KitActivity::counts($kit);
        $entryCount = (clone $entriesQuery)->count();
        $measuredCount = (clone $entriesQuery)->whereNotNull('metrics_at')->count();
        $totalViews = $measuredCount > 0
            ? (int) (clone $entriesQuery)->whereNotNull('metrics_at')->sum('views')
            : null;

        $status = $campaign->status === 'inchisa'
            ? 'Închisă'
            : ($campaign->ends_at !== null && $campaign->ends_at->isPast() ? 'Încheiată' : 'Activă');

        return Inertia::render('campaigns/Show', [
            'campaign' => [
                'id' => $campaign->id,
                'partner_name' => $campaign->partner_name,
                'title' => $campaign->title,
                'reward' => $campaign->reward,
                'rules' => $campaign->rules,
                'hashtag' => $campaign->hashtag,
                'ends_at' => $campaign->ends_at?->toIso8601String(),
                'status' => $status,
                'is_open' => $campaign->status === 'activa' && ($campaign->ends_at === null || $campaign->ends_at->greaterThanOrEqualTo(now())),
                'winners_count' => $campaign->winners_count,
                'kit_title' => $kit->title,
                'artist' => $kit->artist,
            ],
            'entries' => $entries->map(fn (CampaignEntry $entry): array => [
                'id' => $entry->id,
                'code' => $entry->code,
                'status' => $entry->status,
                'post_url' => $entry->post_url,
                'post_author' => $entry->post_author,
                'post_title' => $entry->post_title,
                'post_thumbnail_url' => $entry->post_thumbnail_url,
                'tiktok_account_name' => $entry->tiktokAccount?->display_name,
                'views' => $entry->views,
                'likes' => $entry->likes,
                'comments' => $entry->comments,
                'shares' => $entry->shares,
                'metrics_at' => $entry->metrics_at?->toIso8601String(),
                'note' => $entry->note,
            ]),
            'total_views' => $totalViews,
            'funnel' => [
                'opens' => $activity['opens'],
                'scans' => $activity['qr_opens'],
                'clips' => $activity['uploads'],
                'ready' => $activity['ready'],
                'saved' => $activity['saved'],
                'entries' => $entryCount,
                'measured' => $measuredCount,
            ],
            'notice' => $request->session()->get('campaign_notice'),
        ]);
    }

    public function chooseWinners(Campaign $campaign, Viewer $viewer): RedirectResponse
    {
        abort_unless($campaign->kit->isVisibleTo($viewer), 404);

        $eligible = $campaign->entries()
            ->where('status', '!=', 'respinsa')
            ->whereNotNull('metrics_at')
            ->whereNotNull('views')
            ->orderByDesc('views')
            ->orderBy('id')
            ->get();
        $winnerIds = $eligible->take($campaign->winners_count)->modelKeys();

        DB::transaction(function () use ($campaign, $winnerIds): void {
            $campaign->entries()
                ->where('status', 'castigatoare')
                ->update(['status' => 'verificata']);

            if ($winnerIds !== []) {
                $campaign->entries()
                    ->whereIn('id', $winnerIds)
                    ->where('status', '!=', 'respinsa')
                    ->update(['status' => 'castigatoare']);
            }
        });

        $chosenCount = count($winnerIds);
        $notice = $chosenCount < $campaign->winners_count
            ? "Câștigători aleși: {$chosenCount} din {$campaign->winners_count}. Înscrieri eligibile cu cifre măsurate: {$chosenCount}."
            : "Au fost aleși {$chosenCount} câștigători după vizualizările măsurate.";

        return redirect()->route('campaigns.show', $campaign)->with('campaign_notice', $notice);
    }

    public function close(Campaign $campaign, Viewer $viewer): RedirectResponse
    {
        abort_unless($campaign->kit->isVisibleTo($viewer), 404);

        $campaign->update(['status' => 'inchisa']);

        return redirect()->route('campaigns.show', $campaign)->with('campaign_notice', 'Campania a fost închisă.');
    }

    public function reject(CampaignEntry $entry, Viewer $viewer): RedirectResponse
    {
        abort_unless($entry->campaign->kit->isVisibleTo($viewer), 404);

        $entry->update(['status' => 'respinsa']);

        return redirect()->route('campaigns.show', $entry->campaign)->with('campaign_notice', 'Înscrierea a fost respinsă.');
    }
}
