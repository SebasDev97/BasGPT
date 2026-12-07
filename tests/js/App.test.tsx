// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../../resources/js/App';
import { describeModel } from '../../resources/js/lib/model';
import { type FakeStream, fakeChatClient } from './support/fakeChatClient';

let fake: ReturnType<typeof fakeChatClient>;
let user: UserEvent;

beforeEach(() => {
    fake = fakeChatClient();
    user = userEvent.setup();
    render(<App model={describeModel('testmodel:7b')} chatClient={fake.client} defaultSystemPrompt="Be brief." />);
});

const input = () => screen.getByPlaceholderText('jack in and type…');

async function send(text: string) {
    await user.type(input(), `${text}{Enter}`);
}

/** Drive the latest fake stream inside act(), so React applies the updates. */
async function stream(action: (stream: FakeStream) => void) {
    await act(async () => {
        action(fake.latest());
        await Promise.resolve();
    });
}

describe('App', () => {
    it('shows the model on the start screen', () => {
        expect(screen.getByText('testmodel 7b')).toBeInTheDocument();
    });

    it('sends the prompt with the system prompt and streams the reply', async () => {
        await send('Hello');

        expect(fake.latest().request.messages).toEqual([{ role: 'user', content: 'Hello' }]);
        expect(fake.latest().request.system).toBe('Be brief.');
        expect(screen.getByText('Hello')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Stop' })).toBeInTheDocument();
        expect(input()).toBeDisabled();

        await stream((s) => {
            s.emit({ content: 'Hi ' });
            s.emit({ content: 'there' });
            s.finish();
        });

        expect(await screen.findByText('Hi there')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument();
        expect(input()).toBeEnabled();
    });

    it('sends earlier exchanges as history', async () => {
        await send('One');
        await stream((s) => {
            s.emit({ content: 'Reply one' });
            s.finish();
        });
        await screen.findByText('Reply one');

        await send('Two');

        expect(fake.latest().request.messages).toEqual([
            { role: 'user', content: 'One' },
            { role: 'assistant', content: 'Reply one' },
            { role: 'user', content: 'Two' },
        ]);
    });

    it('shows an error and leaves the failed exchange out of the history', async () => {
        await send('One');
        await stream((s) => s.fail(new Error('out of memory')));

        expect(await screen.findByText('ERR :: out of memory')).toBeInTheDocument();

        await send('Two');

        expect(fake.latest().request.messages).toEqual([{ role: 'user', content: 'Two' }]);
    });

    it('stops a reply and keeps what arrived', async () => {
        await send('Hello');
        await stream((s) => s.emit({ content: 'Partial' }));

        await user.click(screen.getByRole('button', { name: 'Stop' }));

        expect(await screen.findByText('// transmission aborted')).toBeInTheDocument();
        expect(screen.getByText('Partial')).toBeInTheDocument();
        expect(input()).toBeEnabled();
    });

    it('shows thinking while reasoning and the duration once the answer starts', async () => {
        await send('Hello');
        await stream((s) => s.emit({ thinking: 'Let me see.' }));

        expect(await screen.findByText('Let me see.')).toBeInTheDocument();

        await stream((s) => {
            s.emit({ content: 'Answer' });
            s.finish();
        });

        expect(await screen.findByText(/thought for \d+s/)).toBeInTheDocument();
        expect(screen.queryByText('Let me see.')).not.toBeInTheDocument();
    });

    // Regression: the aborted request used to update a message list that
    // "New chat" had already emptied, which crashed the whole UI.
    it('starts a new chat while a reply is streaming', async () => {
        await send('Hello');
        await stream((s) => s.emit({ thinking: 'Hmm', content: 'Partial' }));
        await screen.findByText('Partial');

        await user.click(screen.getByRole('button', { name: 'New chat' }));

        expect(await screen.findByText('testmodel 7b')).toBeInTheDocument();
        expect(screen.queryByText('Partial')).not.toBeInTheDocument();
        expect(input()).toBeEnabled();

        await send('Fresh start');

        expect(fake.latest().request.messages).toEqual([{ role: 'user', content: 'Fresh start' }]);
    });

    it('edits and resets the system prompt', async () => {
        await user.click(screen.getByRole('button', { name: 'System prompt' }));
        const system = screen.getByLabelText(/System_prompt/);

        await user.clear(system);
        await user.type(system, 'Be verbose.');
        await send('Hello');

        expect(fake.latest().request.system).toBe('Be verbose.');

        await user.click(screen.getByRole('button', { name: '[Reset]' }));

        expect(system).toHaveValue('Be brief.');
    });
});
