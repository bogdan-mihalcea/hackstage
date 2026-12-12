<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('kits', function (Blueprint $table): void {
            $table->unsignedInteger('share_count')->default(0);
        });
    }

    public function down(): void
    {
        Schema::table('kits', function (Blueprint $table): void {
            $table->dropColumn('share_count');
        });
    }
};
