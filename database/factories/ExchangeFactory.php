<?php

namespace Database\Factories;

use App\Chat\ExchangeStatus;
use App\Models\Conversation;
use App\Models\Exchange;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Exchange>
 */
class ExchangeFactory extends Factory
{
    /**
     * Define the model's default state: a finished reply.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'conversation_id' => Conversation::factory(),
            'prompt' => fake()->sentence(),
            'model' => 'test-model',
            'status' => ExchangeStatus::Done,
            'content' => fake()->paragraph(),
            'thinking' => '',
            'thinking_ms' => null,
            'error' => null,
        ];
    }

    /**
     * A reply that came from a thinking model.
     */
    public function withThinking(): static
    {
        return $this->state([
            'thinking' => fake()->sentence(),
            'thinking_ms' => fake()->numberBetween(500, 20000),
        ]);
    }

    /**
     * A reply the user stopped.
     */
    public function stopped(): static
    {
        return $this->state(['status' => ExchangeStatus::Stopped]);
    }

    /**
     * A reply that failed before any text arrived.
     */
    public function failed(): static
    {
        return $this->state([
            'status' => ExchangeStatus::Failed,
            'content' => '',
            'error' => 'Could not reach the model server.',
        ]);
    }

    /**
     * A reply that is still being generated.
     */
    public function streaming(): static
    {
        return $this->state(['status' => ExchangeStatus::Streaming, 'content' => '']);
    }
}
