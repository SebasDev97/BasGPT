// A conversation is a list of exchanges: { id, prompt, reply }.
// Keeping the prompt and its reply together makes the user/assistant pairing
// structural instead of relying on array positions.

export function emptyReply() {
    return { content: '', thinking: '', thinkStart: null, thinkEnd: null, stopped: false, error: null };
}

/**
 * The messages to send for a new prompt: every earlier exchange whose reply
 * has text and did not fail (a reply stopped early is kept as far as it got),
 * then the new prompt.
 */
export function buildHistory(exchanges, prompt) {
    const history = [];
    for (const { prompt: asked, reply } of exchanges) {
        if (reply.error || !reply.content.trim()) continue;
        history.push({ role: 'user', content: asked }, { role: 'assistant', content: reply.content });
    }
    history.push({ role: 'user', content: prompt });
    return history;
}

export const appendThinking = (text, now) => (reply) => ({
    ...reply,
    thinking: reply.thinking + text,
    thinkStart: reply.thinkStart ?? now,
});

export const appendContent = (text, now) => (reply) => ({
    ...reply,
    content: reply.content + text,
    thinkEnd: reply.thinkEnd ?? (reply.thinkStart ? now : null),
});

export const markStopped = (reply) => ({ ...reply, stopped: true });

export const markFailed = (message) => (reply) => ({ ...reply, error: message });

/** Close the thinking timer if the reply ended before any answer text. */
export const closeThinking = (now) => (reply) =>
    reply.thinkStart && !reply.thinkEnd ? { ...reply, thinkEnd: now } : reply;

/** Whole seconds spent thinking, or null while still thinking. */
export function thinkingSeconds(reply) {
    if (!reply.thinkStart || !reply.thinkEnd) return null;
    return Math.max(1, Math.round((reply.thinkEnd - reply.thinkStart) / 1000));
}
