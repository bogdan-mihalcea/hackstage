<?php

namespace App\Studio;

use App\Campaigns\CampaignEntry;
use App\Kits\Kit;
use App\Kits\KitActivity;
use App\Models\Fragment;
use App\Models\Song;
use App\Models\Variant;
use App\Models\Version;
use App\Tracking\PostGrowth;
use Carbon\CarbonImmutable;

final class SongInsights
{
    private const FORMATS = ['pov' => 'POV', 'mesaj' => 'Mesaj', 'tranzitie' => 'Tranziție'];

    public function for(Song $song): array
    {
        $lyrics = collect($song->lyrics ?? []);
        $batch = $song->batch;
        $fragments = $batch?->fragments()->orderBy('position')->with([
            'variants.versions' => fn ($query) => $query->orderBy('number'),
        ])->get() ?? collect();
        $variants = $fragments->mapWithKeys(fn (Fragment $fragment) => [
            $fragment->id => $fragment->variants->sortBy(fn (Variant $variant) => array_search($variant->format, array_keys(self::FORMATS), true))->values(),
        ]);
        $kinds = $fragments->pluck('kind', 'id');
        $footage = $song->footages()->selectRaw('count(*) as total, count(duration) as videos')->first();
        $versions = Version::query()->join('variants', 'variants.id', '=', 'versions.variant_id')
            ->where('variants.song_id', $song->id);
        $counts = (clone $versions)->selectRaw('count(case when versions.number > 1 then 1 end) as corrections,
            count(versions.approved_at) as approved')->first();

        return [
            'map' => [
                'duration' => $song->duration,
                'lines' => $lyrics->filter(fn (array $row) => isset($row['start'], $row['end']))
                    ->map(fn (array $row) => [
                        'start' => (float) $row['start'],
                        'end' => (float) $row['end'],
                        'section' => $row['section'] ?? null,
                        'text' => mb_substr($row['text'] ?? '', 0, 60),
                    ])->values()->all(),
                'fragments' => $fragments->map(fn (Fragment $fragment) => [
                    ...$fragment->only(['position', 'kind', 'author', 'start', 'end', 'reason']),
                    'formats' => $variants[$fragment->id]->pluck('format')->all(),
                ])->all(),
            ],
            'facts' => [
                'line_count' => $lyrics->count(),
                'word_count' => $lyrics->sum(fn (array $row) => count(preg_split('/\s+/u', $row['text'] ?? '', -1, PREG_SPLIT_NO_EMPTY))),
                'chorus_line_count' => $lyrics->where('section', 'refren')->count(),
                'lyrics_source' => $song->lyrics_source,
                'footage_count' => $footage->total,
                'video_count' => $footage->videos,
                'image_count' => $footage->total - $footage->videos,
                'lot_number' => $batch?->number,
                'ai_mode' => $batch?->ai_mode,
                'first_clip_seconds' => $this->elapsed($batch?->started_at, $batch?->first_clip_ready_at),
                'lot_seconds' => $this->elapsed($batch?->started_at, $batch?->ready_at),
                'clips' => $variants->sum(fn ($group) => $group->count()),
                'corrections' => $counts->corrections,
                'approved_versions' => $counts->approved,
            ],
            'renders' => $variants->collapse()->flatMap(fn (Variant $variant) => $variant->versions
                ->where('render_status', 'gata')
                ->map(fn (Version $version) => [
                    'label' => ($kinds[$variant->fragment_id] === 'refren' ? 'Refren' : 'Vers').' · '.(self::FORMATS[$variant->format] ?? $variant->format).' · v'.$version->number,
                    'format' => $variant->format,
                    'number' => $version->number,
                    'render_ms' => $version->render_ms,
                    'approved' => $version->id === $variant->approved_version_id,
                ])->values())->all(),
            'kit' => $this->kitData(Kit::query()->where('token', $versions
                ->whereNotNull('versions.kit_token')
                ->whereNotNull('versions.approved_at')
                ->orderByDesc('versions.approved_at')->orderByDesc('versions.id')
                ->limit(1)->select('versions.kit_token'))->first()),
        ];
    }

    private function elapsed(?CarbonImmutable $start, ?CarbonImmutable $end): ?float
    {
        return $start && $end ? $start->diffInSeconds($end) : null;
    }

    private function kitData(?Kit $kit): ?array
    {
        if (! $kit) {
            return null;
        }

        $clips = $kit->fanClips()->selectRaw("count(case when source = 'camera' then 1 end) as camera,
            count(case when source = 'fisier' then 1 end) as fisier,
            avg(case when status = 'gata' then render_ms end) as avg_ms")->first();
        $entries = CampaignEntry::query()->whereIn('campaign_id', $kit->campaigns()->select('campaigns.id'));
        $metrics = (clone $entries)->where('platform', 'tiktok')->whereNotNull('metrics_at')
            ->selectRaw('max(metrics_at) as latest, sum(views) as views, sum(likes) as likes,
                sum(comments) as comments, sum(shares) as shares')->first();

        return [
            ...KitActivity::counts($kit),
            'clip_sources' => $clips->only(['camera', 'fisier']),
            'avg_render_ms' => $clips->avg_ms,
            'contest_entries' => $entries->count(),
            'tiktok' => $metrics->latest === null ? null : [
                ...$metrics->only(['views', 'likes', 'comments', 'shares']),
                'metrics_at' => CarbonImmutable::parse($metrics->latest, 'UTC')->toIso8601String(),
            ],
            'posts' => app(PostGrowth::class)->forEntries(
                (clone $entries)->where('platform', 'tiktok')->pluck('id'),
            ),
        ];
    }
}
