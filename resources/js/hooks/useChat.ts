import { useCallback, useRef, useState } from 'react';
import type { ChatClient } from '../api/chatClient';
import {
    appendContent,
    appendThinking,
    buildHistory,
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
    exchanges: Exchange[];
    streaming: boolean;
    send: (prompt: string, options: SendOptions) => Promise<void>;
    stop: () => void;
    reset: () => void;
}

/** Conversation state and the send / stop / reset lifecycle. */
export function useChat(client: ChatClient): Chat {
    const [exchanges, setExchanges] = useState<Exchange[]>([]);
    const [streaming, setStreaming] = useState(false);
    const abortRef = useRef<AbortController | null>(null);
    const nextId = useRef(0);

    // Updates target an exchange by id, so a late update from a request that
    // was stopped or cleared away is simply ignored.
    const updateReply = useCallback(
        (id: number, update: ReplyUpdate) =>
            setExchanges((prev) => prev.map((e) => (e.id === id ? { ...e, reply: update(e.reply) } : e))),
        [],
    );

    async function send(prompt: string, { model, system }: SendOptions): Promise<void> {
        if (!prompt || streaming) return;

        const id = nextId.current++;
        const messages = buildHistory(exchanges, prompt);
        const controller = new AbortController();
        abortRef.current = controller;
        setExchanges((prev) => [...prev, { id, prompt, model, reply: emptyReply() }]);
        setStreaming(true);

        try {
            for await (const event of client.stream({ messages, system, model, signal: controller.signal })) {
                if (event.thinking) updateReply(id, appendThinking(event.thinking, Date.now()));
                if (event.content) updateReply(id, appendContent(event.content, Date.now()));
            }
        } catch (err) {
            const error = err instanceof Error ? err : new Error(String(err));
            updateReply(id, error.name === 'AbortError' ? markStopped : markFailed(error.message));
        } finally {
            updateReply(id, closeThinking(Date.now()));
            // Only the current request may end the streaming state.
            if (abortRef.current === controller) {
                abortRef.current = null;
                setStreaming(false);
            }
        }
    }

    function stop(): void {
        abortRef.current?.abort();
    }

    function reset(): void {
        stop();
        abortRef.current = null;
        setStreaming(false);
        setExchanges([]);
    }

    return { exchanges, streaming, send, stop, reset };
}
