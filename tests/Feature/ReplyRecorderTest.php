<?php

namespace Tests\Feature;

use App\Chat\ChatEvent;
use App\Chat\ExchangeStatus;
use App\Chat\ReplyRecorder;
use App\Models\Exchange;
use Generator;
use Illuminate\Foundation\Testing\RefreshDatabase;
use RuntimeException;
use Tests\TestCase;

class ReplyRecorderTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_reply_abandoned_midway_is_saved_as_stopped_with_what_arrived(): void
    {
        $exchange = Exchange::factory()->streaming()->create();
        $recording = (new ReplyRecorder)->record($exchange, $this->events([
            ChatEvent::thinking('Hmm.'),
            ChatEvent::content('Part'),
            ChatEvent::content(' two'),
            ChatEvent::done(),
        ]));

        // The client reads two events, then disconnects.
        $recording->current();
        $recording->next();
        $recording->current();
        unset($recording);

        $exchange->refresh();
        $this->assertSame(ExchangeStatus::Stopped, $exchange->status);
        $this->assertSame('Hmm.', $exchange->thinking);
        $this->assertSame('Part', $exchange->content);
        $this->assertIsInt($exchange->thinking_ms);
    }

    public function test_a_reply_abandoned_while_thinking_still_records_the_thinking_time(): void
    {
        $exchange = Exchange::factory()->streaming()->create();
        $recording = (new ReplyRecorder)->record($exchange, $this->events([
            ChatEvent::thinking('Hmm.'),
            ChatEvent::content('Answer'),
        ]));

        $recording->current();
        unset($recording);

        $exchange->refresh();
        $this->assertSame('', $exchange->content);
        $this->assertIsInt($exchange->thinking_ms);
    }

    public function test_a_reply_without_thinking_has_no_thinking_time(): void
    {
        $exchange = Exchange::factory()->streaming()->create();

        iterator_to_array((new ReplyRecorder)->record($exchange, $this->events([
            ChatEvent::content('Answer'),
            ChatEvent::done(),
        ])));

        $exchange->refresh();
        $this->assertSame(ExchangeStatus::Done, $exchange->status);
        $this->assertNull($exchange->thinking_ms);
    }

    public function test_an_unexpected_exception_is_saved_as_failed_and_rethrown(): void
    {
        $exchange = Exchange::factory()->streaming()->create();
        $events = (function (): Generator {
            yield ChatEvent::content('Part');

            throw new RuntimeException('Database went away');
        })();

        try {
            iterator_to_array((new ReplyRecorder)->record($exchange, $events));
            $this->fail('The exception should have been rethrown.');
        } catch (RuntimeException $e) {
            $this->assertSame('Database went away', $e->getMessage());
        }

        $exchange->refresh();
        $this->assertSame(ExchangeStatus::Failed, $exchange->status);
        $this->assertSame('Part', $exchange->content);
        $this->assertSame('Something went wrong while generating the reply.', $exchange->error);
    }

    /**
     * @param  list<ChatEvent>  $events
     * @return Generator<int, ChatEvent>
     */
    private function events(array $events): Generator
    {
        yield from $events;
    }
}
