<?php

namespace App\Chat;

/**
 * One event of a streamed reply, as sent to the browser.
 *
 * The wire format is one JSON object per line:
 * {"thinking": "..."} and {"content": "..."} chunks, then exactly one
 * terminal event: {"done": true} or {"error": "..."}.
 */
final readonly class ChatEvent
{
    private function __construct(
        private string $key,
        private string|bool $value,
    ) {}

    /**
     * A piece of the model's reasoning (thinking models only).
     */
    public static function thinking(string $text): self
    {
        return new self('thinking', $text);
    }

    /**
     * A piece of the answer.
     */
    public static function content(string $text): self
    {
        return new self('content', $text);
    }

    /**
     * The reply is complete.
     */
    public static function done(): self
    {
        return new self('done', true);
    }

    /**
     * The reply failed; no more events follow.
     */
    public static function error(string $message): self
    {
        return new self('error', $message);
    }

    /**
     * Whether this event ends the stream.
     */
    public function isTerminal(): bool
    {
        return in_array($this->key, ['done', 'error'], true);
    }

    /**
     * @return array<string, string|bool>
     */
    public function toArray(): array
    {
        return [$this->key => $this->value];
    }
}
