<?php

namespace App\Chat;

/**
 * One message in a conversation.
 */
final readonly class ChatMessage
{
    public function __construct(
        public Role $role,
        public string $content,
    ) {}

    /**
     * @return array{role: string, content: string}
     */
    public function toArray(): array
    {
        return ['role' => $this->role->value, 'content' => $this->content];
    }
}
