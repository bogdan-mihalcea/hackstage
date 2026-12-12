<?php

use App\Kits\KitController;
use Illuminate\Support\Facades\Route;

Route::post('/k/{token}/open', [KitController::class, 'open'])->name('kits.open');
