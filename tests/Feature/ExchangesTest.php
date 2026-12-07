<?php

namespace Tests\Feature;

use App\Chat\ExchangeStatus;
use App\Models\Conversation;
use App\Models\Exchange;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use Symfony\Component\HttpFoundation\Response;
use Tests\TestCase;

class ExchangesTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.ollama.url' => 'http://ollama.test/',
            'services.ollama.num_ctx' => 4096,
            'services.ollama.temperature' => 0.2,
        ]);
    }

    public function test_it_streams_the_reply_and_saves_it(): void
    {
        $conversation = Conversation::factory()->create();
        $this->fakeOllama([
            ['message' => ['thinking' => 'Hmm.', 'content' => ''], 'done' => false],
            ['message' => ['content' => 'Hello'], 'done' => false],
            ['message' => ['content' => ' there'], 'done' => false],
            ['message' => ['content' => ''], 'done' => true],
        ]);

        $response = $this->ask($conversation, ['prompt' => 'Hi', 'model' => 'qwen3.5:9b']);

        $response->assertOk()->assertHeader('Content-Type', 'application/x-ndjson');
        $this->assertSame([
            ['thinking' => 'Hmm.'],
            ['content' => 'Hello'],
            ['content' => ' there'],
            ['done' => true],
        ], $this->events($response));

        $exchange = $conversation->exchanges()->sole();
        $this->assertSame('Hi', $exchange->prompt);
        $this->assertSame('qwen3.5:9b', $exchange->model);
        $this->assertSame(ExchangeStatus::Done, $exchange->status);
        $this->assertSame('Hello there', $exchange->content);
        $this->assertSame('Hmm.', $exchange->thinking);
        $this->assertIsInt($exchange->thinking_ms);
        $this->assertNull($exchange->error);
    }

    public function test_it_sends_the_system_prompt_and_the_usable_history_to_the_model(): void
    {
        $conversation = Conversation::factory()->create();
        Exchange::factory()->for($conversation)->create(['prompt' => 'One', 'content' => 'Reply one']);
        Exchange::factory()->for($conversation)->failed()->create(['prompt' => 'Failed']);
        Exchange::factory()->for($conversation)->create(['prompt' => 'Empty', 'content' => '   ']);
        Exchange::factory()->for($conversation)->streaming()->create(['prompt' => 'Crashed']);
        Exchange::factory()->for($conversation)->stopped()->create(['prompt' => 'Two', 'content' => 'Half']);
        $this->fakeOllama([['message' => ['content' => 'ok'], 'done' => true]]);

        $this->ask($conversation, ['prompt' => 'Three', 'model' => 'qwen3.5:9b', 'system' => 'Be brief.']);

        Http::assertSent(fn (Request $request): bool => $request->url() === 'http://ollama.test/api/chat'
            && $request['model'] === 'qwen3.5:9b'
            && $request['options'] === ['num_ctx' => 4096, 'temperature' => 0.2]
            && $request['messages'] === [
                ['role' => 'system', 'content' => 'Be brief.'],
                ['role' => 'user', 'content' => 'One'],
                ['role' => 'assistant', 'content' => 'Reply one'],
                ['role' => 'user', 'content' => 'Two'],
                ['role' => 'assistant', 'content' => 'Half'],
                ['role' => 'user', 'content' => 'Three'],
            ]);
    }

    public function test_the_first_prompt_titles_the_conversation(): void
    {
        $conversation = Conversation::factory()->untitled()->create();
        $this->fakeOllama([['message' => ['content' => 'ok'], 'done' => true]]);

        $this->ask($conversation, ['prompt' => "How do I\n  read a file\tin Rust?", 'model' => 'm']);

        $this->assertSame('How do I read a file in Rust?', $conversation->fresh()?->title);
    }

    public function test_a_long_first_prompt_is_cut_for_the_title(): void
    {
        $conversation = Conversation::factory()->untitled()->create();
        $this->fakeOllama([['message' => ['content' => 'ok'], 'done' => true]]);

        $this->ask($conversation, ['prompt' => str_repeat('a', 100), 'model' => 'm']);

        $this->assertSame(str_repeat('a', Conversation::TITLE_LENGTH).'...', $conversation->fresh()?->title);
    }

    public function test_a_later_prompt_keeps_the_title(): void
    {
        $conversation = Conversation::factory()->create(['title' => 'Rust files']);
        $this->fakeOllama([['message' => ['content' => 'ok'], 'done' => true]]);

        $this->ask($conversation, ['prompt' => 'Something else', 'model' => 'm']);

        $this->assertSame('Rust files', $conversation->fresh()?->title);
    }

    public function test_a_new_exchange_marks_the_conversation_as_active(): void
    {
        $conversation = Conversation::factory()->create(['updated_at' => now()->subDay()]);
        $this->fakeOllama([['message' => ['content' => 'ok'], 'done' => true]]);

        $this->ask($conversation, ['prompt' => 'Hi', 'model' => 'm']);

        $this->assertTrue($conversation->fresh()?->updated_at?->isToday());
    }

    public function test_it_saves_an_error_from_the_model_server(): void
    {
        $conversation = Conversation::factory()->create();
        $this->fakeOllama([
            ['message' => ['content' => 'Par'], 'done' => false],
            ['error' => 'model ran out of memory'],
        ]);

        $response = $this->ask($conversation, ['prompt' => 'Hi', 'model' => 'm']);

        $this->assertSame([['content' => 'Par'], ['error' => 'model ran out of memory']], $this->events($response));
        $exchange = $conversation->exchanges()->sole();
        $this->assertSame(ExchangeStatus::Failed, $exchange->status);
        $this->assertSame('Par', $exchange->content);
        $this->assertSame('model ran out of memory', $exchange->error);
    }

    public function test_it_saves_an_unreachable_server_as_failed(): void
    {
        $conversation = Conversation::factory()->create();
        Http::fake(['*' => Http::failedConnection('cURL error 7: Failed to connect to ollama.test')]);

        $response = $this->ask($conversation, ['prompt' => 'Hi', 'model' => 'm']);

        $this->assertSame([['error' => 'Could not reach the model server.']], $this->events($response));
        $exchange = $conversation->exchanges()->sole();
        $this->assertSame(ExchangeStatus::Failed, $exchange->status);
        $this->assertSame('Could not reach the model server.', $exchange->error);
    }

    public function test_it_saves_a_reply_that_ends_without_done_as_failed(): void
    {
        $conversation = Conversation::factory()->create();
        $this->fakeOllama([['message' => ['content' => 'Cut'], 'done' => false]]);

        $response = $this->ask($conversation, ['prompt' => 'Hi', 'model' => 'm']);

        $this->assertSame([
            ['content' => 'Cut'],
            ['error' => 'The model server ended the reply unexpectedly.'],
        ], $this->events($response));
        $this->assertSame(ExchangeStatus::Failed, $conversation->exchanges()->sole()->status);
    }

    public function test_it_saves_an_invalid_answer_from_the_model_server_as_failed(): void
    {
        $conversation = Conversation::factory()->create();
        Http::fake(['*' => Http::response("{\"message\":{\"content\":\"A\"},\"done\":false}\nnot json\n")]);

        $response = $this->ask($conversation, ['prompt' => 'Hi', 'model' => 'm']);

        $this->assertSame([
            ['content' => 'A'],
            ['error' => 'The model server sent an invalid response.'],
        ], $this->events($response));
        $this->assertSame('The model server sent an invalid response.', $conversation->exchanges()->sole()->error);
    }

    public function test_it_requires_a_prompt_and_a_model(): void
    {
        $conversation = Conversation::factory()->create();
        Http::fake();

        $this->ask($conversation, [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['prompt', 'model']);

        Http::assertNothingSent();
        $this->assertDatabaseEmpty('exchanges');
    }

    public function test_it_counts_the_history_towards_the_length_limit(): void
    {
        config(['chat.limits.total_length' => 20]);
        $conversation = Conversation::factory()->create();
        Exchange::factory()->for($conversation)->create(['prompt' => 'Earlier', 'content' => 'A long earlier reply']);
        Http::fake();

        $this->ask($conversation, ['prompt' => 'Short', 'model' => 'm'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['prompt' => 'The conversation is too long. Start a new chat.']);

        Http::assertNothingSent();
    }

    public function test_it_leaves_the_temperature_to_the_model_when_none_is_set(): void
    {
        config(['services.ollama.temperature' => null]);
        $this->fakeOllama([['message' => ['content' => 'ok'], 'done' => true]]);

        $this->ask(Conversation::factory()->create(), ['prompt' => 'Hi', 'model' => 'm'])->assertOk();

        Http::assertSent(fn (Request $request): bool => $request['options'] === ['num_ctx' => 4096]);
    }

    public function test_it_keeps_the_conversation_within_the_context_window(): void
    {
        // 4096 - 4000 = 96 tokens for the conversation: 288 characters.
        config(['chat.reply_tokens' => 4000, 'chat.chars_per_token' => 3]);
        $conversation = Conversation::factory()->create();
        Exchange::factory()->for($conversation)->create(['prompt' => 'Earlier', 'content' => str_repeat('x', 280)]);
        Http::fake();

        $this->ask($conversation, ['prompt' => 'Short', 'model' => 'm'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['prompt' => 'The conversation is too long. Start a new chat.']);

        Http::assertNothingSent();
    }

    public function test_it_rejects_a_first_prompt_that_does_not_fit_the_context_window(): void
    {
        config(['chat.reply_tokens' => 4000, 'chat.chars_per_token' => 3]);
        Http::fake();

        $this->ask(Conversation::factory()->create(), ['prompt' => str_repeat('x', 289), 'model' => 'm'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['prompt' => 'The prompt is too long for the model. Shorten it or the system prompt.']);

        Http::assertNothingSent();
    }

    public function test_it_accepts_a_conversation_that_exactly_fits_the_context_window(): void
    {
        config(['chat.reply_tokens' => 4000, 'chat.chars_per_token' => 3]);
        $this->fakeOllama([['message' => ['content' => 'ok'], 'done' => true]]);

        $this->ask(Conversation::factory()->create(), ['prompt' => str_repeat('x', 288), 'model' => 'm'])->assertOk();
    }

    public function test_it_returns_not_found_for_an_unknown_conversation(): void
    {
        $this->postJson(route('conversations.exchanges.store', '01JZZZZZZZZZZZZZZZZZZZZZZZ'), [
            'prompt' => 'Hi',
            'model' => 'm',
        ])->assertNotFound();
    }

    /**
     * Post a prompt and read the whole stream, so the reply is saved.
     *
     * @param  array<string, mixed>  $payload
     * @return TestResponse<Response>
     */
    private function ask(Conversation $conversation, array $payload): TestResponse
    {
        $response = $this->postJson(route('conversations.exchanges.store', $conversation), $payload);

        if ($response->isOk()) {
            $response->streamedContent();
        }

        return $response;
    }

    /**
     * @param  list<array<string, mixed>>  $chunks
     */
    private function fakeOllama(array $chunks): void
    {
        $body = implode('', array_map(fn (array $chunk): string => json_encode($chunk)."\n", $chunks));

        Http::fake(['*' => Http::response($body)]);
    }

    /**
     * @param  TestResponse<Response>  $response
     * @return list<array<mixed>>
     */
    private function events(TestResponse $response): array
    {
        $lines = array_filter(explode("\n", $response->streamedContent()));

        return array_values(array_map(function (string $line): array {
            $event = json_decode($line, true, flags: JSON_THROW_ON_ERROR);
            $this->assertIsArray($event);

            return $event;
        }, $lines));
    }
}
