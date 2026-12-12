<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('campaign_entries', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('campaign_id')->constrained()->cascadeOnDelete();
            $table->foreignId('fan_clip_id')->unique()->constrained()->cascadeOnDelete();
            $table->text('post_url');
            $table->string('platform');
            $table->string('video_id')->nullable();
            $table->string('code', 7)->unique();
            $table->string('status')->default('trimisa');
            $table->string('post_author')->nullable();
            $table->text('post_title')->nullable();
            $table->text('post_thumbnail_url')->nullable();
            $table->foreignId('tiktok_account_id')->nullable()->constrained('tiktok_accounts')->nullOnDelete();
            $table->unsignedBigInteger('views')->nullable();
            $table->unsignedBigInteger('likes')->nullable();
            $table->unsignedBigInteger('comments')->nullable();
            $table->unsignedBigInteger('shares')->nullable();
            $table->timestamp('metrics_at')->nullable();
            $table->text('note')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('campaign_entries');
    }
};
