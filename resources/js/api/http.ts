/** A readable message for a failed API response. */
export async function describeHttpError(res: Response): Promise<string> {
    if (res.status === 429) return 'Too many requests. Wait a minute and try again.';
    if (res.status === 404) return 'This conversation no longer exists.';
    if (res.status === 422) {
        const body = (await res.json().catch(() => null)) as { message?: string } | null;
        if (body?.message) return body.message;
    }
    return `Server error (${res.status})`;
}

/** Fetch JSON, throwing a readable error for a failed response. */
export async function fetchJson<T>(fetchImpl: typeof fetch, url: string, init: RequestInit = {}): Promise<T> {
    const res = await fetchImpl(url, { ...init, headers: { Accept: 'application/json', ...init.headers } });
    if (!res.ok) throw new Error(await describeHttpError(res));
    return (await res.json()) as T;
}
