<?php

namespace App\Chat;

use Generator;
use Psr\Http\Message\StreamInterface;

/**
 * Splits a stream of newline-delimited JSON into its non-empty lines.
 */
final class NdjsonLineReader
{
    public function __construct(
        private readonly int $chunkSize = 8192,
    ) {}

    /**
     * Yield each non-empty, trimmed line as soon as it is complete. A last
     * line without a trailing newline is yielded at the end of the stream.
     *
     * @return Generator<int, string>
     */
    public function lines(StreamInterface $stream): Generator
    {
        $buffer = '';

        while (! $stream->eof()) {
            $buffer .= $stream->read($this->chunkSize);

            while (($newline = strpos($buffer, "\n")) !== false) {
                $line = trim(substr($buffer, 0, $newline));
                $buffer = substr($buffer, $newline + 1);

                if ($line !== '') {
                    yield $line;
                }
            }
        }

        if (trim($buffer) !== '') {
            yield trim($buffer);
        }
    }
}
