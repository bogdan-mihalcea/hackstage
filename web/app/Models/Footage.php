<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Footage extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'duration' => 'float',
            'width' => 'integer',
            'height' => 'integer',
            'hdr' => 'boolean',
        ];
    }

    public function song(): BelongsTo
    {
        return $this->belongsTo(Song::class);
    }
}
