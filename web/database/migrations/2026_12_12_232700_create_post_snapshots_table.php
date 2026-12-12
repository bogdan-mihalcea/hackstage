<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('post_snapshots', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('campaign_entry_id')->constrained()->cascadeOnDelete();
            $table->unsignedBigInteger('views')->nullable();
            $table->unsignedBigInteger('likes')->nullable();
            $table->unsignedBigInteger('comments')->nullable();
            $table->unsignedBigInteger('shares')->nullable();
            $table->dateTime('measured_at');
            $table->timestamps();

            $table->unique(['campaign_entry_id', 'measured_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('post_snapshots');
    }
};
