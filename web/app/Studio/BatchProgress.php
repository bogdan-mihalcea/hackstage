<?php

namespace App\Studio;

use App\Models\Version;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

final class BatchProgress
{
    public static function query(): Builder
    {
        return DB::table('versions')
            ->join('variants', 'variants.id', '=', 'versions.variant_id')
            ->join('fragments', 'fragments.id', '=', 'variants.fragment_id')
            ->where('versions.number', 1)
            ->groupBy('fragments.batch_id')
            ->selectRaw(
                'fragments.batch_id, count(*) as total,
                sum(case when versions.render_status = ? then 1 else 0 end) as rendered,
                sum(case when versions.render_status in (?, ?) then 1 else 0 end) as pending',
                ['gata', ...Version::PENDING_RENDER_STATUSES],
            );
    }
}
