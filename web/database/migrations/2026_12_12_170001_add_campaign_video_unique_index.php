<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('campaign_entries', function (Blueprint $table): void {
            $table->unique(['campaign_id', 'video_id'], 'campaign_entries_campaign_video_unique');
        });
    }

    public function down(): void
    {
        Schema::table('campaign_entries', function (Blueprint $table): void {
            $table->dropUnique('campaign_entries_campaign_video_unique');
        });
    }
};
