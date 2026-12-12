<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ApiRequest extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'response' => 'array',
        ];
    }
}
