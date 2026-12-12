<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('campaign_entries', function (Blueprint $table): void {
            $table->timestamp('metrics_checked_at')->nullable()->after('metrics_at');
        });
    }

    public function down(): void
    {
        Schema::table('campaign_entries', function (Blueprint $table): void {
            $table->dropColumn('metrics_checked_at');
        });
    }
};
