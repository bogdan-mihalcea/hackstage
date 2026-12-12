<?php

namespace App\Tracking;

use Carbon\CarbonImmutable;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Support\Facades\DB;

final class PostGrowth
{
    public function forEntries(iterable $entryIds, int $maxPosts = 6, int $maxPoints = 240): array
    {
        $ids = collect($entryIds)->all();
        if ($ids === [] || $maxPosts < 1) {
            return [];
        }
        $maxPoints = max(0, $maxPoints);

        $latestSnapshot = DB::table('post_snapshots')
            ->whereColumn('campaign_entry_id', 'campaign_entries.id')
            ->orderByDesc('measured_at')
            ->limit(1)
            ->select('id');
        $posts = DB::table('campaign_entries')
            ->join('post_snapshots as latest', fn (JoinClause $join) => $join->where('latest.id', '=', $latestSnapshot))
            ->whereIntegerInRaw('campaign_entries.id', $ids)
            ->orderByRaw('latest.views is null')
            ->orderByDesc('latest.views')
            ->orderBy('campaign_entries.id')
            ->limit($maxPosts)
            ->select('campaign_entries.id', 'code', 'post_url', 'post_title', 'status', 'latest.views as latest_views');

        // Keep the all-time first measurement even when the displayed history is capped.
        $history = DB::query()->fromSub($posts, 'posts')
            ->join('post_snapshots as snapshot', 'snapshot.campaign_entry_id', '=', 'posts.id')
            ->select('posts.*', 'snapshot.measured_at', 'snapshot.views', 'snapshot.likes', 'snapshot.comments', 'snapshot.shares')
            ->selectRaw('count(*) over (partition by posts.id) as measurements')
            ->selectRaw('row_number() over (partition by posts.id order by snapshot.measured_at desc) as newest_rank');

        return DB::query()->fromSub($history, 'history')
            ->where(fn ($query) => $query->where('newest_rank', '<=', max(1, $maxPoints))->orWhereColumn('newest_rank', 'measurements'))
            ->orderByRaw('latest_views is null')
            ->orderByDesc('latest_views')
            ->orderBy('id')
            ->orderBy('measured_at')
            ->get()
            ->groupBy('id')
            ->map(function ($rows) use ($maxPoints): array {
                $first = $rows->first();

                return [
                    'code' => $first->code,
                    'post_url' => $first->post_url,
                    'post_title' => $first->post_title,
                    'status' => $first->status,
                    'measurements' => (int) $first->measurements,
                    'first' => $this->point($first),
                    'latest' => $this->point($rows->last()),
                    'points' => $rows->take(-$maxPoints)->map($this->point(...))->values()->all(),
                ];
            })->values()->all();
    }

    private function point(object $snapshot): array
    {
        return [
            'at' => CarbonImmutable::parse($snapshot->measured_at, 'UTC')->toIso8601String(),
            'views' => $snapshot->views,
            'likes' => $snapshot->likes,
            'comments' => $snapshot->comments,
            'shares' => $snapshot->shares,
        ];
    }
}
