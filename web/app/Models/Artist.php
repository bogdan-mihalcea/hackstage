<?php

namespace App\Models;

use App\Access\Viewer;
use Illuminate\Contracts\Database\Query\Expression;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Pdo\Sqlite;

#[Fillable(['name', 'name_key', 'genre', 'note'])]
class Artist extends Model
{
    public static function nameKey(string $name): string
    {
        return mb_convert_case(Str::trim($name), MB_CASE_FOLD, 'UTF-8');
    }

    public static function findOrCreateByName(string $name): ?self
    {
        $key = self::nameKey($name);

        return $key === '' ? null : self::query()->firstOrCreate(['name_key' => $key], ['name' => Str::trim($name)]);
    }

    public function songs(): Builder
    {
        return Song::query()->where(self::songNameKey(), $this->name_key);
    }

    public function scopeVisibleTo(Builder $query, Viewer $viewer): Builder
    {
        if ($viewer->isTeam()) {
            return $query;
        }

        $songs = Song::query()->whereColumn(self::songNameKey(), 'artists.name_key');

        return $query->where(fn (Builder $artists) => $artists
            ->whereNotExists($songs)->orWhereExists((clone $songs)->visibleTo($viewer)));
    }

    public static function songNameKey(): Expression
    {
        // SQLite's built-in case folding only handles ASCII.
        $pdo = DB::connection()->getPdo();
        if ($pdo instanceof Sqlite) {
            $pdo->createFunction('seed_artist_key', self::nameKey(...), 1);
        } else {
            $pdo->sqliteCreateFunction('seed_artist_key', self::nameKey(...), 1);
        }

        return DB::raw('seed_artist_key(songs.artist)');
    }
}
