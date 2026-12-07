<?php

use Illuminate\Support\Facades\Route;

Route::get('/', fn () => view('app', [
    'model' => config('services.ollama.model'),
    'defaultSystemPrompt' => file_get_contents(config()->string('chat.default_system_prompt_path')),
]))->name('home');
