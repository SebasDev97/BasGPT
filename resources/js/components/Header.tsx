import type { ReactNode } from 'react';
import IconButton from './IconButton';
import Logo from './Logo';

interface HeaderProps {
    sidebarOpen: boolean;
    onToggleSidebar: () => void;
    settingsOpen: boolean;
    onToggleSettings: () => void;
    onNewChat: () => void;
    /** Controls shown before the buttons, such as the model picker. */
    children?: ReactNode;
}

export default function Header({
    sidebarOpen,
    onToggleSidebar,
    settingsOpen,
    onToggleSettings,
    onNewChat,
    children,
}: HeaderProps) {
    return (
        <header className="flex items-center justify-between border-b border-cyan/20 bg-void/70 px-5 py-3 backdrop-blur">
            <div className="flex items-center gap-3">
                <IconButton label="Conversations" active={sidebarOpen} onClick={onToggleSidebar}>
                    <path d="M4 6h16M4 12h16M4 18h10" />
                </IconButton>
                <span className="size-2 animate-pulse bg-magenta shadow-[0_0_10px_var(--color-magenta)]" />
                <Logo className="text-lg" />
                <span className="hud-label hidden text-cyan/50 sm:inline">// NODE ONLINE</span>
            </div>
            <div className="flex items-center gap-1">
                {children}
                <IconButton label="System prompt" active={settingsOpen} onClick={onToggleSettings}>
                    <path d="M10.3 4.3a1.7 1.7 0 0 1 3.4 0l.1.6a1.7 1.7 0 0 0 2.5 1l.5-.3a1.7 1.7 0 0 1 2.4 2.4l-.3.5a1.7 1.7 0 0 0 1 2.5l.6.1a1.7 1.7 0 0 1 0 3.4l-.6.1a1.7 1.7 0 0 0-1 2.5l.3.5a1.7 1.7 0 0 1-2.4 2.4l-.5-.3a1.7 1.7 0 0 0-2.5 1l-.1.6a1.7 1.7 0 0 1-3.4 0l-.1-.6a1.7 1.7 0 0 0-2.5-1l-.5.3a1.7 1.7 0 0 1-2.4-2.4l.3-.5a1.7 1.7 0 0 0-1-2.5l-.6-.1a1.7 1.7 0 0 1 0-3.4l.6-.1a1.7 1.7 0 0 0 1-2.5l-.3-.5a1.7 1.7 0 0 1 2.4-2.4l.5.3a1.7 1.7 0 0 0 2.5-1z" />
                    <circle cx="12" cy="12" r="3" />
                </IconButton>
                <IconButton label="New chat" onClick={onNewChat}>
                    <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
                </IconButton>
            </div>
        </header>
    );
}
