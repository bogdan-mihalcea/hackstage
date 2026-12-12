<?php

namespace App\Songs;

use App\Models\ApiRequest;
use App\Models\Batch;
use App\Models\Song;
use App\Models\Variant;
use App\Models\Version;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class ExpireStaleWork
{
    public const SONG_ERROR = 'Pregătirea a durat prea mult. Încearcă din nou.';

    public const RENDER_ERROR = 'Randarea a durat prea mult. Încearcă din nou.';

    public static function cutoff(): CarbonInterface
    {
        return now()->subMinutes((int) config('seed.stale_minutes', 10));
    }

    /**
     * The polling routes call this every two seconds; the sweep itself runs at
     * most once in the given window, because it scans versions and requests.
     */
    public function runThrottled(?Builder $songs = null, string $scope = 'all', int $seconds = 20): void
    {
        if (Cache::add('seed:expire-stale-work:'.$scope, true, $seconds)) {
            $this->run($songs);
        }
    }

    public function run(?Builder $songs = null): void
    {
        $songs ??= Song::query();
        $songIds = (clone $songs)->select('id');
        $cutoff = self::cutoff();

        (clone $songs)->whereIn('status', ['nou', 'pregatire', 'analiza'])->where('updated_at', '<', $cutoff)
            ->update([
                'audio_path' => DB::raw("CASE WHEN prep_step = 'imagini' THEN '' ELSE audio_path END"),
                'status' => 'eroare',
                'prep_step' => null,
                'error' => self::SONG_ERROR,
            ]);

        Version::query()->whereIn('render_status', Version::PENDING_RENDER_STATUSES)
            ->where('updated_at', '<', $cutoff)
            ->whereHas('variant', fn (Builder $variants) => $variants->whereIn('song_id', $songIds))
            ->update(['render_status' => 'eroare', 'error' => self::RENDER_ERROR]);

        Batch::awaitingRenderCompletion()->whereIn('song_id', $songIds)->update(['ready_at' => now()]);

        $route = $songs->getConnection()->getDriverName() === 'sqlite' ? '? || id || ?' : 'concat(?, id, ?)';
        $generationRoutes = (clone $songs)->selectRaw($route, ['POST /api/songs/', '/generate']);
        $correctionRoutes = Variant::query()->whereIn('song_id', $songIds)
            ->selectRaw($route, ['POST /api/variants/', '/correct']);

        ApiRequest::query()->where('status', 'in_lucru')->where('updated_at', '<', $cutoff)
            ->where(fn (Builder $requests) => $requests
                ->whereIn('route', $generationRoutes)->orWhereIn('route', $correctionRoutes))
            ->update([
                'status' => 'eroare',
                'response' => json_encode(['message' => self::SONG_ERROR], JSON_UNESCAPED_UNICODE),
            ]);
    }
}
