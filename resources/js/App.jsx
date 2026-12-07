import { useState } from 'react';
import Composer from './components/Composer';
import Header from './components/Header';
import JumpToLatest from './components/JumpToLatest';
import MessageList from './components/MessageList';
import SettingsPanel from './components/SettingsPanel';
import { useChat } from './hooks/useChat';
import { useFollowScroll } from './hooks/useFollowScroll';

/**
 * @param {object} props
 * @param {{ label: string, short: string }} props.model  display names (lib/model.js)
 * @param {{ stream: Function }} props.chatClient          from api/chatClient.js
 * @param {string} props.defaultSystemPrompt
 */
export default function App({ model, chatClient, defaultSystemPrompt }) {
    const chat = useChat(chatClient);
    const scroll = useFollowScroll();
    const [input, setInput] = useState('');
    const [systemPrompt, setSystemPrompt] = useState(defaultSystemPrompt);
    const [showSettings, setShowSettings] = useState(false);

    function send() {
        const prompt = input.trim();
        if (!prompt || chat.streaming) return;
        setInput('');
        scroll.follow();
        chat.send(prompt, systemPrompt);
    }

    function newChat() {
        chat.reset();
        setInput('');
    }

    return (
        <div className="relative flex h-full flex-col">
            <Header settingsOpen={showSettings} onToggleSettings={() => setShowSettings((s) => !s)} onNewChat={newChat} />

            {showSettings && (
                <SettingsPanel
                    systemPrompt={systemPrompt}
                    onChange={setSystemPrompt}
                    onReset={() => setSystemPrompt(defaultSystemPrompt)}
                />
            )}

            <main ref={scroll.ref} {...scroll.handlers} className="relative flex-1 overflow-y-auto [overflow-anchor:none]">
                <MessageList exchanges={chat.exchanges} streaming={chat.streaming} model={model} />
            </main>

            {!scroll.following && chat.exchanges.length > 0 && (
                <JumpToLatest streaming={chat.streaming} onClick={scroll.follow} />
            )}

            <Composer value={input} onChange={setInput} onSend={send} onStop={chat.stop} streaming={chat.streaming} />
        </div>
    );
}
