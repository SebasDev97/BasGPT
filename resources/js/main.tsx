import { createRoot } from 'react-dom/client';
import App from './App';
import { createChatClient } from './api/chatClient';
import ErrorBoundary from './components/ErrorBoundary';
import { describeModel } from './lib/model';

// Composition root: everything the app depends on is created here, from the
// data the server put on #root, and passed down.
const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element.');

const { model, chatEndpoint, defaultSystemPrompt } = root.dataset;

createRoot(root).render(
    <ErrorBoundary>
        <App
            model={describeModel(model)}
            chatClient={createChatClient({ endpoint: chatEndpoint ?? '' })}
            defaultSystemPrompt={defaultSystemPrompt ?? ''}
        />
    </ErrorBoundary>,
);
