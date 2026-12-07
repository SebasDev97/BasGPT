import { type KeyboardEvent, useEffect, useRef } from 'react';
import { useAutoGrow } from '../hooks/useAutoGrow';

const MAX_INPUT_HEIGHT_PX = 200;

interface ComposerProps {
    value: string;
    onChange: (value: string) => void;
    onSend: () => void;
    onStop: () => void;
    streaming: boolean;
}

export default function Composer({ value, onChange, onSend, onStop, streaming }: ComposerProps) {
    const inputRef = useRef<HTMLTextAreaElement>(null);
    useAutoGrow(inputRef, value, MAX_INPUT_HEIGHT_PX);

    // Syncs with: DOM focus, so the user can type again once a reply finishes.
    useEffect(() => {
        if (!streaming) inputRef.current?.focus();
    }, [streaming]);

    function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>): void {
        if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            onSend();
        }
    }

    return (
        <footer className="px-5 pt-2 pb-5">
            <div className="cut mx-auto max-w-3xl bg-cyan/30 p-px transition focus-within:bg-cyan focus-within:shadow-[0_0_25px_rgb(0_240_255/0.35)]">
                <div className="cut flex items-end gap-2 bg-panel p-2">
                    <span className="neon-cyan py-2 pl-2 text-cyan select-none">&gt;</span>
                    <textarea
                        ref={inputRef}
                        rows={1}
                        value={value}
                        onChange={(e) => onChange(e.target.value)}
                        onKeyDown={onKeyDown}
                        disabled={streaming}
                        placeholder="jack in and type…"
                        className="flex-1 resize-none bg-transparent py-2 pr-2 text-sm text-[#e8e6f5] caret-magenta outline-none placeholder:text-cyan/30 disabled:opacity-50"
                    />
                    {streaming ? (
                        <button
                            type="button"
                            onClick={onStop}
                            aria-label="Stop"
                            title="Stop"
                            className="cut-sm h-9 bg-magenta px-3 text-[11px] font-bold tracking-widest text-void uppercase shadow-[0_0_15px_var(--color-magenta)] transition hover:brightness-125"
                        >
                            ■ Abort
                        </button>
                    ) : (
                        <button
                            type="button"
                            onClick={onSend}
                            disabled={!value.trim()}
                            aria-label="Send"
                            title="Send"
                            className="cut-sm h-9 bg-cyan px-3 text-[11px] font-bold tracking-widest text-void uppercase transition hover:shadow-[0_0_15px_var(--color-cyan)] disabled:bg-cyan/10 disabled:text-cyan/30 disabled:shadow-none"
                        >
                            Exec ▸
                        </button>
                    )}
                </div>
            </div>
            <p className="mt-2 text-center text-[10px] tracking-widest text-cyan/30 uppercase">
                Enter = send · Shift+Enter = newline · New chat = wipe memory
            </p>
        </footer>
    );
}
