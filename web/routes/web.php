<?php

use Illuminate\Support\Facades\Route;

Route::inertia('/', 'Welcome')->name('home');
Route::inertia('/studio', 'Studio')->name('studio');
Route::inertia('/lab', 'Lab')->name('lab');
