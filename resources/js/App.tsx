import { useState } from 'react';
import type { ChatClient } from './api/chatClient';
import type { ModelClient } from './api/modelClient';
import Composer from './components/Composer';
import Header from './components/Header';
import JumpToLatest from './components/JumpToLatest';
import MessageList from './components/MessageList';
import ModelPicker from './components/ModelPicker';
import SettingsPanel from './components/SettingsPanel';
import { useChat } from './hooks/useChat';
import { useFollowScroll } from './hooks/useFollowScroll';
import { useModels } from './hooks/useModels';

interface AppProps {
    /** The model selected at start, e.g. "qwen3.5:9b". */
    defaultModel: string;
    chatClient: ChatClient;
    modelClient: ModelClient;
    defaultSystemPrompt: string;
}

export default function App({ defaultModel, chatClient, modelClient, defaultSystemPrompt }: AppProps) {
    const chat = useChat(chatClient);
    const { models, error: modelsError } = useModels(modelClient, defaultModel);
    const [model, setModel] = useState(defaultModel);
    const { ref: scrollRef, following, follow, handlers: scrollHandlers } = useFollowScroll();
    const [input, setInput] = useState('');
    const [systemPrompt, setSystemPrompt] = useState(defaultSystemPrompt);
    const [showSettings, setShowSettings] = useState(false);

    function send() {
        const prompt = input.trim();
        if (!prompt || chat.streaming) return;
        setInput('');
        follow();
        void chat.send(prompt, { model, system: systemPrompt });
    }

    function newChat() {
        chat.reset();
        setInput('');
    }

    return (
        <div className="relative flex h-full flex-col">
            <Header settingsOpen={showSettings} onToggleSettings={() => setShowSettings((s) => !s)} onNewChat={newChat}>
                <ModelPicker
                    models={models}
                    value={model}
                    onChange={setModel}
                    disabled={chat.streaming}
                    error={modelsError}
                />
            </Header>

            {showSettings && (
                <SettingsPanel
                    systemPrompt={systemPrompt}
                    onChange={setSystemPrompt}
                    onReset={() => setSystemPrompt(defaultSystemPrompt)}
                />
            )}

            <main
                ref={scrollRef}
                {...scrollHandlers}
                className="relative flex-1 overflow-y-auto [overflow-anchor:none]"
            >
                <MessageList exchanges={chat.exchanges} streaming={chat.streaming} model={model} />
            </main>

            {!following && chat.exchanges.length > 0 && <JumpToLatest streaming={chat.streaming} onClick={follow} />}

            <Composer value={input} onChange={setInput} onSend={send} onStop={chat.stop} streaming={chat.streaming} />
        </div>
    );
}
