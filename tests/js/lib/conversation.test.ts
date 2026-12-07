import { describe, expect, it } from 'vitest';
import {
    appendContent,
    appendThinking,
    closeThinking,
    emptyReply,
    markFailed,
    markStopped,
    thinkingSeconds,
} from '../../../resources/js/lib/conversation';

describe('reply updates', () => {
    it('appends thinking and starts the timer once', () => {
        const r = appendThinking(' more', 2000)(appendThinking('Hmm', 1000)(emptyReply()));

        expect(r.thinking).toBe('Hmm more');
        expect(r.thinkStart).toBe(1000);
    });

    it('stops the thinking timer when the answer starts', () => {
        const r = appendContent('B', 9000)(appendContent('A', 3500)(appendThinking('Hmm', 1000)(emptyReply())));

        expect(r.content).toBe('AB');
        expect(r.thinkEnd).toBe(3500);
        expect(thinkingSeconds(r)).toBe(3);
    });

    it('does not start a thinking timer for models that do not think', () => {
        expect(appendContent('A', 1000)(emptyReply()).thinkEnd).toBeNull();
    });

    it('closes an open thinking timer, and leaves a closed one alone', () => {
        const open = appendThinking('Hmm', 1000)(emptyReply());

        expect(closeThinking(2000)(open).thinkEnd).toBe(2000);
        expect(closeThinking(5000)({ ...open, thinkEnd: 2000 }).thinkEnd).toBe(2000);
        expect(closeThinking(5000)(emptyReply())).toEqual(emptyReply());
    });

    it('marks a reply stopped or failed', () => {
        expect(markStopped(emptyReply()).stopped).toBe(true);
        expect(markFailed('boom')(emptyReply()).error).toBe('boom');
    });

    it('reports no thinking time while still thinking', () => {
        expect(thinkingSeconds(appendThinking('Hmm', 1000)(emptyReply()))).toBeNull();
    });
});
