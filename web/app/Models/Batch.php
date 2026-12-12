<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Batch extends Model
{
    protected $guarded = [];

    public function scopeAwaitingRenderCompletion(Builder $query): Builder
    {
        return $query->whereNull('ready_at')
            ->whereHas('fragments.variants.versions')
            ->whereDoesntHave('fragments.variants.versions', fn (Builder $versions) => $versions
                ->whereIn('render_status', Version::PENDING_RENDER_STATUSES));
    }

    protected function casts(): array
    {
        return [
            'number' => 'integer',
            'started_at' => 'immutable_datetime',
            'first_clip_ready_at' => 'immutable_datetime',
            'ready_at' => 'immutable_datetime',
        ];
    }

    public function song(): BelongsTo
    {
        return $this->belongsTo(Song::class);
    }

    public function fragments(): HasMany
    {
        return $this->hasMany(Fragment::class);
    }
}
