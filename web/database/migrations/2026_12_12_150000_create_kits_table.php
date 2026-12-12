<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('kits', function (Blueprint $table): void {
            $table->id();
            $table->string('token', 10)->unique();
            $table->unsignedInteger('version_id')->nullable();
            $table->string('title');
            $table->string('artist');
            $table->text('fan_prompt')->nullable();
            $table->float('fragment_start');
            $table->float('fragment_end');
            $table->float('duration');
            $table->string('audio_path');
            $table->json('lyrics');
            $table->string('clip_video_path')->nullable();
            $table->string('clip_poster_path')->nullable();
            $table->string('ai_label');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('kits');
    }
};
