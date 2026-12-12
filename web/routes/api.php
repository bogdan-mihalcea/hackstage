<?php

use Illuminate\Support\Facades\Route;

// The app's JSON contract lives in plan/03-date-si-fluxuri.md.
// These routes are stateless: no cookies, no CSRF.

Route::get('/ping', fn () => [
    'ok' => true,
    'name' => config('app.name'),
    'time' => now()->toIso8601String(),
])->name('api.ping');

require __DIR__.'/kits.php';
