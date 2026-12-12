<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('fan_clips', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('kit_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('version_id')->nullable();
            $table->foreignId('kit_open_id')->constrained('kit_opens')->cascadeOnDelete();
            $table->string('request_id')->unique();
            $table->char('body_hash', 64);
            $table->string('upload_path');
            $table->string('source');
            $table->unsignedInteger('client_duration_ms');
            $table->integer('audio_offset_ms');
            $table->json('options')->nullable();
            $table->string('output_path')->nullable();
            $table->string('poster_path')->nullable();
            $table->string('status')->default('in_coada');
            $table->text('error')->nullable();
            $table->text('warning')->nullable();
            $table->unsignedInteger('render_ms')->nullable();
            $table->timestamp('display_consent_at')->nullable();
            $table->unsignedInteger('saved_count')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('fan_clips');
    }
};
