<?php

namespace App\Chat;

enum ChatEventType: string
{
    case Thinking = 'thinking';
    case Content = 'content';
    case Done = 'done';
    case Error = 'error';
}
