<?php

namespace Tests\Feature;

use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Testing\TestResponse;
use Symfony\Component\HttpFoundation\Response;
use Tests\TestCase;

class ChatTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.ollama.url' => 'http://ollama.test/',
            'services.ollama.model' => 'test-model',
            'services.ollama.num_ctx' => 4096,
        ]);
    }

    public function test_it_streams_thinking_and_content_then_done(): void
    {
        $this->fakeOllama([
            ['message' => ['thinking' => 'Hmm.', 'content' => ''], 'done' => false],
            ['message' => ['content' => 'Hello'], 'done' => false],
            ['message' => ['content' => ' there'], 'done' => false],
            ['message' => ['content' => ''], 'done' => true],
        ]);

        $response = $this->chat(['messages' => [['role' => 'user', 'content' => 'Hi']]]);

        $response->assertOk()->assertHeader('Content-Type', 'application/x-ndjson');
        $this->assertSame([
            ['thinking' => 'Hmm.'],
            ['content' => 'Hello'],
            ['content' => ' there'],
            ['done' => true],
        ], $this->events($response));
    }

    public function test_it_sends_the_system_prompt_first_and_uses_the_configured_model(): void
    {
        $this->fakeOllama([['message' => ['content' => 'ok'], 'done' => true]]);

        $response = $this->chat([
            'system' => 'Be brief.',
            'messages' => [
                ['role' => 'user', 'content' => 'One'],
                ['role' => 'assistant', 'content' => 'Two'],
                ['role' => 'user', 'content' => 'Three'],
            ],
        ]);
        $response->streamedContent();

        Http::assertSent(fn (Request $request): bool => $request->url() === 'http://ollama.test/api/chat'
            && $request['model'] === 'test-model'
            && $request['options'] === ['num_ctx' => 4096]
            && $request['messages'] === [
                ['role' => 'system', 'content' => 'Be brief.'],
                ['role' => 'user', 'content' => 'One'],
                ['role' => 'assistant', 'content' => 'Two'],
                ['role' => 'user', 'content' => 'Three'],
            ]);
    }

    public function test_it_uses_the_model_the_user_picked(): void
    {
        $this->fakeOllama([['message' => ['content' => 'ok'], 'done' => true]]);

        $this->chat([
            'model' => 'devstral-small-2:24b',
            'messages' => [['role' => 'user', 'content' => 'Hi']],
        ])->streamedContent();

        Http::assertSent(fn (Request $request): bool => $request['model'] === 'devstral-small-2:24b');
    }

    public function test_it_uses_the_configured_model_when_none_is_picked(): void
    {
        $this->fakeOllama([['message' => ['content' => 'ok'], 'done' => true]]);

        $this->chat([
            'model' => '',
            'messages' => [['role' => 'user', 'content' => 'Hi']],
        ])->streamedContent();

        Http::assertSent(fn (Request $request): bool => $request['model'] === 'test-model');
    }

    public function test_it_rejects_an_invalid_model_name(): void
    {
        Http::fake();

        $this->chat([
            'model' => str_repeat('x', 201),
            'messages' => [['role' => 'user', 'content' => 'Hi']],
        ])->assertUnprocessable()->assertJsonValidationErrors('model');
    }

    public function test_it_rejects_a_conversation_that_does_not_end_with_the_user(): void
    {
        Http::fake();

        $this->chat([
            'messages' => [
                ['role' => 'user', 'content' => 'Hi'],
                ['role' => 'assistant', 'content' => 'Hello'],
            ],
        ])->assertUnprocessable()->assertJsonValidationErrors(['messages' => 'The last message must be from the user.']);

        Http::assertNothingSent();
    }

    public function test_it_rejects_a_system_role_in_messages(): void
    {
        Http::fake();

        $this->chat(['messages' => [['role' => 'system', 'content' => 'Hi']]])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('messages.0.role');
    }

    public function test_it_rejects_a_conversation_over_the_total_length_limit(): void
    {
        Http::fake();
        config(['chat.limits.total_length' => 10]);

        $this->chat([
            'system' => 'Short.',
            'messages' => [['role' => 'user', 'content' => 'Still short']],
        ])->assertUnprocessable()->assertJsonValidationErrors(['messages' => 'The conversation is too long. Start a new chat.']);
    }

    public function test_it_reports_an_unreachable_server_without_leaking_details(): void
    {
        Http::fake(['*' => Http::failedConnection('cURL error 7: Failed to connect to ollama.test')]);

        $response = $this->chat(['messages' => [['role' => 'user', 'content' => 'Hi']]]);

        $this->assertSame([['error' => 'Could not reach the model server.']], $this->events($response));
    }

    public function test_it_passes_on_an_error_from_the_model_server(): void
    {
        $this->fakeOllama([
            ['message' => ['content' => 'Par'], 'done' => false],
            ['error' => 'model ran out of memory'],
        ]);

        $response = $this->chat(['messages' => [['role' => 'user', 'content' => 'Hi']]]);

        $this->assertSame([
            ['content' => 'Par'],
            ['error' => 'model ran out of memory'],
        ], $this->events($response));
    }

    public function test_it_reports_an_error_when_the_stream_ends_without_done(): void
    {
        $this->fakeOllama([['message' => ['content' => 'Cut'], 'done' => false]]);

        $response = $this->chat(['messages' => [['role' => 'user', 'content' => 'Hi']]]);

        $this->assertSame([
            ['content' => 'Cut'],
            ['error' => 'The model server ended the reply unexpectedly.'],
        ], $this->events($response));
    }

    public function test_it_reports_an_error_on_invalid_json(): void
    {
        Http::fake(['*' => Http::response("{\"message\":{\"content\":\"A\"},\"done\":false}\nnot json\n")]);

        $response = $this->chat(['messages' => [['role' => 'user', 'content' => 'Hi']]]);

        $this->assertSame([
            ['content' => 'A'],
            ['error' => 'The model server sent an invalid response.'],
        ], $this->events($response));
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
     * @param  array<string, mixed>  $payload
     * @return TestResponse<Response>
     */
    private function chat(array $payload): TestResponse
    {
        return $this->postJson(route('chat'), $payload);
    }

    /**
     * @param  TestResponse<Response>  $response
     * @return list<array<string, mixed>>
     */
    private function events(TestResponse $response): array
    {
        $lines = array_filter(explode("\n", $response->streamedContent()));

        return array_values(array_map(fn (string $line): array => json_decode($line, true), $lines));
    }
}
