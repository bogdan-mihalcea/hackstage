<?php

use App\Campaigns\CampaignEntry;
use App\Campaigns\SeedDemoCampaign;
use App\Campaigns\TikTokMetrics;
use App\Kits\SeedDemoKit;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('seed:demo-kit', function () {
    return app(SeedDemoKit::class)->handle(
        info: fn (string $message) => $this->info($message),
        line: fn (string $message) => $this->line($message),
        error: fn (string $message) => $this->error($message),
    );
})->purpose('Create the synthetic demo kit used by the mobile app');

Artisan::command('seed:demo-campaign', function () {
    return app(SeedDemoCampaign::class)->handle(
        info: fn (string $message) => $this->info($message),
        line: fn (string $message) => $this->line($message),
        error: fn (string $message) => $this->error($message),
    );
})->purpose('Create the prize campaign used by the organizer demo page');

Artisan::command('campaigns:refresh-metrics {campaign?}', function (TikTokMetrics $metrics): int {
    $query = CampaignEntry::query()
        ->with(['campaign:id,title', 'tiktokAccount:id,display_name'])
        ->whereNotNull('tiktok_account_id')
        ->whereNotNull('video_id')
        ->orderBy('campaign_id')
        ->orderBy('id');

    if ($this->argument('campaign') !== null) {
        $query->where('campaign_id', $this->argument('campaign'));
    }

    $rows = [];
    $query->get()->each(function (CampaignEntry $entry) use ($metrics, &$rows): void {
        $metrics->refresh($entry);
        $entry->refresh();
        $rows[] = [
            $entry->code,
            $entry->post_author ?? $entry->tiktokAccount?->display_name ?? '—',
            $entry->views === null ? '—' : number_format($entry->views, 0, ',', '.'),
            $entry->likes === null ? '—' : number_format($entry->likes, 0, ',', '.'),
            $entry->metrics_at?->format('H:i') ?? '—',
            $entry->note ?? '—',
        ];
    });

    $this->table(['Cod', 'Autor', 'Vizualizări', 'Aprecieri', 'Măsurat la', 'Notă'], $rows);

    return self::SUCCESS;
})->purpose('Refresh TikTok metrics for campaign entries');

// Measure entered TikTok posts in batches throughout the campaign.
Schedule::command('seed:track-posts')->everyFiveMinutes()->withoutOverlapping();
