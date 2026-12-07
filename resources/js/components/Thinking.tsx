import { useState } from 'react';

// The model's reasoning: open while it is being streamed, folded away once
// the answer starts. Click the header to expand or collapse it.
interface ThinkingProps {
    text: string;
    active: boolean;
    seconds: number | null;
}

export default function Thinking({ text, active, seconds }: ThinkingProps) {
    const [open, setOpen] = useState(active);
    const [wasActive, setWasActive] = useState(active);

    if (active !== wasActive) {
        setWasActive(active);
        setOpen(active);
    }

    return (
        <div className="mb-3">
            <button
                type="button"
                onClick={() => setOpen((o) => !o)}
                className="hud-label flex items-center gap-2 py-1 text-acid/70 transition hover:text-acid"
            >
                <span className={`inline-block transition-transform ${open ? 'rotate-90' : ''}`}>▸</span>
                {active ? (
                    <span>
                        thinking<span className="animate-pulse">_</span>
                    </span>
                ) : (
                    <span>{seconds ? `thought for ${seconds}s` : 'thoughts'}</span>
                )}
            </button>
            {open && (
                <div className="mt-1 border-l border-acid/30 pl-3 text-xs leading-relaxed whitespace-pre-wrap text-cyan/50">
                    {text}
                </div>
            )}
        </div>
    );
}
