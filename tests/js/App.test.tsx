// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Conversation } from '../../resources/js/api/conversationClient';
import type { ModelClient } from '../../resources/js/api/modelClient';
import App from '../../resources/js/App';
import { createQueryClient } from '../../resources/js/lib/queryClient';
import { type FakeStream, fakeChatClient } from './support/fakeChatClient';
import { fakeConversationClient, savedConversation, savedExchange } from './support/fakeConversationClient';

let chats: ReturnType<typeof fakeChatClient>;
let conversations: ReturnType<typeof fakeConversationClient>;
let user: UserEvent;

const MODELS = ['other-model:3b', 'testmodel:7b'];

interface RenderOptions {
    saved?: Conversation[];
    modelClient?: ModelClient;
}

/** Render the app and wait until the model and conversation lists have loaded. */
async function renderApp({ saved = [], modelClient = { list: () => Promise.resolve(MODELS) } }: RenderOptions = {}) {
    conversations = fakeConversationClient(saved);
    const queryClient = createQueryClient();
    render(
        <QueryClientProvider client={queryClient}>
            <App
                defaultModel="testmodel:7b"
                chatClient={chats.client}
                conversationClient={conversations.client}
                modelClient={modelClient}
                defaultSystemPrompt="Be brief."
            />
        </QueryClientProvider>,
    );
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
}

beforeEach(() => {
    chats = fakeChatClient();
    user = userEvent.setup();
});

const input = () => screen.getByPlaceholderText('jack in and type…');
const sidebar = () => screen.getByRole('navigation', { name: 'Conversations' });

async function send(text: string) {
    await user.type(input(), `${text}{Enter}`);
}

/** Wait until the reply request for the latest prompt has been made. */
async function latestStream(): Promise<FakeStream> {
    await screen.findByRole('button', { name: 'Stop' });
    await act(() => Promise.resolve());
    return chats.latest();
}

/** Drive the latest fake stream inside act(), so React applies the updates. */
async function stream(action: (stream: FakeStream) => void) {
    const current = await latestStream();
    await act(async () => {
        action(current);
        await Promise.resolve();
    });
}

async function reply(text: string) {
    await stream((s) => {
        s.emit({ content: text });
        s.finish();
    });
    await screen.findByText(text);
}

