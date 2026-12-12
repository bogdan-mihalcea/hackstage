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
        $data = $this->build($viewer, collect([$artist]), $artist, details: true);
        $entryIds = DB::table('campaign_entries')->whereIn('campaign_id', array_column($data['campaigns'], 'id'))
            ->where('platform', 'tiktok')->whereNotNull('metrics_at')->pluck('id');

        return [
            'artist' => $data['artists'][0],
            'songs' => $data['songs'],
            'campaigns' => $data['campaigns'],
            'posts' => $this->postGrowth->forEntries($entryIds),
        ];
    }

    public function forDashboard(Viewer $viewer): array
    {
        return $this->build($viewer, Artist::visibleTo($viewer)->orderBy('name_key')->get(), details: true);
    }

    private function build(Viewer $viewer, Collection $artists, ?Artist $artist = null, bool $details = false): array
    {
        $artistKey = Artist::songNameKey();
        $songs = Song::visibleTo($viewer)->when($artist, fn ($query) => $query->where($artistKey, $artist->name_key));
        $songIds = (clone $songs)->select('songs.id');

        $progress = BatchProgress::query()->whereIn('fragments.batch_id', (clone $songs)->select('songs.batch_id'));
        $songRows = (clone $songs)->leftJoin('artists', 'artists.name_key', '=', $artistKey)
            ->leftJoinSub($progress, 'progress', 'progress.batch_id', '=', 'songs.batch_id')
            ->select('songs.id', 'songs.status', 'songs.batch_id', 'songs.updated_at', 'artists.id as artist_id',
                'progress.rendered', 'progress.total', 'progress.pending')
            ->when($details, fn ($query) => $query->addSelect('songs.title', 'songs.artist', 'songs.duration', 'songs.created_at', 'artists.name as artist_name')
                ->with(['batch:id,number', 'firstFootage:id,song_id,thumb_path,poster_path'])
                ->orderByDesc('songs.created_at')->orderByDesc('songs.id'))
            ->get();

        $linkedVersions = DB::table('kits')->whereNotNull('version_id')->distinct()->select('version_id');
        $versions = DB::table('versions')
            ->join('variants', 'variants.id', '=', 'versions.variant_id')
            ->joinSub($songIds, 'visible_songs', 'visible_songs.id', '=', 'variants.song_id')
            ->leftJoinSub($linkedVersions, 'linked_kits', 'linked_kits.version_id', '=', 'versions.id')
            ->selectRaw("variants.song_id, count(case when render_status = 'gata' then 1 end) as rendered,
                count(case when kit_token is not null or linked_kits.version_id is not null then 1 end) as approved,
                count(versions.approved_at) as approved_at_count,
                max(versions.updated_at) as activity_at")
            ->groupBy('variants.song_id')->get()->keyBy('song_id');

        $kits = VisibleKits::forSongs($songs);
        $kitRows = $kits->get()->groupBy('song_id');
        $opens = $this->kitActivity($kits, 'kit_opens', 'created_at');
        $clips = $this->kitActivity($kits, 'fan_clips', 'updated_at');
        $campaigns = DB::table('campaigns')
            ->joinSub($kits, 'visible_kits', 'visible_kits.id', '=', 'campaigns.kit_id')
            ->leftJoin('campaign_entries as entries', 'entries.campaign_id', '=', 'campaigns.id')
            ->select('campaigns.id', 'campaigns.title', 'campaigns.partner_name', 'campaigns.reward',
                'campaigns.status', 'campaigns.ends_at', 'campaigns.updated_at', 'campaigns.kit_id', 'visible_kits.song_id')
            ->selectRaw("campaigns.status = 'activa' and (campaigns.ends_at is null or campaigns.ends_at >= ?) as is_active,
                count(entries.id) as entries, max(entries.updated_at) as entry_activity_at,
                max(case when entries.platform = 'tiktok' then entries.metrics_at end) as metrics_at,
                sum(case when entries.platform = 'tiktok' and entries.metrics_at is not null then entries.views end) as measured_views", [now()])
            ->groupBy('campaigns.id')->orderByDesc('campaigns.created_at')->orderByDesc('campaigns.id')
            ->get();

        $songsByArtist = $songRows->groupBy('artist_id');
        $campaignsBySong = $campaigns->groupBy('song_id');
        $summaries = $artists->map(function (Artist $item) use ($songsByArtist, $versions, $kitRows, $opens, $clips, $campaignsBySong): array {
            $songs = $songsByArtist->get($item->id, collect());
            $songIds = $songs->pluck('id');
            $renders = $songIds->map(fn (int $id) => $versions->get($id));
            $kitOpens = $songIds->map(fn (int $id) => $opens->get($id));
            $fanClips = $songIds->map(fn (int $id) => $clips->get($id));
            $artistCampaigns = $songIds->flatMap(fn (int $id) => $campaignsBySong->get($id, []));
            $metricsAt = $artistCampaigns->max('metrics_at');
            $views = $artistCampaigns->whereNotNull('measured_views');

            return [
                ...$item->only(['id', 'name', 'genre', 'note']),
                'songs_count' => $songs->count(),
                'songs_with_ready_lot' => $songs->filter(fn (Song $song) => $song->status === 'gata'
                    && $song->total > 0 && $song->rendered === $song->total)->count(),
                'engine_clips' => $renders->sum('rendered'),
                'approved_versions' => $renders->sum('approved'),
                'kits_count' => $songIds->sum(fn (int $id) => $kitRows->get($id)?->count() ?? 0),
                'kit_opens' => $kitOpens->sum('total'),
                'fan_clips' => $fanClips->sum('total'),
                'contest_entries' => $artistCampaigns->sum('entries'),
                'campaigns_count' => $artistCampaigns->count(),
                'active_campaigns' => $artistCampaigns->where('is_active', 1)->count(),
                'measured_views' => $views->isEmpty() ? null : $views->sum('measured_views'),
                'metrics_at' => $this->isoTime($metricsAt),
                'latest_activity_at' => $this->isoTime(max(
                    $item->getRawOriginal('updated_at'),
                    $songs->max(fn (Song $song) => $song->getRawOriginal('updated_at')),
                    $renders->max('activity_at'),
                    $kitOpens->max('activity_at'),
                    $fanClips->max('activity_at'),
                    $artistCampaigns->max('updated_at'),
                    $artistCampaigns->max('entry_activity_at'),
                    $metricsAt,
                )),
            ];
        });

        if (! $details) {
            return ['artists' => $summaries->all()];
        }

        $songById = $songRows->keyBy('id');
        $visibleCampaigns = $campaigns->filter(fn (object $campaign) => $songById->has($campaign->song_id));

        return [
            'artists' => $summaries->all(),
            'songs' => $songRows->map(function (Song $song) use ($artist, $versions, $kitRows, $opens, $clips): array {
                $footage = $song->firstFootage;
                $hasApprovedKit = ($versions->get($song->id)->approved ?? 0) > 0;

                return [
                    ...$song->only(['id', 'title', 'status', 'duration', 'created_at']),
                    'batch' => $song->batch ? [
                        'number' => $song->batch->number,
                        'rendered' => (int) $song->rendered,
                        'total' => (int) $song->total,
                        'pending' => (int) $song->pending,
                    ] : null,
                    'has_kit' => $artist ? $hasApprovedKit : $kitRows->has($song->id),
                    'has_approval' => $hasApprovedKit || ($versions->get($song->id)->approved_at_count ?? 0) > 0,
                    'artist_id' => $song->artist_id,
                    'artist' => $song->artist_name ?? $song->artist,
                    'kit_opens' => $opens->get($song->id)->total ?? 0,
                    'fan_clips' => $clips->get($song->id)->total ?? 0,
                    'cover_url' => ($footage?->thumb_path ?? $footage?->poster_path) !== null
                        ? route('media.songs.footage', [$song, $footage], absolute: false)
                        : null,
                ];
            })->all(),
            'campaigns' => $visibleCampaigns->map(fn (object $campaign) => [
                'id' => $campaign->id,
                'title' => $campaign->title,
                'partner_name' => $campaign->partner_name,
                'song_title' => $songById[$campaign->song_id]->title,
                'artist' => $songById[$campaign->song_id]->artist_name ?? $songById[$campaign->song_id]->artist,
                'reward' => $campaign->reward,
                'status' => $campaign->status,
                'is_active' => (bool) $campaign->is_active,
                'ends_at' => $this->isoTime($campaign->ends_at),
                'entries_count' => $campaign->entries,
                'measured_views' => $campaign->measured_views,
                'metrics_at' => $this->isoTime($campaign->metrics_at),
            ])->values()->all(),
            'kits_without_campaign' => $kitRows->collapse()->keyBy('id')
                ->diffKeys($campaigns->keyBy('kit_id'))->values()->all(),
        ];
    }

    private function kitActivity(Builder $kits, string $table, string $timestamp): Collection
    {
        return DB::table($table)->joinSub($kits, 'visible_kits', 'visible_kits.id', '=', "$table.kit_id")
            ->selectRaw("visible_kits.song_id, count(*) as total, max($table.$timestamp) as activity_at")
            ->groupBy('visible_kits.song_id')->get()->keyBy('song_id');
    }

    private function isoTime(?string $timestamp): ?string
    {
        return $timestamp === null ? null : CarbonImmutable::parse($timestamp, 'UTC')->toIso8601String();
    }
}
