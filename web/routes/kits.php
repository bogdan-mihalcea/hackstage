<?php

use App\Campaigns\CampaignEntryController;
use App\Kits\KitController;
use Illuminate\Support\Facades\Route;

Route::post('/k/{token}/open', [KitController::class, 'open'])->name('kits.open');
Route::get('/k/{token}/audio', [KitController::class, 'audio'])->name('kits.audio');
Route::get('/k/{token}/clip', [KitController::class, 'clip'])->name('kits.clip');
Route::get('/k/{token}/poster', [KitController::class, 'poster'])->name('kits.poster');
Route::post('/fan-clips/{id}/entry', [CampaignEntryController::class, 'store'])->name('campaign-entries.store');