describe('App', () => {
    it('shows the model on the start screen', async () => {
        await renderApp();

        expect(screen.getByText('testmodel 7b')).toBeInTheDocument();
    });

    it('starts a conversation with the first prompt and streams the reply', async () => {
        await renderApp();
        await send('Hello');

        expect((await latestStream()).request).toMatchObject({
            conversationId: 'c1',
            prompt: 'Hello',
            model: 'testmodel:7b',
            system: 'Be brief.',
        });
        expect(screen.getByText('Hello')).toBeInTheDocument();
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

    it('sends later prompts to the same conversation', async () => {
        await renderApp();
        await send('One');
        await reply('Reply one');

        await send('Two');

        expect((await latestStream()).request).toMatchObject({ conversationId: 'c1', prompt: 'Two' });
        expect(conversations.client.create).toHaveBeenCalledTimes(1);
    });

    it('shows an error from the reply', async () => {
        await renderApp();
        await send('One');
        await stream((s) => s.fail(new Error('out of memory')));

        expect(await screen.findByText('ERR :: out of memory')).toBeInTheDocument();
        expect(input()).toBeEnabled();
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

        expect((await latestStream()).request).toMatchObject({ conversationId: 'c2', prompt: 'Fresh start' });
    });

    it('edits and resets the system prompt', async () => {
        await renderApp();
        await user.click(screen.getByRole('button', { name: 'System prompt' }));
        const system = screen.getByLabelText(/System_prompt/);

        await user.clear(system);
        await user.type(system, 'Be verbose.');
        await send('Hello');

        expect((await latestStream()).request.system).toBe('Be verbose.');

        await user.click(screen.getByRole('button', { name: '[Reset]' }));

        expect(system).toHaveValue('Be brief.');
    });

    describe('model picker', () => {
        it('offers the models from the server with the default selected', async () => {
            await renderApp();

            expect(screen.getByRole('combobox', { name: 'Model' })).toHaveValue('testmodel:7b');
            expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(MODELS);
        });

        it('answers with the picked model and labels replies by the model that wrote them', async () => {
            await renderApp();

            await user.selectOptions(screen.getByRole('combobox', { name: 'Model' }), 'other-model:3b');
            expect(screen.getByText('other-model 3b')).toBeInTheDocument();

            await send('Hello');
            expect((await latestStream()).request.model).toBe('other-model:3b');
            await reply('From other');

            await user.selectOptions(screen.getByRole('combobox', { name: 'Model' }), 'testmodel:7b');
            await send('Again');
            expect((await latestStream()).request.model).toBe('testmodel:7b');

            expect(screen.getByText('other://')).toBeInTheDocument();
            expect(screen.getByText('testmodel://')).toBeInTheDocument();
        });

        it('locks the picker while a reply is streaming', async () => {
            await renderApp();

            await send('Hello');

            expect(screen.getByRole('combobox', { name: 'Model' })).toBeDisabled();
        });

        it('still offers the default model when the list cannot be loaded', async () => {
            await renderApp({
                modelClient: { list: () => Promise.reject(new Error('Could not reach the model server.')) },
            });

            const picker = await screen.findByTitle(/Could not load the model list/);
            expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['testmodel:7b']);
            expect(picker).toHaveAttribute('title', 'Could not load the model list: Could not reach the model server.');
        });
    });

    describe('saved conversations', () => {
        const SAVED = [
            savedConversation('a', 'Reading files', [
                savedExchange('1', 'How do I read a file?', 'Use std::fs::read_to_string.'),
                savedExchange('2', 'And write one?', 'Use std::fs::wri', { stopped: true }),
            ]),
            savedConversation('b', 'Lifetimes', [savedExchange('3', 'What is a lifetime?', 'A scope.')]),
        ];

        it('lists saved conversations in the sidebar', async () => {
            await renderApp({ saved: SAVED });

            const nav = sidebar();
            expect(await within(nav).findByRole('button', { name: 'Reading files' })).toBeInTheDocument();
            expect(within(nav).getByRole('button', { name: 'Lifetimes' })).toBeInTheDocument();
        });

        it('opens a saved conversation and continues it', async () => {
            await renderApp({ saved: SAVED });

            await user.click(await within(sidebar()).findByRole('button', { name: 'Reading files' }));

            expect(await screen.findByText('Use std::fs::read_to_string.')).toBeInTheDocument();
            expect(screen.getByText('// transmission aborted')).toBeInTheDocument();
            expect(within(sidebar()).getByRole('button', { name: 'Reading files' })).toHaveAttribute(
                'aria-current',
                'page',
            );

            await send('And append?');

            expect((await latestStream()).request).toMatchObject({ conversationId: 'a', prompt: 'And append?' });
            expect(conversations.client.create).not.toHaveBeenCalled();
        });

        it('adds a new conversation to the sidebar', async () => {
            await renderApp();
            await send('Hello');
            await reply('Hi');

            expect(await within(sidebar()).findByRole('button', { name: 'Untitled chat' })).toBeInTheDocument();
        });

        it('stops the reply when switching to another conversation', async () => {
            await renderApp({ saved: SAVED });
            await send('Hello');
            await stream((s) => s.emit({ content: 'Partial' }));
            const streaming = chats.latest();

            await user.click(within(sidebar()).getByRole('button', { name: 'Lifetimes' }));

            expect(await screen.findByText('A scope.')).toBeInTheDocument();
            expect(streaming.request.signal?.aborted).toBe(true);
            expect(screen.queryByText('Partial')).not.toBeInTheDocument();
            expect(input()).toBeEnabled();
        });

        it('shows an error when a conversation cannot be opened', async () => {
            await renderApp({ saved: SAVED });
            conversations.client.get.mockRejectedValueOnce(new Error('This conversation no longer exists.'));

            await user.click(await within(sidebar()).findByRole('button', { name: 'Lifetimes' }));

            expect(await screen.findByText('ERR :: This conversation no longer exists.')).toBeInTheDocument();
        });

        it('deletes a conversation after a second click', async () => {
            await renderApp({ saved: SAVED });

            await user.click(await within(sidebar()).findByRole('button', { name: 'Delete "Lifetimes"' }));
            expect(conversations.client.remove).not.toHaveBeenCalled();

            await user.click(within(sidebar()).getByRole('button', { name: 'Confirm delete "Lifetimes"' }));

            expect(conversations.client.remove).toHaveBeenCalledWith('b');
            expect(within(sidebar()).queryByRole('button', { name: 'Lifetimes' })).not.toBeInTheDocument();
        });

        it('returns to a new chat when the open conversation is deleted', async () => {
            await renderApp({ saved: SAVED });
            await user.click(await within(sidebar()).findByRole('button', { name: 'Lifetimes' }));
            await screen.findByText('A scope.');

            await user.click(within(sidebar()).getByRole('button', { name: 'Delete "Lifetimes"' }));
            await user.click(within(sidebar()).getByRole('button', { name: 'Confirm delete "Lifetimes"' }));

            expect(await screen.findByText('testmodel 7b')).toBeInTheDocument();
            expect(screen.queryByText('A scope.')).not.toBeInTheDocument();
        });

        it('hides and shows the sidebar', async () => {
            await renderApp({ saved: SAVED });

            await user.click(screen.getByRole('button', { name: 'Conversations' }));
            expect(screen.queryByRole('navigation', { name: 'Conversations' })).not.toBeInTheDocument();

            await user.click(screen.getByRole('button', { name: 'Conversations' }));
            expect(sidebar()).toBeInTheDocument();
        });
    });
});
