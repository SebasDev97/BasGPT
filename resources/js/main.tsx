import { QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { createChatClient } from './api/chatClient';
import { createConversationClient } from './api/conversationClient';
import { createModelClient } from './api/modelClient';
import ErrorBoundary from './components/ErrorBoundary';
import { createQueryClient } from './lib/queryClient';

// Composition root: everything the app depends on is created here, from the
// data the server put on #root, and passed down.
const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element.');

const { model, conversationsEndpoint = '', modelsEndpoint = '', defaultSystemPrompt = '' } = root.dataset;

createRoot(root).render(
    <StrictMode>
        <ErrorBoundary>
            <QueryClientProvider client={createQueryClient()}>
                <App
                    defaultModel={model ?? ''}
                    chatClient={createChatClient({ endpoint: conversationsEndpoint })}
                    conversationClient={createConversationClient({ endpoint: conversationsEndpoint })}
                    modelClient={createModelClient({ endpoint: modelsEndpoint })}
                    defaultSystemPrompt={defaultSystemPrompt}
                />
            </QueryClientProvider>
        </ErrorBoundary>
    </StrictMode>,
);
