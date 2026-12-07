import { QueryClient } from '@tanstack/react-query';

/**
 * The cache for server data. Lists change only through this app, so they stay
 * fresh until a change invalidates them, and failures show straight away
 * instead of after retries.
 */
export function createQueryClient(): QueryClient {
    return new QueryClient({
        defaultOptions: {
            queries: { staleTime: Infinity, retry: false, refetchOnWindowFocus: false },
            mutations: { retry: false },
        },
    });
}
