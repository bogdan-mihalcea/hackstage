<?php

namespace App\Tracking;

use App\Campaigns\CampaignEntry;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['campaign_entry_id', 'views', 'likes', 'comments', 'shares', 'measured_at'])]
class PostSnapshot extends Model
{
    /** @return BelongsTo<CampaignEntry, $this> */
    public function entry(): BelongsTo
    {
        return $this->belongsTo(CampaignEntry::class, 'campaign_entry_id');
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'views' => 'integer',
            'likes' => 'integer',
            'comments' => 'integer',
            'shares' => 'integer',
            'measured_at' => 'datetime',
        ];
    }
}
