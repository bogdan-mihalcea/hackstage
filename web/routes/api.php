<?php

use App\Http\Controllers\Api\SongController;
use App\Http\Controllers\VariantApprovalController;
use App\Http\Controllers\VariantCorrectionController;
use Illuminate\Support\Facades\Route;

// The app's JSON contract lives in plan/03-date-si-fluxuri.md.
// These routes are stateless: no cookies, no CSRF.

Route::get('/ping', fn () => [
    'ok' => true,
    'name' => config('app.name'),
    'time' => now()->toIso8601String(),
])->name('api.ping');

Route::get('/songs', [SongController::class, 'index'])->name('api.songs.index');
Route::get('/songs/{id}/lot', [SongController::class, 'lot'])->whereNumber('id')->name('api.songs.lot');
Route::post('/songs/{id}/generate', [SongController::class, 'generate'])->whereNumber('id')->name('api.songs.generate');
Route::post('/variants/{id}/approve', [VariantApprovalController::class, 'api'])->whereNumber('id')->name('api.variants.approve');
Route::post('/variants/{id}/correct', [VariantCorrectionController::class, 'api'])->whereNumber('id')->name('api.variants.correct');

// Everything after the kit token belongs to M (plan/03, „Împărțirea serverului”). Keep this line last.
require __DIR__.'/kits.php';
