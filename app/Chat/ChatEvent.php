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
    /**
     * @param  string  $text  The chunk, or the error message; empty for done.
     */
    private function __construct(
        public ChatEventType $type,
        public string $text = '',
    ) {}

    /**
     * A piece of the model's reasoning (thinking models only).
     */
    public static function thinking(string $text): self
    {
        return new self(ChatEventType::Thinking, $text);
    }

    /**
     * A piece of the answer.
     */
    public static function content(string $text): self
    {
        return new self(ChatEventType::Content, $text);
    }

    /**
     * The reply is complete.
     */
    public static function done(): self
    {
        return new self(ChatEventType::Done);
    }

    /**
     * The reply failed; no more events follow.
     */
    public static function error(string $message): self
    {
        return new self(ChatEventType::Error, $message);
    }

    /**
     * Whether this event ends the stream.
     */
    public function isTerminal(): bool
    {
        return $this->type === ChatEventType::Done || $this->type === ChatEventType::Error;
    }

    /**
     * @return array<string, string|bool>
     */
    public function toArray(): array
    {
        return match ($this->type) {
            ChatEventType::Done => ['done' => true],
            default => [$this->type->value => $this->text],
        };
    }
}
