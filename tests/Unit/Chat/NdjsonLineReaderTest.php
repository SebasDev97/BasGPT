<?php

namespace Tests\Unit\Chat;

use App\Chat\NdjsonLineReader;
use GuzzleHttp\Psr7\Utils;
use PHPUnit\Framework\TestCase;

class NdjsonLineReaderTest extends TestCase
{
    public function test_it_yields_each_non_empty_line(): void
    {
        $lines = $this->read("{\"a\":1}\n\n  \n{\"b\":2}\n");

        $this->assertSame(['{"a":1}', '{"b":2}'], $lines);
    }

    public function test_it_joins_lines_split_across_reads(): void
    {
        $lines = $this->read("{\"first\":true}\n{\"second\":true}\n", chunkSize: 3);

        $this->assertSame(['{"first":true}', '{"second":true}'], $lines);
    }

    public function test_it_yields_a_last_line_without_a_trailing_newline(): void
    {
        $lines = $this->read("{\"a\":1}\n{\"b\":2}");

        $this->assertSame(['{"a":1}', '{"b":2}'], $lines);
    }

    /**
     * @return list<string>
     */
    private function read(string $body, int $chunkSize = 8192): array
    {
        $reader = new NdjsonLineReader($chunkSize);

        return iterator_to_array($reader->lines(Utils::streamFor($body)), false);
    }
}
