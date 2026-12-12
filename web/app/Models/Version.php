<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Version extends Model
{
    public const PENDING_RENDER_STATUSES = ['in_coada', 'randare'];

    public const RENDER_ERROR = 'Nu am putut randa clipul. Încearcă din nou.';

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'number' => 'integer',
            'plan' => 'array',
            'changes' => 'array',
            'render_ms' => 'integer',
            'checks' => 'array',
            'approved_at' => 'immutable_datetime',
        ];
    }

    public function variant(): BelongsTo
    {
        return $this->belongsTo(Variant::class);
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(self::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(self::class, 'parent_id');
    }
}
