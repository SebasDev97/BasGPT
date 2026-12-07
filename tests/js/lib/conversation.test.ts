import { describe, expect, it } from 'vitest';
import {
    appendContent,
    appendThinking,
    buildHistory,
    closeThinking,
    emptyReply,
    markFailed,
    markStopped,
    type Reply,
    thinkingSeconds,
} from '../../../resources/js/lib/conversation';

const reply = (fields: Partial<Reply>): Reply => ({ ...emptyReply(), ...fields });

describe('buildHistory', () => {
    it('sends earlier exchanges followed by the new prompt', () => {
        const history = buildHistory([{ id: 0, model: 'm', prompt: 'Hi', reply: reply({ content: 'Hello' }) }], 'Next');

        expect(history).toEqual([
            { role: 'user', content: 'Hi' },
            { role: 'assistant', content: 'Hello' },
            { role: 'user', content: 'Next' },
        ]);
    });

    it('leaves out failed and empty replies but keeps stopped ones', () => {
        const history = buildHistory(
            [
                { id: 0, model: 'm', prompt: 'failed', reply: reply({ content: 'part', error: 'boom' }) },
                { id: 1, model: 'm', prompt: 'empty', reply: reply({ content: '   ' }) },
                { id: 2, model: 'm', prompt: 'stopped', reply: reply({ content: 'half', stopped: true }) },
            ],
            'Next',
        );

        expect(history.map((m) => m.content)).toEqual(['stopped', 'half', 'Next']);
    });
});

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
