<?php

namespace App\Console\Commands;

use App\Campaigns\CampaignEntry;
use App\Campaigns\TikTokMetrics;
use App\Tracking\RecordPostSnapshot;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;

class TrackPosts extends Command
{
    protected $signature = 'seed:track-posts {--limit=50}';

    protected $description = 'Măsoară postările TikTok înscrise în campanii';

    public function handle(TikTokMetrics $metrics, RecordPostSnapshot $snapshots): int
    {
        $entries = CampaignEntry::query()
            ->whereNotNull('tiktok_account_id')
            ->whereNotNull('video_id')
            ->orderByRaw('metrics_checked_at IS NULL DESC')
            ->orderBy('metrics_checked_at')
            ->orderBy('id')
            ->limit(max(0, (int) $this->option('limit')))
            ->get();

        $updated = 0;
        foreach ($entries as $entry) {
            $snapshots->handle($entry);

            if ($metrics->refresh($entry)) {
                $updated++;
            }
        }

        $checked = $entries->count();
        $failed = $checked - $updated;
        $summary = "Postări verificate {$checked} · Cu cifre noi {$updated} · Eșuate {$failed}";
        $this->info($summary);
        Log::info($summary);

        return self::SUCCESS;
    }
}
