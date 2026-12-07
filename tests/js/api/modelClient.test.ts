import { describe, expect, it, vi } from 'vitest';
import { createModelClient } from '../../../resources/js/api/modelClient';

function clientReturning(response: Response) {
    const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(response));
    return { fetch, client: createModelClient({ endpoint: '/api/models', fetch }) };
}

describe('createModelClient', () => {
    it('lists the model names', async () => {
        const { client, fetch } = clientReturning(Response.json({ models: ['a:1b', 'b:2b'] }));

        await expect(client.list()).resolves.toEqual(['a:1b', 'b:2b']);
        expect(fetch).toHaveBeenCalledWith('/api/models', expect.anything());
    });

    it('skips entries that are not names', async () => {
        const { client } = clientReturning(Response.json({ models: ['a:1b', 42, null] }));

        await expect(client.list()).resolves.toEqual(['a:1b']);
    });

    it('uses the server message when the list is unavailable', async () => {
        const { client } = clientReturning(
            Response.json({ message: 'Could not reach the model server.' }, { status: 503 }),
        );

        await expect(client.list()).rejects.toThrow('Could not reach the model server.');
    });

    it('reports an error status without a message', async () => {
        const { client } = clientReturning(new Response('oops', { status: 500 }));

        await expect(client.list()).rejects.toThrow('Server error (500)');
    });

    it('rejects an invalid answer', async () => {
        const { client } = clientReturning(Response.json({ unexpected: true }));

        await expect(client.list()).rejects.toThrow('Received an invalid model list from the server.');
    });
});
