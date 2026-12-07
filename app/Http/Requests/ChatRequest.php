<?php

namespace App\Http\Requests;

use App\Chat\ChatMessage;
use App\Chat\Role;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class ChatRequest extends FormRequest
{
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
            'messages' => ['required', 'array', 'min:1', 'max:'.config('chat.limits.messages')],
            'messages.*.role' => ['required', Rule::enum(Role::class)->only([Role::User, Role::Assistant])],
            'messages.*.content' => ['required', 'string', 'max:'.config('chat.limits.message_length')],
            'system' => ['nullable', 'string', 'max:'.config('chat.limits.system_length')],
            // Not checked against the model list: the model server reports an unknown model itself.
            'model' => ['nullable', 'string', 'max:200'],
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

                $messages = $this->input('messages');

                if (last($messages)['role'] !== Role::User->value) {
                    $validator->errors()->add('messages', 'The last message must be from the user.');
                }

                $totalLength = mb_strlen((string) $this->input('system'))
                    + array_sum(array_map(fn (array $message): int => mb_strlen($message['content']), $messages));

                if ($totalLength > config('chat.limits.total_length')) {
                    $validator->errors()->add('messages', 'The conversation is too long. Start a new chat.');
                }
            },
        ];
    }

    /**
     * The model the user picked, or null for the default.
     */
    public function requestedModel(): ?string
    {
        $model = $this->validated('model');

        return filled($model) ? $model : null;
    }

    /**
     * The conversation to send to the model, with the system prompt first.
     *
     * @return list<ChatMessage>
     */
    public function chatMessages(): array
    {
        $messages = array_values(array_map(
            fn (array $message): ChatMessage => new ChatMessage(Role::from($message['role']), $message['content']),
            $this->validated('messages'),
        ));

        if (filled($this->validated('system'))) {
            array_unshift($messages, new ChatMessage(Role::System, $this->validated('system')));
        }

        return $messages;
    }
}
