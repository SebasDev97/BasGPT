export interface ModelClient {
    /** The names of the models the user can pick, sorted. */
    list(): Promise<string[]>;
}

interface ModelClientOptions {
    endpoint: string;
    fetch?: typeof fetch;
}

/** Client for GET /api/models. */
export function createModelClient({
    endpoint,
    fetch: fetchImpl = (...args) => window.fetch(...args),
}: ModelClientOptions): ModelClient {
    return {
        async list() {
            const res = await fetchImpl(endpoint, { headers: { Accept: 'application/json' } });
            const body = (await res.json().catch(() => null)) as { models?: unknown; message?: string } | null;

            if (!res.ok) throw new Error(body?.message ?? `Server error (${res.status})`);
            if (!Array.isArray(body?.models)) throw new Error('Received an invalid model list from the server.');

            return body.models.filter((model): model is string => typeof model === 'string');
        },
    };
}
