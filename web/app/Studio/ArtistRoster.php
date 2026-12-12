<?php

namespace App\Studio;

use App\Access\Viewer;
use App\Models\Artist;
use App\Models\Song;
use App\Tracking\PostGrowth;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

final class ArtistRoster
{
    public function __construct(private PostGrowth $postGrowth) {}

    public function for(Viewer $viewer): array
    {
        $artists = Artist::visibleTo($viewer)->orderBy('name_key')->get();

        return $this->build($viewer, $artists)['artists'];
    }

    public function forArtist(Viewer $viewer, Artist $artist): array
    {
        return $this->build($viewer, collect([$artist]), $artist);
    }

    private function build(Viewer $viewer, Collection $artists, ?Artist $artist = null): array
    {
        $songs = Song::visibleTo($viewer)
            ->join('artists', 'artists.name_key', '=', Artist::songNameKey())
            ->when($artist, fn ($query) => $query->where('artists.id', $artist->id));
        $songIds = (clone $songs)->select('songs.id', 'artists.id as artist_id');

        $progress = BatchProgress::query()->whereIn('fragments.batch_id', (clone $songs)->select('songs.batch_id'));
        $songRows = (clone $songs)->leftJoinSub($progress, 'progress', 'progress.batch_id', '=', 'songs.batch_id')
            ->select('songs.id', 'songs.status', 'songs.batch_id', 'songs.updated_at', 'artists.id as artist_id',
                'progress.rendered', 'progress.total', 'progress.pending')
            ->when($artist, fn ($query) => $query->addSelect('songs.title', 'songs.duration', 'songs.created_at')
                ->with(['batch:id,number', 'firstFootage:id,song_id,thumb_path,poster_path'])
                ->orderByDesc('songs.created_at')->orderByDesc('songs.id'))
            ->get()->groupBy('artist_id');

        $linkedVersions = DB::table('kits')->whereNotNull('version_id')->distinct()->select('version_id');
        $versions = DB::table('versions')
            ->join('variants', 'variants.id', '=', 'versions.variant_id')
            ->joinSub($songIds, 'visible_songs', 'visible_songs.id', '=', 'variants.song_id')
            ->leftJoinSub($linkedVersions, 'linked_kits', 'linked_kits.version_id', '=', 'versions.id')
            ->selectRaw("variants.song_id, count(case when render_status = 'gata' then 1 end) as rendered,
                count(case when kit_token is not null or linked_kits.version_id is not null then 1 end) as approved,
                max(versions.updated_at) as activity_at")
            ->groupBy('variants.song_id')->get()->keyBy('song_id');

        // Older kits are linked by the version's token instead of version_id.
        $kits = DB::table('kits')
            ->leftJoin('versions as kit_version', 'kit_version.id', '=', 'kits.version_id')
            ->leftJoin('versions as token_version', 'token_version.kit_token', '=', 'kits.token')
            ->join('variants', 'variants.id', '=', DB::raw('coalesce(kit_version.variant_id, token_version.variant_id)'))
            ->joinSub($songIds, 'visible_songs', 'visible_songs.id', '=', 'variants.song_id')
            ->select('kits.id', 'visible_songs.artist_id');
        $opens = $this->kitActivity($kits, 'kit_opens', 'created_at');
        $clips = $this->kitActivity($kits, 'fan_clips', 'updated_at');
        $campaigns = DB::table('campaigns')
            ->joinSub($kits, 'visible_kits', 'visible_kits.id', '=', 'campaigns.kit_id')
            ->leftJoin('campaign_entries as entries', 'entries.campaign_id', '=', 'campaigns.id')
            ->select('campaigns.id', 'campaigns.title', 'campaigns.partner_name', 'campaigns.reward',
                'campaigns.status', 'campaigns.ends_at', 'campaigns.updated_at', 'visible_kits.artist_id')
            ->selectRaw("campaigns.status = 'activa' and (campaigns.ends_at is null or campaigns.ends_at >= ?) as is_active,
                count(entries.id) as entries, max(entries.updated_at) as entry_activity_at,
                max(case when entries.platform = 'tiktok' then entries.metrics_at end) as metrics_at,
                sum(case when entries.platform = 'tiktok' and entries.metrics_at is not null then entries.views end) as measured_views", [now()])
            ->groupBy('campaigns.id')->orderByDesc('campaigns.created_at')->orderByDesc('campaigns.id')
            ->get()->groupBy('artist_id');

        $summaries = $artists->map(function (Artist $item) use ($songRows, $versions, $opens, $clips, $campaigns): array {
            $songs = $songRows->get($item->id, collect());
            $renders = $versions->only($songs->pluck('id')->all());
            $kitOpens = $opens->get($item->id);
            $fanClips = $clips->get($item->id);
            $artistCampaigns = $campaigns->get($item->id, collect());
            $metricsAt = $artistCampaigns->max('metrics_at');
            $views = $artistCampaigns->whereNotNull('measured_views');

            return [
                ...$item->only(['id', 'name', 'genre', 'note']),
                'songs_count' => $songs->count(),
                'songs_with_ready_lot' => $songs->filter(fn (Song $song) => $song->status === 'gata'
                    && $song->total > 0 && $song->rendered === $song->total)->count(),
                'engine_clips' => $renders->sum('rendered'),
                'approved_versions' => $renders->sum('approved'),
                'kit_opens' => $kitOpens->total ?? 0,
                'fan_clips' => $fanClips->total ?? 0,
                'contest_entries' => $artistCampaigns->sum('entries'),
                'campaigns_count' => $artistCampaigns->count(),
                'active_campaigns' => $artistCampaigns->where('is_active', 1)->count(),
                'measured_views' => $views->isEmpty() ? null : $views->sum('measured_views'),
                'metrics_at' => $this->isoTime($metricsAt),
                'latest_activity_at' => $this->isoTime(max(
                    $item->getRawOriginal('updated_at'),
                    $songs->max(fn (Song $song) => $song->getRawOriginal('updated_at')),
                    $renders->max('activity_at'),
                    $kitOpens->activity_at ?? null,
                    $fanClips->activity_at ?? null,
                    $artistCampaigns->max('updated_at'),
                    $artistCampaigns->max('entry_activity_at'),
                    $metricsAt,
                )),
            ];
        });

        if ($artist === null) {
            return ['artists' => $summaries->all()];
        }

        $artistCampaigns = $campaigns->get($artist->id, collect());
        $entryIds = DB::table('campaign_entries')->whereIn('campaign_id', $artistCampaigns->pluck('id'))
            ->where('platform', 'tiktok')->whereNotNull('metrics_at')->pluck('id');

        return [
            'artist' => $summaries->first(),
            'songs' => $songRows->get($artist->id, collect())->map(function (Song $song) use ($versions): array {
                $footage = $song->firstFootage;

                return [
                    ...$song->only(['id', 'title', 'status', 'duration', 'created_at']),
                    'batch' => $song->batch ? [
                        'number' => $song->batch->number,
                        'rendered' => (int) $song->rendered,
                        'total' => (int) $song->total,
                        'pending' => (int) $song->pending,
                    ] : null,
                    'has_kit' => ($versions->get($song->id)->approved ?? 0) > 0,
                    'cover_url' => ($footage?->thumb_path ?? $footage?->poster_path) !== null
                        ? route('media.songs.footage', [$song, $footage], absolute: false)
                        : null,
                ];
            })->all(),
            'campaigns' => $artistCampaigns->map(fn (object $campaign) => [
                'id' => $campaign->id,
                'title' => $campaign->title,
                'partner_name' => $campaign->partner_name,
                'reward' => $campaign->reward,
                'status' => $campaign->status,
                'is_active' => (bool) $campaign->is_active,
                'ends_at' => $this->isoTime($campaign->ends_at),
                'entries_count' => $campaign->entries,
                'measured_views' => $campaign->measured_views,
                'metrics_at' => $this->isoTime($campaign->metrics_at),
            ])->all(),
            'posts' => $this->postGrowth->forEntries($entryIds),
        ];
    }

    private function kitActivity(Builder $kits, string $table, string $timestamp): Collection
    {
        return DB::table($table)->joinSub($kits, 'visible_kits', 'visible_kits.id', '=', "$table.kit_id")
            ->selectRaw("visible_kits.artist_id, count(*) as total, max($table.$timestamp) as activity_at")
            ->groupBy('visible_kits.artist_id')->get()->keyBy('artist_id');
    }

    private function isoTime(?string $timestamp): ?string
    {
        return $timestamp === null ? null : CarbonImmutable::parse($timestamp, 'UTC')->toIso8601String();
    }
}
