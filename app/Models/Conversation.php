<?php

namespace App\Models;

use App\Chat\ChatMessage;
use App\Chat\ExchangeStatus;
use App\Chat\Role;
use Database\Factories\ConversationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUlids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

#[Fillable(['title'])]
class Conversation extends Model
{
    /** @use HasFactory<ConversationFactory> */
    use HasFactory, HasUlids;

    /** Titles taken from the first prompt are cut to this many characters. */
    public const int TITLE_LENGTH = 60;

    /**
     * @return HasMany<Exchange, $this>
     */
    public function exchanges(): HasMany
    {
        return $this->hasMany(Exchange::class)->orderBy('id');
    }

    /**
     * Start a new exchange. The first prompt also titles an untitled conversation.
     */
    public function startExchange(string $prompt, string $model): Exchange
    {
        if ($this->title === null) {
            $this->update(['title' => Str::limit(Str::squish($prompt), self::TITLE_LENGTH)]);
        }

        return $this->exchanges()->create([
            'prompt' => $prompt,
            'model' => $model,
            'status' => ExchangeStatus::Streaming,
        ]);
    }

    /**
     * The earlier messages to send with a new prompt: every exchange whose reply
     * has text and finished or was stopped (a stopped reply is kept as far as it
     * got). Failed replies, empty ones and ones still streaming are left out.
     *
     * @return list<ChatMessage>
     */
    public function history(): array
    {
        $messages = [];

        foreach ($this->exchanges()->whereIn('status', [ExchangeStatus::Done, ExchangeStatus::Stopped])->get() as $exchange) {
            if (trim($exchange->content) === '') {
                continue;
            }

            $messages[] = new ChatMessage(Role::User, $exchange->prompt);
            $messages[] = new ChatMessage(Role::Assistant, $exchange->content);
        }

        return $messages;
    }
}
