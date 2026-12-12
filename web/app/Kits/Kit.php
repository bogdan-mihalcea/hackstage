<?php

namespace App\Kits;

use App\Access\Viewer;
use App\Campaigns\Campaign;
use App\Models\Version;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'token',
    'version_id',
    'title',
    'artist',
    'fan_prompt',
    'fragment_start',
    'fragment_end',
    'duration',
    'audio_path',
    'lyrics',
    'clip_video_path',
    'clip_poster_path',
    'ai_label',
    'share_count',
])]
class Kit extends Model
{
    /**
     * Kits of a stage song stay hidden from accounts outside the team, like the
     * song itself. A kit opened by its token (the fan's way in) is not affected.
     *
     * @param  Builder<self>  $query
     * @return Builder<self>
     */
    public function scopeVisibleTo(Builder $query, Viewer $viewer): Builder
    {
        if ($viewer->isTeam()) {
            return $query;
        }

        return $query->whereNotIn(
            'version_id',
            Version::query()
                ->whereHas('variant.song', fn (Builder $song) => $song->where('is_stage', true))
                ->select('id'),
        );
    }

    public function isVisibleTo(Viewer $viewer): bool
    {
        return self::query()->whereKey($this->getKey())->visibleTo($viewer)->exists();
    }

    /** @return HasMany<KitOpen, $this> */
    public function opens(): HasMany
    {
        return $this->hasMany(KitOpen::class);
    }

    /** @return HasMany<FanClip, $this> */
    public function fanClips(): HasMany
    {
        return $this->hasMany(FanClip::class);
    }

    /** @return HasMany<Campaign, $this> */
    public function campaigns(): HasMany
    {
        return $this->hasMany(Campaign::class);
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'duration' => 'float',
            'fragment_start' => 'float',
            'fragment_end' => 'float',
            'lyrics' => 'array',
            'share_count' => 'integer',
        ];
    }
}
