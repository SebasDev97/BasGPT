<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Default System Prompt
    |--------------------------------------------------------------------------
    |
    | Path to the system prompt the chat starts with. It can be edited per
    | session in the UI; "Reset" returns to this text.
    |
    */

    'default_system_prompt_path' => env('CHAT_SYSTEM_PROMPT_PATH', resource_path('prompts/default-system.md')),

    /*
    |--------------------------------------------------------------------------
    | Request Limits
    |--------------------------------------------------------------------------
    |
    | Upper bounds for a single POST /api/chat request. Lengths are in
    | characters. total_length caps the whole conversation (system prompt
    | included) so one request cannot be tens of megabytes.
    |
    */

    'limits' => [
        'messages' => (int) env('CHAT_MAX_MESSAGES', 500),
        'message_length' => (int) env('CHAT_MAX_MESSAGE_LENGTH', 50000),
        'system_length' => (int) env('CHAT_MAX_SYSTEM_LENGTH', 10000),
        'total_length' => (int) env('CHAT_MAX_TOTAL_LENGTH', 200000),
    ],

    /*
    |--------------------------------------------------------------------------
    | Rate Limit
    |--------------------------------------------------------------------------
    |
    | Chat requests allowed per minute per IP address.
    |
    */

    'requests_per_minute' => (int) env('CHAT_REQUESTS_PER_MINUTE', 30),

];
