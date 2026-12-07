/**
 * Client for POST /api/chat. The server streams newline-delimited JSON:
 * {"thinking": "..."} and {"content": "..."} chunks, then exactly one of
 * {"done": true} or {"error": "..."}.
 */
export function createChatClient({ endpoint, fetch: fetchImpl = (...args) => window.fetch(...args) }) {
    return {
        /**
         * Yields {thinking} and {content} events. Returns when the reply is
         * complete; throws on an error, on abort (AbortError), or when the
         * connection closes before the reply finished.
         */
        async *stream({ messages, system, signal }) {
            const res = await fetchImpl(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({ messages, system }),
                signal,
            });
            if (!res.ok) throw new Error(await describeHttpError(res));

            for await (const event of readNdjson(res.body)) {
                if (event.error) throw new Error(event.error);
                if (event.done) return;
                yield event;
            }

            throw new Error('Connection closed before the reply finished.');
        },
    };
}

/** Parse a byte stream of newline-delimited JSON into objects. */
export async function* readNdjson(body) {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split('\n');
        buffer = lines.pop();
        for (const line of lines) {
            if (line.trim()) yield parseLine(line);
        }
    }

    buffer += decoder.decode();
    if (buffer.trim()) yield parseLine(buffer);
}

function parseLine(line) {
    try {
        return JSON.parse(line);
    } catch {
        throw new Error('Received an invalid response from the server.');
    }
}

async function describeHttpError(res) {
    if (res.status === 429) return 'Too many requests. Wait a minute and try again.';
    if (res.status === 422) {
        const body = await res.json().catch(() => null);
        if (body?.message) return body.message;
    }
    return `Server error (${res.status})`;
}
