import type { ChatMessage } from '../lib/conversation';

/** A chunk of a reply: reasoning (thinking models only) or answer text. */
export interface ChatEvent {
    thinking?: string;
    content?: string;
}

/** One line of the wire format (app/Chat/ChatEvent.php). */
interface ServerEvent extends ChatEvent {
    done?: boolean;
    error?: string;
}

export interface StreamOptions {
    messages: ChatMessage[];
    system?: string;
    /** The model to answer with; the server's default when left out. */
    model?: string;
    signal?: AbortSignal;
}

export interface ChatClient {
    stream(options: StreamOptions): AsyncGenerator<ChatEvent, void>;
}

interface ChatClientOptions {
    endpoint: string;
    fetch?: typeof fetch;
}

/**
 * Client for POST /api/chat. The server streams newline-delimited JSON:
 * {"thinking": "..."} and {"content": "..."} chunks, then exactly one of
 * {"done": true} or {"error": "..."}.
 */
export function createChatClient({
    endpoint,
    fetch: fetchImpl = (...args) => window.fetch(...args),
}: ChatClientOptions): ChatClient {
    return {
        /**
         * Yields {thinking} and {content} events. Returns when the reply is
         * complete; throws on an error, on abort (AbortError), or when the
         * connection closes before the reply finished.
         */
        async *stream({ messages, system, model, signal }) {
            const res = await fetchImpl(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ messages, system, model }),
                signal,
            });
            if (!res.ok) throw new Error(await describeHttpError(res));

            if (res.body) {
                for await (const event of readNdjson(res.body)) {
                    if (event.error) throw new Error(event.error);
                    if (event.done) return;
                    yield event;
                }
            }

            throw new Error('Connection closed before the reply finished.');
        },
    };
}

/** Parse a byte stream of newline-delimited JSON into objects. */
export async function* readNdjson(body: ReadableStream<Uint8Array>): AsyncGenerator<ServerEvent, void> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        for (const line of lines) {
            if (line.trim()) yield parseLine(line);
        }
    }

    buffer += decoder.decode();
    if (buffer.trim()) yield parseLine(buffer);
}

function parseLine(line: string): ServerEvent {
    try {
        return JSON.parse(line) as ServerEvent;
    } catch {
        throw new Error('Received an invalid response from the server.');
    }
}

async function describeHttpError(res: Response): Promise<string> {
    if (res.status === 429) return 'Too many requests. Wait a minute and try again.';
    if (res.status === 422) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        if (body?.message) return body.message;
    }
    return `Server error (${res.status})`;
}
