<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'ollama' => [
        'url' => env('OLLAMA_URL', 'http://localhost:11434'),
        'model' => env('OLLAMA_MODEL', 'qwen2.5-coder:7b'),
        // Context window in tokens: how much of the conversation the model can see.
        'num_ctx' => (int) env('OLLAMA_NUM_CTX', 8192),
        // Sampling temperature: lower sticks to the likeliest answer, which means
        // fewer invented details. Leave OLLAMA_TEMPERATURE empty to use the model's
        // own default (thinking models such as Qwen3 can loop when set too low).
        'temperature' => is_numeric(env('OLLAMA_TEMPERATURE', 0.3)) ? (float) env('OLLAMA_TEMPERATURE', 0.3) : null,
        // Seconds to wait for a connection to the Ollama server.
        'connect_timeout' => (int) env('OLLAMA_CONNECT_TIMEOUT', 5),
        // Seconds to wait for the next piece of a reply before giving up. Generous,
        // because loading a large model into memory can take a while.
        'read_timeout' => (int) env('OLLAMA_READ_TIMEOUT', 300),
        // Seconds to wait for the list of models.
        'list_timeout' => (int) env('OLLAMA_LIST_TIMEOUT', 10),
    ],

];
