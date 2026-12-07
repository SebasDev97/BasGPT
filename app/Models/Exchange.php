<?php

namespace App\Models;

use App\Chat\ExchangeStatus;
use Database\Factories\ExchangeFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A prompt and the model's reply to it.
 */
#[Fillable(['prompt', 'model', 'status', 'content', 'thinking', 'thinking_ms', 'error'])]
class Exchange extends Model
{
    /** @use HasFactory<ExchangeFactory> */
    use HasFactory;

    /**
     * Saving an exchange marks its conversation as recently active.
     *
     * @var list<string>
     */
    protected $touches = ['conversation'];

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'content' => '',
        'thinking' => '',
    ];

    /**
     * @return BelongsTo<Conversation, $this>
     */
    public function conversation(): BelongsTo
    {
        return $this->belongsTo(Conversation::class);
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'status' => ExchangeStatus::class,
            'thinking_ms' => 'integer',
        ];
    }
}
