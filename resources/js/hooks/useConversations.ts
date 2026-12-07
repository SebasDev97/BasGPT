import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ConversationClient, ConversationSummary } from '../api/conversationClient';

export interface Conversations {
    conversations: ConversationSummary[];
    /** Why the list could not be loaded or changed, if it could not. */
    error: string | null;
    /** Reload the list. */
    refresh: () => void;
    remove: (id: string) => void;
}

const QUERY_KEY = ['conversations'];

/** The saved conversations, loaded once and reloaded on request. */
export function useConversations(client: ConversationClient): Conversations {
    const queryClient = useQueryClient();
    const list = useQuery({ queryKey: QUERY_KEY, queryFn: () => client.list() });
    const removal = useMutation({
        mutationFn: (id: string) => client.remove(id),
        onSuccess: (_, id) =>
            queryClient.setQueryData<ConversationSummary[]>(QUERY_KEY, (prev = []) => prev.filter((c) => c.id !== id)),
    });

    function refresh(): void {
        removal.reset();
        void queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    }

    return {
        conversations: list.data ?? [],
        error: (removal.error ?? list.error)?.message ?? null,
        refresh,
        remove: (id) => removal.mutate(id),
    };
}
