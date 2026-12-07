import { useState } from 'react';
import type { ChatClient } from './api/chatClient';
import type { ConversationClient } from './api/conversationClient';
import type { ModelClient } from './api/modelClient';
import Composer from './components/Composer';
import Header from './components/Header';
import JumpToLatest from './components/JumpToLatest';
import MessageList from './components/MessageList';
import ModelPicker from './components/ModelPicker';
import SettingsPanel from './components/SettingsPanel';
import Sidebar from './components/Sidebar';
import { useChat } from './hooks/useChat';
import { useConversations } from './hooks/useConversations';
import { useFollowScroll } from './hooks/useFollowScroll';
import { useModels } from './hooks/useModels';

/** Below this width the sidebar overlays the chat, so it starts closed. */
const WIDE_SCREEN_PX = 768;

interface AppProps {
    /** The model selected at start, e.g. "qwen3.5:9b". */
    defaultModel: string;
    chatClient: ChatClient;
    conversationClient: ConversationClient;
    modelClient: ModelClient;
    defaultSystemPrompt: string;
}

export default function App({
    defaultModel,
    chatClient,
    conversationClient,
    modelClient,
    defaultSystemPrompt,
}: AppProps) {
    const conversations = useConversations(conversationClient);
    const chat = useChat(chatClient, conversationClient, { onSaved: conversations.refresh });
    const { models, error: modelsError } = useModels(modelClient, defaultModel);
    const [model, setModel] = useState(defaultModel);
    const { ref: scrollRef, following, follow, handlers: scrollHandlers } = useFollowScroll();
    const [input, setInput] = useState('');
    const [systemPrompt, setSystemPrompt] = useState(defaultSystemPrompt);
    const [showSettings, setShowSettings] = useState(false);
    const [showSidebar, setShowSidebar] = useState(() => window.innerWidth >= WIDE_SCREEN_PX);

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

    function open(id: string) {
        follow();
        void chat.open(id);
    }

    async function remove(id: string) {
        if (id === chat.conversationId) newChat();
        await conversations.remove(id);
    }

    return (
        <div className="relative flex h-full flex-col">
            <Header
                sidebarOpen={showSidebar}
                onToggleSidebar={() => setShowSidebar((s) => !s)}
                settingsOpen={showSettings}
                onToggleSettings={() => setShowSettings((s) => !s)}
                onNewChat={newChat}
            >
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

            <div className="relative flex min-h-0 flex-1">
                {showSidebar && (
                    <Sidebar
                        conversations={conversations.conversations}
                        activeId={chat.conversationId}
                        error={conversations.error}
                        onOpen={open}
                        onDelete={(id) => void remove(id)}
                    />
                )}

                <div className="flex min-w-0 flex-1 flex-col">
                    <main
                        ref={scrollRef}
                        {...scrollHandlers}
                        className="relative flex-1 overflow-y-auto [overflow-anchor:none]"
                    >
                        <MessageList
                            exchanges={chat.exchanges}
                            streaming={chat.streaming}
                            model={model}
                            loading={chat.loading}
                            loadError={chat.loadError}
                        />
                    </main>

                    {!following && chat.exchanges.length > 0 && (
                        <JumpToLatest streaming={chat.streaming} onClick={follow} />
                    )}

                    <Composer
                        value={input}
                        onChange={setInput}
                        onSend={send}
                        onStop={chat.stop}
                        streaming={chat.streaming}
                    />
                </div>
            </div>
        </div>
    );
}
