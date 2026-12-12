<?php

use App\Access\Viewer;
use App\Http\Controllers\ArtistController;
use App\Http\Controllers\Media\StudioSongMediaController;
use App\Http\Controllers\Media\VersionMediaController;
use App\Http\Controllers\SongDemoController;
use App\Http\Controllers\StudioSongController;
use App\Http\Controllers\StudioSongDeleteController;
use App\Http\Controllers\StudioSongImportController;
use App\Http\Controllers\VariantApprovalController;
use App\Http\Controllers\VariantCorrectionController;
use App\Studio\LabelDashboard;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::inertia('/', 'Welcome')->name('home');
Route::get('/dashboard', fn (Viewer $viewer, LabelDashboard $dashboard) => Inertia::render('Dashboard', $dashboard->props($viewer)))->name('dashboard');
Route::inertia('/studio', 'Studio')->name('studio');
Route::get('/artists', [ArtistController::class, 'index'])->name('artists.index');
Route::post('/artists', [ArtistController::class, 'store'])->name('artists.store');
Route::get('/artists/{artist}', [ArtistController::class, 'show'])->whereNumber('artist')->name('artists.show');
Route::put('/artists/{artist}', [ArtistController::class, 'update'])->whereNumber('artist')->name('artists.update');
Route::delete('/artists/{artist}', [ArtistController::class, 'destroy'])->whereNumber('artist')->name('artists.destroy');
Route::post('/songs', [StudioSongController::class, 'store'])->name('songs.store');
Route::post('/songs/import', [StudioSongImportController::class, 'store'])->name('songs.import');
Route::post('/songs/demo', [SongDemoController::class, 'store'])->name('songs.demo');
Route::get('/songs/{song}', [StudioSongController::class, 'show'])->whereNumber('song')->name('songs.show');
Route::delete('/songs/{song}', StudioSongDeleteController::class)->whereNumber('song')->name('songs.destroy');
Route::post('/songs/{song}/lyrics', [StudioSongController::class, 'lyrics'])->whereNumber('song')->name('songs.lyrics');
Route::post('/songs/{id}/generate', [SongDemoController::class, 'generate'])->whereNumber('id')->name('songs.generate');
Route::post('/variants/{id}/approve', [VariantApprovalController::class, 'store'])->whereNumber('id')->name('variants.approve');
Route::post('/variants/{id}/correct', [VariantCorrectionController::class, 'store'])->whereNumber('id')->name('variants.correct');
Route::get('/media/versions/{file}', VersionMediaController::class)->name('media.versions.show');
Route::get('/media/songs/{song}/audio', [StudioSongMediaController::class, 'audio'])->whereNumber('song')->name('media.songs.audio');
Route::get('/media/songs/{song}/footage/{footage}', [StudioSongMediaController::class, 'footage'])->whereNumber(['song', 'footage'])->name('media.songs.footage');
require __DIR__.'/kits-web.php';
