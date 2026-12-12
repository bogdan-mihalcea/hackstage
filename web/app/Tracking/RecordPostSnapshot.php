<?php

namespace App\Tracking;

use App\Campaigns\CampaignEntry;
use Throwable;

class RecordPostSnapshot
{
    public function handle(CampaignEntry $entry): void
    {
        $measuredAt = $entry->metrics_at;
        if ($measuredAt === null) {
            return;
        }

        try {
            PostSnapshot::query()->firstOrCreate([
                'campaign_entry_id' => $entry->id,
                'measured_at' => $measuredAt,
            ], [
                'views' => $entry->views,
                'likes' => $entry->likes,
                'comments' => $entry->comments,
                'shares' => $entry->shares,
            ]);
        } catch (Throwable $exception) {
            report($exception);
        }
    }
}
