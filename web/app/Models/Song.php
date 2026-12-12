<?php

namespace App\Models;

use App\Access\Viewer;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Song extends Model
{
    protected $guarded = [];

    public function scopeVisibleTo(Builder $query, Viewer $viewer): Builder
    {
        return $viewer->isTeam() ? $query : $query->where('is_stage', false);
    }

    protected function casts(): array
    {
        return [
            'duration' => 'float',
            'lyrics' => 'array',
            'import_source' => 'array',
            'hook' => 'array',
            'is_demo' => 'boolean',
            'is_stage' => 'boolean',
        ];
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(Batch::class);
    }

    public function batches(): HasMany
    {
        return $this->hasMany(Batch::class);
    }

    public function footages(): HasMany
    {
        return $this->hasMany(Footage::class);
    }

    public function firstFootage(): HasOne
    {
        return $this->footages()->one()->oldestOfMany();
    }

    public function fragments(): HasMany
    {
        return $this->hasMany(Fragment::class);
    }

    public function variants(): HasMany
    {
        return $this->hasMany(Variant::class);
    }
}
