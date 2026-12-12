<?php

use App\Models\Artist;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('artists', function (Blueprint $table): void {
            $table->id();
            $table->string('name');
            $table->string('name_key')->unique();
            $table->string('genre', 60)->nullable();
            $table->text('note')->nullable();
            $table->timestamps();
        });

        $at = now();
        DB::table('songs')->select('id', 'artist', 'created_at')->chunkById(100, function ($songs) use ($at): void {
            $artists = [];
            foreach ($songs as $song) {
                $name = Str::trim($song->artist);
                if ($name !== '') {
                    $created = $song->created_at ?? $at;
                    $artists[] = ['name' => $name, 'name_key' => Artist::nameKey($name), 'created_at' => $created, 'updated_at' => $created];
                }
            }
            DB::table('artists')->insertOrIgnore($artists);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('artists');
    }
};
