// A conversation is a list of exchanges: { id, prompt, model, reply }.
// Keeping the prompt and its reply together makes the user/assistant pairing
// structural instead of relying on array positions.

export interface Reply {
    content: string;
    thinking: string;
    /** Epoch ms of the first thinking chunk. */
    thinkStart: number | null;
    /** Epoch ms of the first answer chunk (or the end, if there was none). */
    thinkEnd: number | null;
    stopped: boolean;
    error: string | null;
}

export interface Exchange {
    /** The saved exchange's id, or a local id while it is being sent. */
    id: string;
    prompt: string;
    /** The model that was asked, e.g. "qwen3.5:9b". */
    model: string;
    reply: Reply;
}

export type ReplyUpdate = (reply: Reply) => Reply;

export function emptyReply(): Reply {
    return { content: '', thinking: '', thinkStart: null, thinkEnd: null, stopped: false, error: null };
}

export const appendThinking =
    (text: string, now: number): ReplyUpdate =>
    (reply) => ({
        ...reply,
        thinking: reply.thinking + text,
        thinkStart: reply.thinkStart ?? now,
    });

export const appendContent =
    (text: string, now: number): ReplyUpdate =>
    (reply) => ({
        ...reply,
        content: reply.content + text,
        thinkEnd: reply.thinkEnd ?? (reply.thinkStart ? now : null),
    });

export const markStopped: ReplyUpdate = (reply) => ({ ...reply, stopped: true });

export const markFailed =
    (message: string): ReplyUpdate =>
    (reply) => ({ ...reply, error: message });

/** Close the thinking timer if the reply ended before any answer text. */
export const closeThinking =
    (now: number): ReplyUpdate =>
    (reply) =>
        reply.thinkStart && !reply.thinkEnd ? { ...reply, thinkEnd: now } : reply;

/** Whole seconds spent thinking, or null while still thinking. */
export function thinkingSeconds(reply: Reply): number | null {
    if (!reply.thinkStart || !reply.thinkEnd) return null;
    return Math.max(1, Math.round((reply.thinkEnd - reply.thinkStart) / 1000));
}
