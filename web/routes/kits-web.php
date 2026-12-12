<?php

use App\Campaigns\CampaignWebController;
use Illuminate\Support\Facades\Route;

Route::get('/campaigns', [CampaignWebController::class, 'index'])->name('campaigns.index');
Route::post('/kits/{token}/campaign', [CampaignWebController::class, 'store'])->name('campaigns.store');
Route::get('/campaigns/{id}', [CampaignWebController::class, 'show'])->name('campaigns.show');
Route::post('/campaigns/{campaign}/winners', [CampaignWebController::class, 'chooseWinners'])->name('campaigns.winners');
Route::post('/campaigns/{campaign}/close', [CampaignWebController::class, 'close'])->name('campaigns.close');
Route::post('/campaign-entries/{entry}/reject', [CampaignWebController::class, 'reject'])->name('campaign-entries.reject');

use App\Kits\KitPageController;

Route::get('/k/{token}', KitPageController::class)->name('kits.show');
