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
    | Upper bounds for a single new prompt. Lengths are in characters.
    | total_length caps the whole conversation (system prompt included) so
    | one request cannot be tens of megabytes.
    |
    | The conversation is also kept within the model's context window
    | (services.ollama.num_ctx), minus reply_tokens for the reply. Ollama
    | silently drops the oldest messages of a conversation that does not
    | fit, and the model then guesses at what it can no longer see.
    | chars_per_token is a cautious estimate: about 4 for English prose,
    | closer to 3 for code.
    |
    */

    'limits' => [
        'message_length' => (int) env('CHAT_MAX_MESSAGE_LENGTH', 50000),
        'system_length' => (int) env('CHAT_MAX_SYSTEM_LENGTH', 10000),
        'total_length' => (int) env('CHAT_MAX_TOTAL_LENGTH', 200000),
    ],

    'reply_tokens' => (int) env('CHAT_REPLY_TOKENS', 2048),

    'chars_per_token' => 3,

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
