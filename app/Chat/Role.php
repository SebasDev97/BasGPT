<?php

namespace App\Chat;

/**
 * Who wrote a message in a conversation.
 */
enum Role: string
{
    case System = 'system';
    case User = 'user';
    case Assistant = 'assistant';
}
