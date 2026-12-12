<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('songs', function (Blueprint $table) {
            $table->id();
            $table->string('title');
            $table->string('artist');
            $table->string('audio_path');
            $table->decimal('duration', 8, 2)->default(0);
            $table->json('lyrics')->nullable();
            $table->string('lyrics_source')->nullable();
            $table->string('status')->default('nou');
            $table->string('prep_step')->nullable();
            $table->text('error')->nullable();
            $table->json('hook')->nullable();
            $table->unsignedBigInteger('batch_id')->nullable()->index();
            $table->boolean('is_demo')->default(false);
            $table->boolean('is_stage')->default(false);
            $table->timestamps();
        });

        Schema::create('batches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('song_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('number');
            $table->string('ai_mode');
            $table->timestamp('started_at')->nullable();
            $table->timestamp('first_clip_ready_at')->nullable();
            $table->timestamp('ready_at')->nullable();
            $table->timestamps();

            $table->unique(['song_id', 'number']);
        });

        Schema::create('footages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('song_id')->constrained()->cascadeOnDelete();
            $table->string('label');
            $table->string('path');
            $table->string('thumb_path')->nullable();
            $table->decimal('duration', 8, 2)->nullable();
            $table->unsignedInteger('width')->nullable();
            $table->unsignedInteger('height')->nullable();
            $table->boolean('hdr')->default(false);
            $table->text('warning')->nullable();
            $table->string('origin');
            $table->timestamps();
        });

        Schema::create('fragments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('batch_id')->constrained()->cascadeOnDelete();
            $table->foreignId('song_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('position');
            $table->string('author');
            $table->string('kind');
            $table->decimal('start', 8, 2);
            $table->decimal('end', 8, 2);
            $table->json('line_ids');
            $table->text('reason');
            $table->string('fan_prompt', 60);
            $table->timestamps();

            $table->unique(['batch_id', 'position']);
        });

        Schema::create('variants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('song_id')->constrained()->cascadeOnDelete();
            $table->foreignId('fragment_id')->constrained()->cascadeOnDelete();
            $table->string('format');
            $table->string('status')->default('propus');
            $table->unsignedBigInteger('approved_version_id')->nullable()->index();
            $table->timestamps();

            $table->unique(['fragment_id', 'format']);
        });

        Schema::create('versions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('variant_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('number');
            $table->string('author');
            $table->unsignedBigInteger('parent_id')->nullable();
            $table->json('plan');
            $table->text('instruction')->nullable();
            $table->json('changes')->nullable();
            $table->string('render_status')->default('in_coada');
            $table->string('output_path')->nullable();
            $table->string('poster_path')->nullable();
            $table->unsignedInteger('render_ms')->nullable();
            $table->json('checks')->nullable();
            $table->text('error')->nullable();
            $table->timestamp('approved_at')->nullable();
            $table->string('kit_token', 10)->nullable()->unique();
            $table->timestamps();

            $table->foreign('parent_id')->references('id')->on('versions')->nullOnDelete();
            $table->unique(['variant_id', 'number']);
        });

        Schema::create('api_requests', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->string('route');
            $table->char('body_hash', 64);
            $table->string('status')->default('in_lucru');
            $table->json('response')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('api_requests');
        Schema::dropIfExists('versions');
        Schema::dropIfExists('variants');
        Schema::dropIfExists('fragments');
        Schema::dropIfExists('footages');
        Schema::dropIfExists('batches');
        Schema::dropIfExists('songs');
    }
};
