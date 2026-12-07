import { useCallback, useEffect, useState } from 'react';
import type { ConversationClient, ConversationSummary } from '../api/conversationClient';

export interface Conversations {
    conversations: ConversationSummary[];
    /** Why the list could not be loaded or changed, if it could not. */
    error: string | null;
    /** Reload the list. */
    refresh: () => void;
    remove: (id: string) => Promise<void>;
}

const message = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** The saved conversations, loaded once and reloaded on request. */
export function useConversations(client: ConversationClient): Conversations {
    const [conversations, setConversations] = useState<ConversationSummary[]>([]);
    const [error, setError] = useState<string | null>(null);

    const refresh = useCallback(() => {
        client.list().then(
            (list) => {
                setConversations(list);
                setError(null);
            },
            (err: unknown) => setError(message(err)),
        );
    }, [client]);

    useEffect(refresh, [refresh]);

    async function remove(id: string): Promise<void> {
        try {
            await client.remove(id);
            setConversations((prev) => prev.filter((c) => c.id !== id));
        } catch (err) {
            setError(message(err));
        }
    }

    return { conversations, error, refresh, remove };
}
