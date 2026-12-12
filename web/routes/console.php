<?php

use App\Kits\SeedDemoKit;
use App\Campaigns\SeedDemoCampaign;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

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
