<?php

use App\Http\Controllers\Media\VersionMediaController;
use App\Http\Controllers\SongDemoController;
use App\Http\Controllers\VariantApprovalController;
use App\Http\Controllers\VariantCorrectionController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'Welcome')->name('home');
Route::inertia('/studio', 'Studio')->name('studio');
Route::post('/songs/demo', [SongDemoController::class, 'store'])->name('songs.demo');
Route::post('/songs/{id}/generate', [SongDemoController::class, 'generate'])->whereNumber('id')->name('songs.generate');
Route::post('/variants/{id}/approve', [VariantApprovalController::class, 'store'])->whereNumber('id')->name('variants.approve');
Route::post('/variants/{id}/correct', [VariantCorrectionController::class, 'store'])->whereNumber('id')->name('variants.correct');
Route::get('/media/versions/{file}', VersionMediaController::class)->name('media.versions.show');
require __DIR__.'/kits-web.php';
