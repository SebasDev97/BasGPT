<?php

namespace App\Chat;

/**
 * A language model that answers a conversation as a stream of events.
 */
interface ChatModel
{
    /**
     * Stream the reply to the conversation.
     *
     * The stream always ends with exactly one terminal event (done or error);
     * implementations report failures as an error event instead of throwing.
     *
     * @param  list<ChatMessage>  $messages
     * @param  string  $model  The model to answer with, e.g. "qwen3.5:9b".
     * @return iterable<ChatEvent>
     */
    public function stream(array $messages, string $model): iterable;
}
