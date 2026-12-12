<?php

use App\Http\Controllers\Media\VersionMediaController;
use App\Http\Controllers\SongDemoController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'Welcome')->name('home');
Route::inertia('/studio', 'Studio')->name('studio');
Route::post('/songs/demo', [SongDemoController::class, 'store'])->name('songs.demo');
Route::post('/songs/{id}/generate', [SongDemoController::class, 'generate'])->whereNumber('id')->name('songs.generate');
Route::get('/media/versions/{file}', VersionMediaController::class)->name('media.versions.show');
require __DIR__.'/kits-web.php';
