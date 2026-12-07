<?php

namespace App\Chat;

use App\Models\Exchange;
use Generator;
use Throwable;

/**
 * Saves a streamed reply on its exchange.
 */
final class ReplyRecorder
{
    /**
     * Pass the events through unchanged and save the reply once the stream
     * ends. If the consumer stops early (the client aborted), the exchange is
     * saved as stopped with what arrived until then.
     *
     * Each event is recorded before it is passed on, so nothing the client has
     * seen is missing from what is saved.
     *
     * @param  iterable<ChatEvent>  $events
     * @return Generator<int, ChatEvent>
     */
    public function record(Exchange $exchange, iterable $events): Generator
    {
        $content = '';
        $thinking = '';
        $thinkingStartedAt = null;
        $thinkingMs = null;
        $status = ExchangeStatus::Stopped;
        $error = null;

        try {
            foreach ($events as $event) {
                switch ($event->type) {
                    case ChatEventType::Thinking:
                        $thinking .= $event->text;
                        $thinkingStartedAt ??= hrtime(true);
                        break;
                    case ChatEventType::Content:
                        $content .= $event->text;
                        if ($thinkingStartedAt !== null) {
                            $thinkingMs ??= self::millisecondsSince($thinkingStartedAt);
                        }
                        break;
                    case ChatEventType::Done:
                        $status = ExchangeStatus::Done;
                        break;
                    case ChatEventType::Error:
                        $status = ExchangeStatus::Failed;
                        $error = $event->text;
                        break;
                }

                yield $event;
            }
        } catch (Throwable $e) {
            $status = ExchangeStatus::Failed;
            $error = 'Something went wrong while generating the reply.';

            throw $e;
        } finally {
            if ($thinkingStartedAt !== null) {
                $thinkingMs ??= self::millisecondsSince($thinkingStartedAt);
            }

            $exchange->update([
                'status' => $status,
                'content' => $content,
                'thinking' => $thinking,
                'thinking_ms' => $thinkingMs,
                'error' => $error,
            ]);
        }
    }

    private static function millisecondsSince(int|float $startedAt): int
    {
        return intdiv((int) (hrtime(true) - $startedAt), 1_000_000);
    }
}
