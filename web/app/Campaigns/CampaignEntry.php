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

    /** @return array{code: string, status: string} */
    public function forApi(): array
    {
        return [
            'code' => $this->code,
            'status' => $this->status,
        ];
    }

    public static function generateCode(): string
    {
        $alphabet = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

        do {
            $first = self::randomPart($alphabet);
            $second = self::randomPart($alphabet);
            $code = $first.'-'.$second;
        } while (self::query()->where('code', $code)->exists());

        return $code;
    }

    private static function randomPart(string $alphabet): string
    {
        $part = '';
        $lastIndex = strlen($alphabet) - 1;

        for ($position = 0; $position < 3; $position++) {
            $part .= $alphabet[random_int(0, $lastIndex)];
        }

        return $part;
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'reviewed_at' => 'datetime',
        ];
    }
}
