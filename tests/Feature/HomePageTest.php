<?php

namespace Tests\Feature;

use Tests\TestCase;

class HomePageTest extends TestCase
{
    public function test_the_chat_page_passes_its_configuration_to_the_frontend(): void
    {
        $this->withoutVite();
        config(['services.ollama.model' => 'test-model:7b']);

        $response = $this->get(route('home'));

        $response->assertOk()
            ->assertSee('data-model="test-model:7b"', escape: false)
            ->assertSee('data-conversations-endpoint="'.route('conversations.index').'"', escape: false)
            ->assertSee('data-models-endpoint="'.route('models').'"', escape: false)
            ->assertSee('data-default-system-prompt="You are a concise technical assistant', escape: false);
    }
}
