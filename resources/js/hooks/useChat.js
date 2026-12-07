import { useCallback, useRef, useState } from 'react';
import {
    appendContent,
    appendThinking,
    buildHistory,
    closeThinking,
    emptyReply,
    markFailed,
    markStopped,
} from '../lib/conversation';

/**
 * Conversation state and the send / stop / reset lifecycle.
 * `client` is a chat client from api/chatClient.js.
 */
export function useChat(client) {
    const [exchanges, setExchanges] = useState([]);
    const [streaming, setStreaming] = useState(false);
    const abortRef = useRef(null);
    const nextId = useRef(0);

    // Updates target an exchange by id, so a late update from a request that
    // was stopped or cleared away is simply ignored.
    const updateReply = useCallback(
        (id, update) => setExchanges((prev) => prev.map((e) => (e.id === id ? { ...e, reply: update(e.reply) } : e))),
        [],
    );

    async function send(prompt, system) {
        if (!prompt || streaming) return;

        const id = nextId.current++;
        const messages = buildHistory(exchanges, prompt);
        const controller = new AbortController();
        abortRef.current = controller;
        setExchanges((prev) => [...prev, { id, prompt, reply: emptyReply() }]);
        setStreaming(true);

        try {
            for await (const event of client.stream({ messages, system, signal: controller.signal })) {
                if (event.thinking) updateReply(id, appendThinking(event.thinking, Date.now()));
                if (event.content) updateReply(id, appendContent(event.content, Date.now()));
            }
        } catch (err) {
            updateReply(id, err.name === 'AbortError' ? markStopped : markFailed(err.message));
        } finally {
            updateReply(id, closeThinking(Date.now()));
            // Only the current request may end the streaming state.
            if (abortRef.current === controller) {
                abortRef.current = null;
                setStreaming(false);
            }
        }
    }

    function stop() {
        abortRef.current?.abort();
    }

    function reset() {
        stop();
        abortRef.current = null;
        setStreaming(false);
        setExchanges([]);
    }

    return { exchanges, streaming, send, stop, reset };
}
