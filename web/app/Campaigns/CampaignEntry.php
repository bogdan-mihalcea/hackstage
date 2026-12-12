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
    'video_id',
    'code',
    'status',
    'post_author',
    'post_title',
    'post_thumbnail_url',
    'tiktok_account_id',
    'views',
    'likes',
    'comments',
    'shares',
    'metrics_at',
    'metrics_checked_at',
    'note',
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

    /** @return BelongsTo<TikTokAccount, $this> */
    public function tiktokAccount(): BelongsTo
    {
        return $this->belongsTo(TikTokAccount::class);
    }

    /**
     * Payload shared by the entry endpoint and the fan-clip status presenter.
     *
     * @return array{
     *     code: string,
     *     status: string,
     *     post_url: string,
     *     post: array{author: ?string, title: ?string, thumbnail_url: ?string},
     *     metrics: ?array{views: ?int, likes: ?int, comments: ?int, shares: ?int, measured_at: string},
     *     tiktok_connected: bool
     * }
     */
    public function forApi(): array
    {
        return [
            'code' => $this->code,
            'status' => $this->status,
            'post_url' => $this->post_url,
            'post' => [
                'author' => $this->post_author,
                'title' => $this->post_title,
                'thumbnail_url' => $this->post_thumbnail_url,
            ],
            'metrics' => $this->metrics_at === null ? null : [
                'views' => $this->views,
                'likes' => $this->likes,
                'comments' => $this->comments,
                'shares' => $this->shares,
                'measured_at' => $this->metrics_at->toIso8601String(),
            ],
            'tiktok_connected' => ($this->tiktokAccount?->access_token ?? '') !== '',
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
            'views' => 'integer',
            'likes' => 'integer',
            'comments' => 'integer',
            'shares' => 'integer',
            'metrics_at' => 'datetime',
            'metrics_checked_at' => 'datetime',
        ];
    }
}
