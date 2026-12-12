<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Batch extends Model
{
    protected $guarded = [];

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
