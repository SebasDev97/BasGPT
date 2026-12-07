// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ModelClient } from '../../resources/js/api/modelClient';
import App from '../../resources/js/App';
import { type FakeStream, fakeChatClient } from './support/fakeChatClient';

let fake: ReturnType<typeof fakeChatClient>;
let user: UserEvent;

const MODELS = ['other-model:3b', 'testmodel:7b'];

/** Render the app and wait until the model list has loaded. */
async function renderApp(modelClient: ModelClient = { list: () => Promise.resolve(MODELS) }) {
    render(
        <App
            defaultModel="testmodel:7b"
            chatClient={fake.client}
            modelClient={modelClient}
            defaultSystemPrompt="Be brief."
        />,
    );
    await screen.findAllByRole('option');
}

beforeEach(() => {
    fake = fakeChatClient();
    user = userEvent.setup();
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
    it('shows the model on the start screen', async () => {
        await renderApp();

        expect(screen.getByText('testmodel 7b')).toBeInTheDocument();
    });

    it('sends the prompt with the system prompt and streams the reply', async () => {
        await renderApp();
        await send('Hello');

        expect(fake.latest().request.messages).toEqual([{ role: 'user', content: 'Hello' }]);
        expect(fake.latest().request.system).toBe('Be brief.');
        expect(fake.latest().request.model).toBe('testmodel:7b');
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
        await renderApp();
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
        await renderApp();
        await send('One');
        await stream((s) => s.fail(new Error('out of memory')));

        expect(await screen.findByText('ERR :: out of memory')).toBeInTheDocument();

        await send('Two');

        expect(fake.latest().request.messages).toEqual([{ role: 'user', content: 'Two' }]);
    });

    it('stops a reply and keeps what arrived', async () => {
        await renderApp();
        await send('Hello');
        await stream((s) => s.emit({ content: 'Partial' }));

        await user.click(screen.getByRole('button', { name: 'Stop' }));

        expect(await screen.findByText('// transmission aborted')).toBeInTheDocument();
        expect(screen.getByText('Partial')).toBeInTheDocument();
        expect(input()).toBeEnabled();
    });

    it('shows thinking while reasoning and the duration once the answer starts', async () => {
        await renderApp();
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
        await renderApp();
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
        await renderApp();
        await user.click(screen.getByRole('button', { name: 'System prompt' }));
        const system = screen.getByLabelText(/System_prompt/);

        await user.clear(system);
        await user.type(system, 'Be verbose.');
        await send('Hello');

        expect(fake.latest().request.system).toBe('Be verbose.');

        await user.click(screen.getByRole('button', { name: '[Reset]' }));

        expect(system).toHaveValue('Be brief.');
    });

    it('offers the models from the server with the default selected', async () => {
        await renderApp();

        const picker = screen.getByRole('combobox', { name: 'Model' });
        expect(picker).toHaveValue('testmodel:7b');
        expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(MODELS);
    });

    it('answers with the picked model and labels replies by the model that wrote them', async () => {
        await renderApp();

        await user.selectOptions(screen.getByRole('combobox', { name: 'Model' }), 'other-model:3b');
        expect(screen.getByText('other-model 3b')).toBeInTheDocument();

        await send('Hello');
        expect(fake.latest().request.model).toBe('other-model:3b');
        await stream((s) => {
            s.emit({ content: 'From other' });
            s.finish();
        });
        await screen.findByText('From other');

        await user.selectOptions(screen.getByRole('combobox', { name: 'Model' }), 'testmodel:7b');
        await send('Again');
        expect(fake.latest().request.model).toBe('testmodel:7b');

        expect(screen.getByText('other://')).toBeInTheDocument();
        expect(screen.getByText('testmodel://')).toBeInTheDocument();
    });

    it('locks the picker while a reply is streaming', async () => {
        await renderApp();

        await send('Hello');

        expect(screen.getByRole('combobox', { name: 'Model' })).toBeDisabled();
    });

    it('still offers the default model when the list cannot be loaded', async () => {
        await renderApp({ list: () => Promise.reject(new Error('Could not reach the model server.')) });

        const picker = screen.getByRole('combobox', { name: 'Model' });
        await screen.findByTitle(/Could not load the model list/);
        expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['testmodel:7b']);
        expect(picker).toHaveAttribute('title', 'Could not load the model list: Could not reach the model server.');
    });
});
