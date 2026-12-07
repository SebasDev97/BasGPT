import { useState } from 'react';
import type { ChatClient } from './api/chatClient';
import Composer from './components/Composer';
import Header from './components/Header';
import JumpToLatest from './components/JumpToLatest';
import MessageList from './components/MessageList';
import SettingsPanel from './components/SettingsPanel';
import { useChat } from './hooks/useChat';
import { useFollowScroll } from './hooks/useFollowScroll';
import type { ModelNames } from './lib/model';

interface AppProps {
    model: ModelNames;
    chatClient: ChatClient;
    defaultSystemPrompt: string;
}

export default function App({ model, chatClient, defaultSystemPrompt }: AppProps) {
    const chat = useChat(chatClient);
    const { ref: scrollRef, following, follow, handlers: scrollHandlers } = useFollowScroll();
    const [input, setInput] = useState('');
    const [systemPrompt, setSystemPrompt] = useState(defaultSystemPrompt);
    const [showSettings, setShowSettings] = useState(false);

    function send() {
        const prompt = input.trim();
        if (!prompt || chat.streaming) return;
        setInput('');
        follow();
        void chat.send(prompt, systemPrompt);
    }

    function newChat() {
        chat.reset();
        setInput('');
    }

    return (
        <div className="relative flex h-full flex-col">
            <Header
                settingsOpen={showSettings}
                onToggleSettings={() => setShowSettings((s) => !s)}
                onNewChat={newChat}
            />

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
