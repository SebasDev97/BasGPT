<?php

use App\Http\Controllers\ChatController;
use App\Http\Controllers\ModelController;
use Illuminate\Support\Facades\Route;

Route::post('/chat', ChatController::class)->middleware('throttle:chat')->name('chat');
Route::get('/models', ModelController::class)->name('models');
