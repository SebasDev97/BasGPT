import type { Exchange } from '../lib/conversation';
import { describeHttpError, fetchJson } from './http';

export interface ConversationSummary {
    id: string;
    /** Null until the first prompt titles it. */
    title: string | null;
    /** ISO 8601. */
    updatedAt: string;
}

export interface Conversation extends ConversationSummary {
    exchanges: Exchange[];
}

export interface ConversationClient {
    /** All conversations, most recently active first. */
    list(): Promise<ConversationSummary[]>;
    create(): Promise<ConversationSummary>;
    get(id: string): Promise<Conversation>;
    remove(id: string): Promise<void>;
}

interface ConversationClientOptions {
    /** The conversations collection, e.g. "/api/conversations". */
    endpoint: string;
    fetch?: typeof fetch;
}

/** The server's shapes (app/Http/Resources). */
interface ServerConversation {
    id: string;
    title: string | null;
    updated_at: string;
    exchanges?: ServerExchange[];
}

export interface ServerExchange {
    id: number;
    prompt: string;
    model: string;
    status: 'streaming' | 'done' | 'stopped' | 'failed';
    content: string;
    thinking: string;
    thinking_ms: number | null;
    error: string | null;
    created_at: string;
}

/** Client for /api/conversations. */
export function createConversationClient({
    endpoint,
    fetch: fetchImpl = (...args) => window.fetch(...args),
}: ConversationClientOptions): ConversationClient {
    const url = (id: string) => `${endpoint}/${encodeURIComponent(id)}`;

    return {
        async list() {
            const { data } = await fetchJson<{ data: ServerConversation[] }>(fetchImpl, endpoint);
            return data.map(toSummary);
        },

        async create() {
            const { data } = await fetchJson<{ data: ServerConversation }>(fetchImpl, endpoint, { method: 'POST' });
            return toSummary(data);
        },

        async get(id) {
            const { data } = await fetchJson<{ data: ServerConversation }>(fetchImpl, url(id));
            return { ...toSummary(data), exchanges: (data.exchanges ?? []).map(toExchange) };
        },

        async remove(id) {
            const res = await fetchImpl(url(id), { method: 'DELETE', headers: { Accept: 'application/json' } });
            if (!res.ok && res.status !== 404) throw new Error(await describeHttpError(res));
        },
    };
}

function toSummary({ id, title, updated_at }: ServerConversation): ConversationSummary {
    return { id, title, updatedAt: updated_at };
}

/**
 * A saved exchange in the shape the UI uses. The thinking timer is rebuilt
 * from the saved duration. A reply saved as "streaming" was cut off (the
 * server stopped while generating it), so it shows as stopped.
 */
export function toExchange(exchange: ServerExchange): Exchange {
    const createdAt = Date.parse(exchange.created_at);
    const thinkStart = exchange.thinking ? createdAt : null;

    return {
        id: String(exchange.id),
        prompt: exchange.prompt,
        model: exchange.model,
        reply: {
            content: exchange.content,
            thinking: exchange.thinking,
            thinkStart,
            thinkEnd: thinkStart !== null && exchange.thinking_ms !== null ? thinkStart + exchange.thinking_ms : null,
            stopped: exchange.status === 'stopped' || exchange.status === 'streaming',
            error: exchange.error,
        },
    };
}
