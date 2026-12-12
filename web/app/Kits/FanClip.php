<?php

namespace App\Kits;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'kit_id',
    'version_id',
    'kit_open_id',
    'request_id',
    'body_hash',
    'upload_path',
    'source',
    'client_duration_ms',
    'audio_offset_ms',
    'options',
    'output_path',
    'poster_path',
    'status',
    'error',
    'warning',
    'render_ms',
    'display_consent_at',
    'saved_count',
])]
class FanClip extends Model
{
    /** @return BelongsTo<Kit, $this> */
    public function kit(): BelongsTo
    {
        return $this->belongsTo(Kit::class);
    }

    /** @return BelongsTo<KitOpen, $this> */
    public function kitOpen(): BelongsTo
    {
        return $this->belongsTo(KitOpen::class);
    }

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'client_duration_ms' => 'integer',
            'audio_offset_ms' => 'integer',
            'options' => 'array',
            'render_ms' => 'integer',
            'display_consent_at' => 'datetime',
            'saved_count' => 'integer',
        ];
    }
}
