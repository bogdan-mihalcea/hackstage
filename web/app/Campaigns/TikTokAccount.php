<?php

namespace App\Campaigns;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'key_hash',
    'open_id',
    'display_name',
    'access_token',
    'refresh_token',
    'expires_at',
    'refresh_expires_at',
    'scopes',
])]
class TikTokAccount extends Model
{
    protected $table = 'tiktok_accounts';

    /** @return HasMany<CampaignEntry, $this> */
    public function entries(): HasMany
    {
        return $this->hasMany(CampaignEntry::class, 'tiktok_account_id');
    }

    /** @return array<string, string|array|null> */
    protected function casts(): array
    {
        return [
            'access_token' => 'encrypted',
            'refresh_token' => 'encrypted',
            'expires_at' => 'datetime',
            'refresh_expires_at' => 'datetime',
            'scopes' => 'array',
        ];
    }
}
