<?php

namespace App\Campaigns;

use App\Kits\FanClip;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'campaign_id',
    'fan_clip_id',
    'post_url',
    'platform',
    'code',
    'status',
    'reviewed_at',
])]
class CampaignEntry extends Model
{
    /** @return BelongsTo<Campaign, $this> */
    public function campaign(): BelongsTo
    {
        return $this->belongsTo(Campaign::class);
    }

    /** @return BelongsTo<FanClip, $this> */
    public function fanClip(): BelongsTo
    {
        return $this->belongsTo(FanClip::class);
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'reviewed_at' => 'datetime',
        ];
    }
}
