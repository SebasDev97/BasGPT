<?php

namespace App\Chat\Ollama;

use App\Chat\ChatEvent;
use App\Chat\ChatMessage;
use App\Chat\ChatModel;
use App\Chat\NdjsonLineReader;
use Generator;
use Illuminate\Http\Client\Factory as HttpFactory;
use JsonException;
use Psr\Http\Message\StreamInterface;
use Throwable;

/**
 * Streams replies from an Ollama server's /api/chat endpoint.
 */
final class OllamaChatModel implements ChatModel
{
    /**
     * @param  float|null  $temperature  Null leaves it to the model's own default.
     */
    public function __construct(
        private readonly HttpFactory $http,
        private readonly NdjsonLineReader $reader,
        private readonly string $baseUrl,
        private readonly int $contextSize,
        private readonly ?float $temperature,
        private readonly int $connectTimeout,
        private readonly int $readTimeout,
    ) {}

    /**
     * @param  list<ChatMessage>  $messages
     * @return Generator<int, ChatEvent>
     */
    public function stream(array $messages, string $model): Generator
    {
        try {
            $body = $this->open($messages, $model);
        } catch (Throwable $e) {
            report($e);
            yield ChatEvent::error('Could not reach the model server.');

            return;
        }

        // The finally block also runs when the consumer stops early (client
        // aborted), so Ollama stops generating too.
        try {
            foreach ($this->reader->lines($body) as $line) {
                foreach ($this->translate($this->decode($line)) as $event) {
                    yield $event;

                    if ($event->isTerminal()) {
                        return;
                    }
                }
            }

            yield ChatEvent::error('The model server ended the reply unexpectedly.');
        } catch (JsonException $e) {
            report($e);
            yield ChatEvent::error('The model server sent an invalid response.');
        } finally {
            $body->close();
        }
    }

    /**
     * Start the request and return the open response body.
     *
     * @param  list<ChatMessage>  $messages
     */
    private function open(array $messages, string $model): StreamInterface
    {
        return $this->http
            ->withOptions(['stream' => true, 'read_timeout' => $this->readTimeout])
            ->connectTimeout($this->connectTimeout)
            ->timeout(0)
            ->post($this->baseUrl.'/api/chat', [
                'model' => $model,
                'messages' => array_map(fn (ChatMessage $message): array => $message->toArray(), $messages),
                'stream' => true,
                'options' => $this->options(),
            ])
            ->throw()
            ->toPsrResponse()
            ->getBody();
    }

    /**
     * @return array{num_ctx: int, temperature?: float}
     */
    private function options(): array
    {
        $options = ['num_ctx' => $this->contextSize];

        if ($this->temperature !== null) {
            $options['temperature'] = $this->temperature;
        }

        return $options;
    }

    /**
     * @return array<mixed>
     *
     * @throws JsonException
     */
    private function decode(string $line): array
    {
        $chunk = json_decode($line, true, flags: JSON_THROW_ON_ERROR);

        if (! is_array($chunk)) {
            throw new JsonException("Expected a JSON object, got: {$line}");
        }

        return $chunk;
    }

    /**
     * Turn one Ollama chunk into the events it carries. Thinking models
     * stream their reasoning in a separate field before the answer.
     *
     * @param  array<mixed>  $chunk
     * @return list<ChatEvent>
     */
    private function translate(array $chunk): array
    {
        if (isset($chunk['error'])) {
            return [ChatEvent::error($this->stringField($chunk, 'error') ?: 'The model server reported an error.')];
        }

        $message = $chunk['message'] ?? null;
        $thinking = $this->stringField($message, 'thinking');
        $content = $this->stringField($message, 'content');
        $events = [];

        if ($thinking !== '') {
            $events[] = ChatEvent::thinking($thinking);
        }

        if ($content !== '') {
            $events[] = ChatEvent::content($content);
        }

        if ($chunk['done'] ?? false) {
            $events[] = ChatEvent::done();
        }

        return $events;
    }

    /**
     * Read a string field from a decoded JSON value, or '' when it is missing
     * or not a string.
     */
    private function stringField(mixed $data, string $key): string
    {
        if (! is_array($data) || ! isset($data[$key]) || ! is_string($data[$key])) {
            return '';
        }

        return $data[$key];
    }
}
