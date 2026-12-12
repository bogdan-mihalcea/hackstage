<?php

namespace App\Kits;

use App\Campaigns\Campaign;
use Illuminate\Database\Eloquent\Attributes\Fillable;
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
