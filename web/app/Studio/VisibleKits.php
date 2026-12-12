<?php

namespace App\Studio;

use Illuminate\Database\Eloquent\Builder as SongQuery;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

final class VisibleKits
{
    public static function forSongs(SongQuery $songs): Builder
    {
        // Older kits are linked by the version's token instead of version_id.
        return DB::table('kits')
            ->leftJoin('versions as kit_version', 'kit_version.id', '=', 'kits.version_id')
            ->leftJoin('versions as token_version', 'token_version.kit_token', '=', 'kits.token')
            ->join('variants', 'variants.id', '=', DB::raw('coalesce(kit_version.variant_id, token_version.variant_id)'))
            ->joinSub((clone $songs)->select('songs.id', 'songs.title'), 'visible_songs', 'visible_songs.id', '=', 'variants.song_id')
            ->select('kits.id', 'kits.share_count', 'variants.song_id', 'visible_songs.title');
    }
}
