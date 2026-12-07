<?php

use App\Http\Controllers\ChatController;
use App\Http\Controllers\ConversationController;
use App\Http\Controllers\ExchangeController;
use App\Http\Controllers\ModelController;
use Illuminate\Support\Facades\Route;

Route::post('/chat', ChatController::class)->middleware('throttle:chat')->name('chat');
Route::get('/models', ModelController::class)->name('models');

Route::apiResource('conversations', ConversationController::class)->except('update');
Route::post('/conversations/{conversation}/exchanges', [ExchangeController::class, 'store'])
    ->middleware('throttle:chat')
    ->name('conversations.exchanges.store');
