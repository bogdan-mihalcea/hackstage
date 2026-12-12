<?php

namespace App\Models;

use App\Access\Viewer;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Variant extends Model
{
    protected $guarded = [];

    public function scopeVisibleTo(Builder $query, Viewer $viewer): Builder
    {
        return $viewer->isTeam() ? $query : $query->whereHas('song', fn (Builder $songs) => $songs->visibleTo($viewer));
    }

    protected function casts(): array
    {
        return [
            'approved_version_id' => 'integer',
        ];
    }

    public function song(): BelongsTo
    {
        return $this->belongsTo(Song::class);
    }

    public function fragment(): BelongsTo
    {
        return $this->belongsTo(Fragment::class);
    }

    public function versions(): HasMany
    {
        return $this->hasMany(Version::class);
    }

    public function approvedVersion(): BelongsTo
    {
        return $this->belongsTo(Version::class, 'approved_version_id');
    }
}
