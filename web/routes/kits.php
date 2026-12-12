<?php

use App\Campaigns\CampaignEntryController;
use App\Campaigns\CampaignListController;
use App\Campaigns\TikTokConnectController;
use App\Kits\FanClipController;
use App\Kits\KitController;
use Illuminate\Support\Facades\Route;

Route::post('/k/{token}/open', [KitController::class, 'open'])->name('kits.open');
Route::post('/k/{token}/fan-clips', [FanClipController::class, 'store'])->name('fan-clips.store');
Route::post('/k/{token}/share', [FanClipController::class, 'share'])->name('kits.share');
Route::get('/fan-clips/{fanClip}', [FanClipController::class, 'show'])->name('fan-clips.show');
Route::get('/fan-clips/{fanClip}/video', [FanClipController::class, 'video'])
    ->middleware('signed')
    ->name('fan-clips.video');
Route::get('/fan-clips/{fanClip}/poster', [FanClipController::class, 'poster'])
    ->middleware('signed')
    ->name('fan-clips.poster');
Route::put('/fan-clips/{fanClip}/consent', [FanClipController::class, 'consent'])->name('fan-clips.consent');
Route::post('/fan-clips/{fanClip}/saved', [FanClipController::class, 'saved'])->name('fan-clips.saved');
Route::get('/k/{token}/audio', [KitController::class, 'audio'])->name('kits.audio');
Route::get('/k/{token}/clip', [KitController::class, 'clip'])->name('kits.clip');
Route::get('/k/{token}/poster', [KitController::class, 'poster'])->name('kits.poster');
Route::post('/fan-clips/{id}/entry', [CampaignEntryController::class, 'store'])->name('campaign-entries.store');
Route::post('/fan-clips/{fanClip}/tiktok/connect', [TikTokConnectController::class, 'connect'])->name('fan-clips.tiktok.connect');
Route::get('/fan-clips/{fanClip}/tiktok/videos', [TikTokConnectController::class, 'videos'])->name('fan-clips.tiktok.videos');
Route::delete('/fan-clips/{fanClip}/tiktok', [TikTokConnectController::class, 'disconnect'])->name('fan-clips.tiktok.disconnect');
Route::get('/campaigns', CampaignListController::class)->name('api.campaigns.index');
