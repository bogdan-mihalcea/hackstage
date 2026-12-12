<?php

namespace App\Campaigns;

use App\Kits\Kit;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'kit_id',
    'partner_name',
    'title',
    'reward',
    'rules',
    'hashtag',
    'ends_at',
    'winners_count',
    'status',
])]
class Campaign extends Model
{
    /** @return BelongsTo<Kit, $this> */
    public function kit(): BelongsTo
    {
        return $this->belongsTo(Kit::class);
    }

    /** @return HasMany<CampaignEntry, $this> */
    public function entries(): HasMany
    {
        return $this->hasMany(CampaignEntry::class);
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'ends_at' => 'datetime',
            'winners_count' => 'integer',
        ];
    }
}
