import { vi } from 'vitest';
import type { Conversation, ConversationClient } from '../../../resources/js/api/conversationClient';
import type { Exchange } from '../../../resources/js/lib/conversation';

/**
 * An in-memory conversation client. Seed it with saved conversations; new
 * ones get ids c1, c2, ... The methods are spies, so tests can assert calls.
 */
export function fakeConversationClient(seed: Conversation[] = []) {
    const saved = new Map(seed.map((conversation) => [conversation.id, conversation]));
    let created = 0;

    const client = {
        list: vi.fn<ConversationClient['list']>(() =>
            Promise.resolve([...saved.values()].map(({ id, title, updatedAt }) => ({ id, title, updatedAt }))),
        ),
        create: vi.fn<ConversationClient['create']>(() => {
            const conversation = {
                id: `c${++created}`,
                title: null,
                updatedAt: new Date().toISOString(),
                exchanges: [],
            };
            saved.set(conversation.id, conversation);
            return Promise.resolve({ id: conversation.id, title: null, updatedAt: conversation.updatedAt });
        }),
        get: vi.fn<ConversationClient['get']>((id) => {
            const conversation = saved.get(id);
            return conversation
                ? Promise.resolve(conversation)
                : Promise.reject(new Error('This conversation no longer exists.'));
        }),
        remove: vi.fn<ConversationClient['remove']>((id) => {
            saved.delete(id);
            return Promise.resolve();
        }),
    } satisfies ConversationClient;

    return { client, saved };
}

/** A saved conversation with the given exchanges. */
export function savedConversation(id: string, title: string, exchanges: Exchange[] = []): Conversation {
    return { id, title, updatedAt: '2026-12-07T12:00:00Z', exchanges };
}

/** A finished, saved exchange. */
export function savedExchange(
    id: string,
    prompt: string,
    content: string,
    fields: Partial<Exchange['reply']> = {},
): Exchange {
    return {
        id,
        prompt,
        model: 'testmodel:7b',
        reply: { content, thinking: '', thinkStart: null, thinkEnd: null, stopped: false, error: null, ...fields },
    };
}
