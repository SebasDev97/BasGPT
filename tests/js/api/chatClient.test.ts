import { describe, expect, it, vi } from 'vitest';
import { createChatClient, readNdjson } from '../../../resources/js/api/chatClient';

function streamOf(...parts: string[]): ReadableStream<Uint8Array> {
    return new ReadableStream({
        start(controller) {
            for (const part of parts) controller.enqueue(new TextEncoder().encode(part));
            controller.close();
        },
    });
}

async function collect<T>(iterable: AsyncIterable<T>): Promise<T[]> {
    const items: T[] = [];
    for await (const item of iterable) items.push(item);
    return items;
}

const REQUEST = { conversationId: 'c1', prompt: 'Hi', model: 'm' };

function clientReturning(response: Response) {
    const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(response));
    return { fetch, client: createChatClient({ endpoint: '/api/conversations', fetch }) };
}

describe('readNdjson', () => {
    it('joins lines split across chunks and skips blank lines', async () => {
        expect(await collect(readNdjson(streamOf('{"content":', '"a"}\n\n{"done"', ':true}\n')))).toEqual([
            { content: 'a' },
            { done: true },
        ]);
    });

    it('yields a last line without a trailing newline', async () => {
        expect(await collect(readNdjson(streamOf('{"content":"a"}\n{"done":true}')))).toEqual([
            { content: 'a' },
            { done: true },
        ]);
    });

    it('rejects invalid JSON with a readable message', async () => {
        await expect(collect(readNdjson(streamOf('nope\n')))).rejects.toThrow(
            'Received an invalid response from the server.',
        );
    });
});

describe('createChatClient', () => {
    it('posts the prompt to the conversation and yields events until done', async () => {
        const { client, fetch } = clientReturning(
            new Response(streamOf('{"thinking":"Hmm"}\n{"content":"Hi"}\n{"done":true}\n')),
        );
        const signal = new AbortController().signal;

        const events = await collect(
            client.stream({ conversationId: 'c1', prompt: 'Hello', model: 'qwen3.5:9b', system: 'Be brief.', signal }),
        );

        expect(events).toEqual([{ thinking: 'Hmm' }, { content: 'Hi' }]);
        expect(fetch).toHaveBeenCalledWith(
            '/api/conversations/c1/exchanges',
            expect.objectContaining({ method: 'POST', signal }),
        );
        expect(JSON.parse(fetch.mock.calls[0]?.[1]?.body as string)).toEqual({
            prompt: 'Hello',
            model: 'qwen3.5:9b',
            system: 'Be brief.',
        });
    });

    it('explains a conversation that no longer exists', async () => {
        const { client } = clientReturning(new Response('', { status: 404 }));

        await expect(collect(client.stream(REQUEST))).rejects.toThrow('This conversation no longer exists.');
    });

    it('throws the error event from the server', async () => {
        const { client } = clientReturning(new Response(streamOf('{"content":"Hi"}\n{"error":"out of memory"}\n')));

        await expect(collect(client.stream(REQUEST))).rejects.toThrow('out of memory');
    });

    it('throws when the connection closes before done', async () => {
        const { client } = clientReturning(new Response(streamOf('{"content":"Hi"}\n')));

        await expect(collect(client.stream(REQUEST))).rejects.toThrow('Connection closed before the reply finished.');
    });

    it('uses the validation message for a 422', async () => {
        const { client } = clientReturning(
            Response.json({ message: 'The conversation is too long.' }, { status: 422 }),
        );

        await expect(collect(client.stream(REQUEST))).rejects.toThrow('The conversation is too long.');
    });

    it('explains a rate limit', async () => {
        const { client } = clientReturning(new Response('', { status: 429 }));

        await expect(collect(client.stream(REQUEST))).rejects.toThrow('Too many requests');
    });

    it('reports other HTTP errors by status', async () => {
        const { client } = clientReturning(new Response('', { status: 500 }));

        await expect(collect(client.stream(REQUEST))).rejects.toThrow('Server error (500)');
    });
});
