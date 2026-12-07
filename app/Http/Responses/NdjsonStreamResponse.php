<?php

namespace App\Http\Responses;

use App\Chat\ChatEvent;
use Closure;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Streams chat events to the browser as newline-delimited JSON.
 */
final class NdjsonStreamResponse
{
    /**
     * @param  Closure(): iterable<ChatEvent>  $events  Called once the response starts sending,
     *                                                  so an abandoned stream is freed (and closed) right away.
     */
    public static function from(Closure $events): StreamedResponse
    {
        return new StreamedResponse(function () use ($events): void {
            foreach ($events() as $event) {
                echo json_encode($event->toArray())."\n";

                if (ob_get_level() > 0) {
                    ob_flush();
                }
                flush();

                if (connection_aborted()) {
                    break;
                }
            }
        }, 200, [
            'Content-Type' => 'application/x-ndjson',
            'Cache-Control' => 'no-cache',
            'X-Accel-Buffering' => 'no',
        ]);
    }
}
