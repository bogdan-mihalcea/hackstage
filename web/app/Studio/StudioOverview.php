<?php

namespace App\Studio;

use App\Access\Viewer;
use App\Models\Song;
use App\Tracking\PostGrowth;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

final class StudioOverview
{
    public function for(Viewer $viewer): array
    {
        $songs = Song::visibleTo($viewer)->select('songs.id', 'songs.title');
        $batches = DB::table('batches')->joinSub($songs, 'visible_songs', 'visible_songs.id', '=', 'batches.song_id');
        $fragments = DB::table('fragments')->whereIn('song_id', (clone $songs)->select('songs.id'));
        $versions = DB::table('versions')
            ->join('variants', 'variants.id', '=', 'versions.variant_id')
            ->joinSub($songs, 'visible_songs', 'visible_songs.id', '=', 'variants.song_id');

        // The token also links older kits without a version ID. Resolve each kit once.
        $kits = DB::table('kits')
            ->leftJoin('versions as kit_version', 'kit_version.id', '=', 'kits.version_id')
            ->leftJoin('versions as token_version', 'token_version.kit_token', '=', 'kits.token')
            ->join('variants', 'variants.id', '=', DB::raw('coalesce(kit_version.variant_id, token_version.variant_id)'))
            ->joinSub($songs, 'visible_songs', 'visible_songs.id', '=', 'variants.song_id')
            ->select('kits.id', 'kits.share_count', 'visible_songs.title');
        $opens = DB::table('kit_opens')->joinSub($kits, 'visible_kits', 'visible_kits.id', '=', 'kit_opens.kit_id');
        $clips = DB::table('fan_clips')->joinSub($kits, 'visible_kits', 'visible_kits.id', '=', 'fan_clips.kit_id');
        $entries = DB::table('campaign_entries')
            ->join('campaigns', 'campaigns.id', '=', 'campaign_entries.campaign_id')
            ->joinSub($kits, 'visible_kits', 'visible_kits.id', '=', 'campaigns.kit_id');

        $lots = (clone $batches)->selectRaw("count(*) as total,
            count(case when ai_mode = 'codex' then 1 end) as codex,
            count(case when ai_mode = 'simulat' then 1 end) as simulat,
            round(avg((julianday(first_clip_ready_at) - julianday(started_at)) * 86400), 3) as first_clip_seconds,
            round(avg((julianday(ready_at) - julianday(started_at)) * 86400), 3) as lot_seconds")->first();
        $fragmentCounts = $fragments->groupBy('author')->selectRaw('author, count(*) as total')->pluck('total', 'author');
        $engine = (clone $versions)->groupBy('variants.format')->selectRaw("variants.format,
            count(case when render_status = 'gata' then 1 end) as rendered,
            count(case when versions.number > 1 then 1 end) as corrections,
            count(kit_token) as approved,
            sum(case when render_status = 'gata' then render_ms end) as render_ms_sum,
            count(case when render_status = 'gata' then render_ms end) as measured,
            max(case when render_status = 'gata' then render_ms end) as max_ms")->get()->keyBy('format');
        $measuredRenders = $engine->sum('measured');
        $kitOpens = (clone $opens)->selectRaw("count(*) as total,
            count(case when source = 'aplicatie' then 1 end) as aplicatie,
            count(case when source = 'browser' then 1 end) as browser")->first();
        $fanClips = (clone $clips)->selectRaw("count(*) as total,
            count(case when status = 'gata' then 1 end) as ready,
            count(case when saved_count > 0 then 1 end) as saved,
            count(case when source = 'camera' then 1 end) as camera,
            count(case when source = 'fisier' then 1 end) as fisier,
            avg(case when status = 'gata' then render_ms end) as avg_ms,
            max(case when status = 'gata' then render_ms end) as max_ms")->first();
        $contest = (clone $entries)->selectRaw('count(*) as total, count(metrics_at) as measured,
            max(metrics_at) as metrics_at,
            sum(case when metrics_at is not null then views end) as views,
            sum(case when metrics_at is not null then likes end) as likes,
            sum(case when metrics_at is not null then comments end) as comments,
            sum(case when metrics_at is not null then shares end) as shares')->first();

        $totals = [
            'songs' => $songs->count(),
            'lots' => $lots->total,
            'engine_clips' => $engine->sum('rendered'),
            'corrections' => $engine->sum('corrections'),
            'approved_versions' => $engine->sum('approved'),
            'kit_opens' => $kitOpens->total,
            'fan_clips' => $fanClips->total,
            'fan_clips_ready' => $fanClips->ready,
            'fan_clips_saved' => $fanClips->saved,
            'shares' => DB::query()->fromSub($kits, 'visible_kits')->sum('share_count'),
            'contest_entries' => $contest->total,
        ];

        return [
            'totals' => $totals,
            'funnel' => [
                ['label' => 'Deschideri de kit', 'count' => $totals['kit_opens']],
                ['label' => 'Clipuri primite', 'count' => $totals['fan_clips']],
                ['label' => 'Clipuri gata', 'count' => $totals['fan_clips_ready']],
                ['label' => 'Salvate pe telefon', 'count' => $totals['fan_clips_saved']],
                ['label' => 'Înscrieri în concurs', 'count' => $totals['contest_entries']],
            ],
            'activity' => $this->activity($opens, $clips),
            'sources' => [
                'opens' => ['aplicatie' => $kitOpens->aplicatie, 'browser' => $kitOpens->browser],
                'clips' => ['camera' => $fanClips->camera, 'fisier' => $fanClips->fisier],
            ],
            'ai' => [
                'lots_by_mode' => ['codex' => $lots->codex, 'simulat' => $lots->simulat],
                'fragments_by_author' => [
                    'ai' => $fragmentCounts->get('ai', 0),
                    'artist' => $fragmentCounts->get('artist', 0),
                    'simulat' => $fragmentCounts->get('simulat', 0),
                ],
                'first_clip_seconds' => $lots->first_clip_seconds,
                'lot_seconds' => $lots->lot_seconds,
                'engine_render' => [
                    'avg_ms' => $measuredRenders ? $engine->sum('render_ms_sum') / $measuredRenders : null,
                    'max_ms' => $engine->max('max_ms'),
                ],
                'fan_render' => ['avg_ms' => $fanClips->avg_ms, 'max_ms' => $fanClips->max_ms],
                'clips_by_format' => [
                    'pov' => $engine->get('pov')->rendered ?? 0,
                    'mesaj' => $engine->get('mesaj')->rendered ?? 0,
                    'tranzitie' => $engine->get('tranzitie')->rendered ?? 0,
                ],
            ],
            'tiktok' => $contest->metrics_at === null ? null : [
                'entries' => $contest->measured,
                'views' => $contest->views,
                'likes' => $contest->likes,
                'comments' => $contest->comments,
                'shares' => $contest->shares,
                'metrics_at' => $this->isoTime($contest->metrics_at),
            ],
            'posts' => $contest->total ? app(PostGrowth::class)->forEntries(
                (clone $entries)->where('campaign_entries.platform', 'tiktok')->pluck('campaign_entries.id'),
            ) : [],
            'recent' => $this->recent($batches, $versions, $opens, $clips, $entries),
        ];
    }

    private function activity(Builder $opens, Builder $clips): array
    {
        $hour = CarbonImmutable::now('UTC')->startOfHour();
        $start = $hour->subHours(11);
        $end = $hour->addHour();
        $events = $this->hourly($opens, 'kit_opens', $start, $end)->unionAll($this->hourly($clips, 'fan_clips', $start, $end));
        $counts = DB::query()->fromSub($events, 'activity')->get()->groupBy('hour');

        return array_map(function (int $offset) use ($start, $counts): array {
            $at = $start->addHours($offset);
            $rows = $counts->get($at->format('Y-m-d H:00:00'))?->keyBy('source');

            return [
                'at' => $at->toIso8601String(),
                'opens' => $rows?->get('kit_opens')->total ?? 0,
                'clips' => $rows?->get('fan_clips')->total ?? 0,
            ];
        }, range(0, 11));
    }

    private function hourly(Builder $query, string $table, CarbonImmutable $start, CarbonImmutable $end): Builder
    {
        return (clone $query)
            ->where("$table.created_at", '>=', $start)
            ->where("$table.created_at", '<', $end)
            ->selectRaw("? as source, strftime('%Y-%m-%d %H:00:00', $table.created_at) as hour, count(*) as total", [$table])
            ->groupBy('hour');
    }

    private function recent(Builder $batches, Builder $versions, Builder $opens, Builder $clips, Builder $entries): array
    {
        // Ready fan clips have a last update time but no separate render completion timestamp.
        $events = $this->event($batches, 'lot_ready', 'batches', 'ready_at', 'visible_songs')
            ->unionAll($this->event($versions, 'version_approved', 'versions', 'approved_at', 'visible_songs'))
            ->unionAll($this->event((clone $versions)->where('versions.number', '>', 1)->where('render_status', 'gata'), 'correction_rendered', 'versions', 'created_at', 'visible_songs'))
            ->unionAll($this->event($opens, 'kit_opened', 'kit_opens', 'created_at', 'visible_kits'))
            ->unionAll($this->event((clone $clips)->where('fan_clips.status', 'gata'), 'fan_clip_ready', 'fan_clips', 'updated_at', 'visible_kits'))
            ->unionAll($this->event($entries, 'contest_entry', 'campaign_entries', 'created_at', 'visible_kits'));

        return DB::query()->fromSub($events, 'events')
            ->orderByDesc('at')->orderBy('type')->orderByDesc('event_id')->limit(8)
            ->get(['type', 'at', 'song_title'])
            ->map(fn (object $event) => [
                'type' => $event->type,
                'at' => $this->isoTime($event->at),
                'song_title' => $event->song_title,
            ])->all();
    }

    private function event(Builder $query, string $type, string $table, string $timestamp, string $song): Builder
    {
        return (clone $query)->whereNotNull("$table.$timestamp")
            ->selectRaw("? as type, $table.$timestamp as at, $song.title as song_title, $table.id as event_id", [$type]);
    }

    private function isoTime(string $timestamp): string
    {
        return CarbonImmutable::parse($timestamp, 'UTC')->toIso8601String();
    }
}
