import { useState } from 'react';
import type { ConversationSummary } from '../api/conversationClient';

interface SidebarProps {
    conversations: ConversationSummary[];
    activeId: string | null;
    error: string | null;
    onOpen: (id: string) => void;
    onDelete: (id: string) => void;
}

const titleOf = (conversation: ConversationSummary) => conversation.title ?? 'Untitled chat';

/** The saved conversations. Deleting takes a second click to confirm. */
export default function Sidebar({ conversations, activeId, error, onOpen, onDelete }: SidebarProps) {
    const [confirmingId, setConfirmingId] = useState<string | null>(null);

    return (
        <nav
            aria-label="Conversations"
            className="absolute inset-y-0 left-0 z-20 flex w-64 shrink-0 flex-col border-r border-cyan/20 bg-panel/95 backdrop-blur md:static md:bg-panel/60"
        >
            <h2 className="hud-label px-4 pt-4 pb-2 text-magenta/80">// memory_banks</h2>
            {error && <p className="mx-4 mb-2 text-xs text-magenta">ERR :: {error}</p>}
            {conversations.length === 0 && !error && <p className="px-4 text-xs text-cyan/40">No saved chats yet.</p>}
            <ul className="flex-1 overflow-y-auto px-2 pb-4">
                {conversations.map((conversation) => {
                    const active = conversation.id === activeId;
                    const confirming = conversation.id === confirmingId;
                    return (
                        <li key={conversation.id} className="group flex items-center">
                            <button
                                type="button"
                                onClick={() => {
                                    setConfirmingId(null);
                                    onOpen(conversation.id);
                                }}
                                aria-current={active ? 'page' : undefined}
                                className={`min-w-0 flex-1 truncate border-l-2 px-3 py-2 text-left text-xs transition ${active ? 'border-cyan bg-cyan/10 text-cyan' : 'border-transparent text-[#d6d3e8]/70 hover:border-cyan/40 hover:text-cyan'}`}
                            >
                                {titleOf(conversation)}
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    if (confirming) {
                                        setConfirmingId(null);
                                        onDelete(conversation.id);
                                    } else {
                                        setConfirmingId(conversation.id);
                                    }
                                }}
                                onBlur={() => confirming && setConfirmingId(null)}
                                aria-label={
                                    confirming
                                        ? `Confirm delete "${titleOf(conversation)}"`
                                        : `Delete "${titleOf(conversation)}"`
                                }
                                className={`hud-label shrink-0 px-2 py-2 transition ${confirming ? 'text-magenta' : 'text-cyan/40 opacity-0 group-hover:opacity-100 hover:text-magenta focus:opacity-100'}`}
                            >
                                {confirming ? '[delete?]' : '×'}
                            </button>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
