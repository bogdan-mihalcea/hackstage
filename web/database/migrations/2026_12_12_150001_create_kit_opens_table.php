<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('kit_opens', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('kit_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('version_id')->nullable();
            $table->char('key_hash', 64);
            $table->string('source');
            $table->string('entry');
            $table->timestamps();
            $table->unique(['kit_id', 'key_hash']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('kit_opens');
    }
};
