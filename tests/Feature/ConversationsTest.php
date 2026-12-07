<?php

namespace Tests\Feature;

use App\Models\Conversation;
use App\Models\Exchange;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ConversationsTest extends TestCase
{
    use RefreshDatabase;

    public function test_it_starts_an_untitled_conversation(): void
    {
        $response = $this->postJson(route('conversations.store'));

        $response->assertCreated()->assertJsonPath('data.title', null);
        $this->assertTrue(Conversation::query()->whereKey($response->json('data.id'))->exists());
    }

    public function test_it_lists_conversations_most_recently_active_first(): void
    {
        $older = Conversation::factory()->create(['updated_at' => now()->subDay()]);
        $newer = Conversation::factory()->create(['updated_at' => now()]);

        $this->getJson(route('conversations.index'))
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', $newer->id)
            ->assertJsonPath('data.1.id', $older->id)
            ->assertJsonMissingPath('data.0.exchanges');
    }

    public function test_it_shows_a_conversation_with_its_exchanges_in_order(): void
    {
        $conversation = Conversation::factory()->create();
        $first = Exchange::factory()->for($conversation)->withThinking()->create();
        $second = Exchange::factory()->for($conversation)->failed()->create();

        $this->getJson(route('conversations.show', $conversation))
            ->assertOk()
            ->assertJsonPath('data.id', $conversation->id)
            ->assertJsonPath('data.exchanges.0.id', $first->id)
            ->assertJsonPath('data.exchanges.0.status', 'done')
            ->assertJsonPath('data.exchanges.0.thinking', $first->thinking)
            ->assertJsonPath('data.exchanges.0.thinking_ms', $first->thinking_ms)
            ->assertJsonPath('data.exchanges.1.id', $second->id)
            ->assertJsonPath('data.exchanges.1.status', 'failed')
            ->assertJsonPath('data.exchanges.1.error', 'Could not reach the model server.');
    }

    public function test_it_deletes_a_conversation_with_its_exchanges(): void
    {
        $conversation = Conversation::factory()->has(Exchange::factory()->count(2))->create();

        $this->deleteJson(route('conversations.destroy', $conversation))->assertNoContent();

        $this->assertModelMissing($conversation);
        $this->assertDatabaseEmpty('exchanges');
    }

    public function test_it_returns_not_found_for_an_unknown_conversation(): void
    {
        $this->getJson(route('conversations.show', '01JZZZZZZZZZZZZZZZZZZZZZZZ'))->assertNotFound();
    }
}
