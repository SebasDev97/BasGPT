import { describe, expect, it } from 'vitest';
import { describeModel } from '../../../resources/js/lib/model';

describe('describeModel', () => {
    it('derives the start-screen label and the short reply label', () => {
        expect(describeModel('devstral-small-2:24b')).toEqual({
            name: 'devstral-small-2:24b',
            label: 'devstral-small-2 24b',
            short: 'devstral',
        });
    });

    it('drops the :latest tag from the label', () => {
        expect(describeModel('llama3:latest').label).toBe('llama3');
    });

    it('falls back to a generic name', () => {
        expect(describeModel(undefined).short).toBe('model');
    });
});
