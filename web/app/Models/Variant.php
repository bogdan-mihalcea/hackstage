<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Variant extends Model
{
    protected $guarded = [];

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
