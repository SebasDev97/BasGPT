<?php

namespace App\Http\Requests;

use App\Chat\ChatMessage;
use App\Chat\Role;
use App\Models\Conversation;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;
use LogicException;

/**
 * A new prompt in a conversation. The conversation's earlier exchanges are the
 * history, so the client only sends the prompt.
 */
class StoreExchangeRequest extends FormRequest
{
    /** @var list<ChatMessage>|null */
    private ?array $history = null;

    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'prompt' => ['required', 'string', 'max:'.config()->integer('chat.limits.message_length')],
            // Not checked against the model list: the model server reports an unknown model itself.
            'model' => ['required', 'string', 'max:200'],
            'system' => ['nullable', 'string', 'max:'.config()->integer('chat.limits.system_length')],
        ];
    }

    /**
     * @return list<Closure(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                $totalLength = array_sum(array_map(
                    fn (ChatMessage $message): int => mb_strlen($message->content),
                    $this->chatMessages(),
                ));

                if ($totalLength <= $this->maxConversationLength()) {
                    return;
                }

                $validator->errors()->add('prompt', $this->history() === []
                    ? 'The prompt is too long for the model. Shorten it or the system prompt.'
                    : 'The conversation is too long. Start a new chat.');
            },
        ];
    }

    public function prompt(): string
    {
        return $this->safe()->string('prompt')->value();
    }

    public function requestedModel(): string
    {
        return $this->safe()->string('model')->value();
    }

    /**
     * Everything to send to the model: the system prompt, the conversation so
     * far, and the new prompt.
     *
     * @return list<ChatMessage>
     */
    public function chatMessages(): array
    {
        $system = $this->safe()->string('system')->value();

        return [
            ...(filled($system) ? [new ChatMessage(Role::System, $system)] : []),
            ...$this->history(),
            new ChatMessage(Role::User, $this->prompt()),
        ];
    }

    /**
     * The most characters the conversation may have: what fits in the model's
     * context window with room left for the reply, and never more than the
     * absolute cap. Past the window, Ollama silently drops the oldest messages.
     */
    private function maxConversationLength(): int
    {
        $promptTokens = max(0, config()->integer('services.ollama.num_ctx') - config()->integer('chat.reply_tokens'));

        return min(
            config()->integer('chat.limits.total_length'),
            $promptTokens * config()->integer('chat.chars_per_token'),
        );
    }

    /**
     * @return list<ChatMessage>
     */
    private function history(): array
    {
        return $this->history ??= $this->conversation()->history();
    }

    private function conversation(): Conversation
    {
        $conversation = $this->route('conversation');

        if (! $conversation instanceof Conversation) {
            throw new LogicException('StoreExchangeRequest needs a {conversation} route parameter.');
        }

        return $conversation;
    }
}
