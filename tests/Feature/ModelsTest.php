<?php

namespace Tests\Feature;

use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ModelsTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        config(['services.ollama.url' => 'http://ollama.test/']);
    }

    public function test_it_lists_the_pulled_models_sorted_by_name(): void
    {
        Http::fake(['*' => Http::response(['models' => [
            ['name' => 'qwen3.5:9b', 'size' => 1],
            ['name' => 'devstral-small-2:24b', 'size' => 2],
        ]])]);

        $this->getJson(route('models'))
            ->assertOk()
            ->assertExactJson(['models' => ['devstral-small-2:24b', 'qwen3.5:9b']]);

        Http::assertSent(fn (Request $request): bool => $request->method() === 'GET'
            && $request->url() === 'http://ollama.test/api/tags');
    }

    public function test_it_skips_entries_without_a_name(): void
    {
        Http::fake(['*' => Http::response(['models' => [['size' => 1], 'junk', ['name' => 'llama3:latest']]])]);

        $this->getJson(route('models'))->assertOk()->assertExactJson(['models' => ['llama3:latest']]);
    }

    public function test_it_reports_an_unreachable_server_without_leaking_details(): void
    {
        Http::fake(['*' => Http::failedConnection('cURL error 7: Failed to connect to ollama.test')]);

        $this->getJson(route('models'))
            ->assertServiceUnavailable()
            ->assertExactJson(['message' => 'Could not reach the model server.']);
    }

    public function test_it_reports_an_invalid_answer_from_the_server(): void
    {
        Http::fake(['*' => Http::response(['unexpected' => true])]);

        $this->getJson(route('models'))->assertServiceUnavailable();
    }

    public function test_it_reports_an_error_status_from_the_server(): void
    {
        Http::fake(['*' => Http::response('oops', 500)]);

        $this->getJson(route('models'))->assertServiceUnavailable();
    }
}
