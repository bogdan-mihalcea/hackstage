<?php

use Illuminate\Support\Facades\Route;

Route::inertia('/', 'Welcome')->name('home');
Route::inertia('/studio', 'Studio')->name('studio');
require __DIR__.'/kits-web.php';
