import { useCallback, useRef, useState } from 'react';
import type { ChatClient } from '../api/chatClient';
import type { ConversationClient } from '../api/conversationClient';
import {
    appendContent,
    appendThinking,
    closeThinking,
    emptyReply,
    type Exchange,
    markFailed,
    markStopped,
    type ReplyUpdate,
} from '../lib/conversation';

export interface SendOptions {
    model: string;
    system?: string;
}

export interface Chat {
    /** The open conversation, or null for a new chat that has not been sent yet. */
    conversationId: string | null;
    exchanges: Exchange[];
    streaming: boolean;
    /** Whether a saved conversation is being opened. */
    loading: boolean;
    /** Why the conversation could not be opened, if it could not. */
    loadError: string | null;
    send: (prompt: string, options: SendOptions) => Promise<void>;
    stop: () => void;
    /** Open a saved conversation. */
    open: (id: string) => Promise<void>;
    /** Start a new chat. */
    reset: () => void;
}

interface UseChatOptions {
    /** Called when the server's conversations change: one was created, or a reply was saved. */
    onSaved?: () => void;
}

const toError = (err: unknown) => (err instanceof Error ? err : new Error(String(err)));

/** The open conversation and the send / stop / open / reset lifecycle. */
export function useChat(chats: ChatClient, conversations: ConversationClient, { onSaved }: UseChatOptions = {}): Chat {
    const [conversationId, setConversationId] = useState<string | null>(null);
    const [exchanges, setExchanges] = useState<Exchange[]>([]);
    const [streaming, setStreaming] = useState(false);
    const [loading, setLoading] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const abortRef = useRef<AbortController | null>(null);
    const nextLocalId = useRef(0);
    // Bumped whenever the open conversation changes, so a slow load for a
    // conversation the user already left is ignored.
    const loadToken = useRef(0);

    // Updates target an exchange by id, so a late update from a request that
    // was stopped or cleared away is simply ignored.
    const updateReply = useCallback(
        (id: string, update: ReplyUpdate) =>
            setExchanges((prev) => prev.map((e) => (e.id === id ? { ...e, reply: update(e.reply) } : e))),
        [],
    );

    async function send(prompt: string, { model, system }: SendOptions): Promise<void> {
        if (!prompt || streaming) return;

        const id = `local-${nextLocalId.current++}`;
        const controller = new AbortController();
        const isCurrent = () => abortRef.current === controller;
        abortRef.current = controller;
        setExchanges((prev) => [...prev, { id, prompt, model, reply: emptyReply() }]);
        setStreaming(true);

        try {
            let targetId = conversationId;
            if (targetId === null) {
                targetId = (await conversations.create()).id;
                if (!isCurrent()) return;
                setConversationId(targetId);
                onSaved?.();
            }

            const stream = chats.stream({ conversationId: targetId, prompt, model, system, signal: controller.signal });
            for await (const event of stream) {
                if (event.thinking) updateReply(id, appendThinking(event.thinking, Date.now()));
                if (event.content) updateReply(id, appendContent(event.content, Date.now()));
            }
        } catch (err) {
            const error = toError(err);
            updateReply(id, error.name === 'AbortError' ? markStopped : markFailed(error.message));
        } finally {
            updateReply(id, closeThinking(Date.now()));
            // Only the current request may end the streaming state.
            if (isCurrent()) {
                abortRef.current = null;
                setStreaming(false);
            }
            onSaved?.();
        }
    }

    function stop(): void {
        abortRef.current?.abort();
    }

    /** Stop any reply and forget the open conversation. */
    function leave(): number {
        stop();
        abortRef.current = null;
        setStreaming(false);
        setExchanges([]);
        setLoadError(null);
        return ++loadToken.current;
    }

    async function open(id: string): Promise<void> {
        if (id === conversationId && !loadError) return;

        const token = leave();
        setConversationId(id);
        setLoading(true);

        try {
            const conversation = await conversations.get(id);
            if (token === loadToken.current) setExchanges(conversation.exchanges);
        } catch (err) {
            if (token === loadToken.current) setLoadError(toError(err).message);
        } finally {
            if (token === loadToken.current) setLoading(false);
        }
    }

    function reset(): void {
        leave();
        setConversationId(null);
        setLoading(false);
    }

    return { conversationId, exchanges, streaming, loading, loadError, send, stop, open, reset };
}
