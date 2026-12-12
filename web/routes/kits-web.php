<?php

use App\Campaigns\CampaignWebController;
use App\Campaigns\TikTokConnectController;
use App\Kits\KitPageController;
use Illuminate\Support\Facades\Route;

Route::get('/campaigns', [CampaignWebController::class, 'index'])->name('campaigns.index');
Route::post('/kits/{token}/campaign', [CampaignWebController::class, 'store'])->name('campaigns.store');
Route::get('/campaigns/{id}', [CampaignWebController::class, 'show'])->name('campaigns.show');
Route::post('/campaigns/{campaign}/winners', [CampaignWebController::class, 'chooseWinners'])->name('campaigns.winners');
Route::post('/campaigns/{campaign}/close', [CampaignWebController::class, 'close'])->name('campaigns.close');
Route::post('/campaign-entries/{entry}/reject', [CampaignWebController::class, 'reject'])->name('campaign-entries.reject');
Route::get('/tiktok/start', [TikTokConnectController::class, 'start'])->middleware('signed')->name('tiktok.start');
Route::get('/tiktok/callback', [TikTokConnectController::class, 'callback'])->name('tiktok.callback');
Route::get('/k/{token}', KitPageController::class)->name('kits.show');

Route::controller('App\Kits\KitLiveController')->group(function (): void {
    Route::get('/kits/{token}/live', 'show')->name('kits.live');
    Route::get('/wall/clips/{fanClip}/video', 'video')->middleware('signed')->name('wall.clips.video');
    Route::get('/wall/clips/{fanClip}/poster', 'poster')->middleware('signed')->name('wall.clips.poster');
});
