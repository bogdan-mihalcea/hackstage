<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('campaigns', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('kit_id')->constrained()->cascadeOnDelete();
            $table->string('partner_name');
            $table->string('title');
            $table->string('reward');
            $table->text('rules')->nullable();
            $table->string('hashtag')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->unsignedInteger('winners_count')->default(1);
            $table->string('status')->default('activa');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('campaigns');
    }
};
