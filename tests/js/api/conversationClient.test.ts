import { describe, expect, it, vi } from 'vitest';
import {
    createConversationClient,
    type ServerExchange,
    toExchange,
} from '../../../resources/js/api/conversationClient';

function clientReturning(response: Response) {
    const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(response));
    return { fetch, client: createConversationClient({ endpoint: '/api/conversations', fetch }) };
}

const serverExchange = (fields: Partial<ServerExchange> = {}): ServerExchange => ({
    id: 7,
    prompt: 'Hi',
    model: 'qwen3.5:9b',
    status: 'done',
    content: 'Hello',
    thinking: '',
    thinking_ms: null,
    error: null,
    created_at: '2026-12-07T12:00:00Z',
    ...fields,
});

describe('createConversationClient', () => {
    it('lists conversations', async () => {
        const { client } = clientReturning(
            Response.json({ data: [{ id: 'a', title: 'Rust files', updated_at: '2026-12-07T12:00:00Z' }] }),
        );

        await expect(client.list()).resolves.toEqual([
            { id: 'a', title: 'Rust files', updatedAt: '2026-12-07T12:00:00Z' },
        ]);
    });

    it('creates a conversation', async () => {
        const { client, fetch } = clientReturning(
            Response.json({ data: { id: 'a', title: null, updated_at: '2026-12-07T12:00:00Z' } }, { status: 201 }),
        );

        await expect(client.create()).resolves.toEqual({ id: 'a', title: null, updatedAt: '2026-12-07T12:00:00Z' });
        expect(fetch).toHaveBeenCalledWith('/api/conversations', expect.objectContaining({ method: 'POST' }));
    });

    it('gets a conversation with its exchanges', async () => {
        const { client, fetch } = clientReturning(
            Response.json({
                data: { id: 'a', title: 'Hi', updated_at: '2026-12-07T12:00:00Z', exchanges: [serverExchange()] },
            }),
        );

        const conversation = await client.get('a');

        expect(fetch).toHaveBeenCalledWith('/api/conversations/a', expect.anything());
        expect(conversation.exchanges.map((e) => e.reply.content)).toEqual(['Hello']);
    });

    it('deletes a conversation, and accepts one that is already gone', async () => {
        const { client, fetch } = clientReturning(new Response(null, { status: 204 }));
        await client.remove('a');
        expect(fetch).toHaveBeenCalledWith('/api/conversations/a', expect.objectContaining({ method: 'DELETE' }));

        await expect(clientReturning(new Response('', { status: 404 })).client.remove('a')).resolves.toBeUndefined();
    });

    it('reports a failed request', async () => {
        const { client } = clientReturning(new Response('', { status: 500 }));

        await expect(client.list()).rejects.toThrow('Server error (500)');
    });
});

describe('toExchange', () => {
    it('maps a finished reply', () => {
        expect(toExchange(serverExchange())).toEqual({
            id: '7',
            prompt: 'Hi',
            model: 'qwen3.5:9b',
            reply: {
                content: 'Hello',
                thinking: '',
                thinkStart: null,
                thinkEnd: null,
                stopped: false,
                error: null,
            },
        });
    });

    it('rebuilds the thinking timer from the saved duration', () => {
        const { reply } = toExchange(serverExchange({ thinking: 'Hmm', thinking_ms: 2500 }));

        expect(reply.thinkEnd! - reply.thinkStart!).toBe(2500);
    });

    it('shows a stopped reply, and one cut off while streaming, as stopped', () => {
        expect(toExchange(serverExchange({ status: 'stopped' })).reply.stopped).toBe(true);
        expect(toExchange(serverExchange({ status: 'streaming' })).reply.stopped).toBe(true);
    });

    it('keeps the error of a failed reply', () => {
        expect(toExchange(serverExchange({ status: 'failed', error: 'boom' })).reply.error).toBe('boom');
    });
});
