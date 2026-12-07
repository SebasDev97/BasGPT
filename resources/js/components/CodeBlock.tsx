import { type ReactNode, useEffect, useRef, useState } from 'react';
import { copyText } from '../lib/clipboard';

type CopyState = 'idle' | 'copied' | 'failed';

/** How long "[copied]" or "[copy failed]" shows before the button resets. */
export const COPY_FEEDBACK_MS = 1500;

const LABELS: Record<CopyState, string> = {
    idle: '[copy]',
    copied: '[copied]',
    failed: '[copy failed]',
};

interface CodeBlockProps {
    className?: string;
    children?: ReactNode;
}

/** A fenced code block (replaces react-markdown's <pre>) with a copy button. */
export default function CodeBlock({ className, children }: CodeBlockProps) {
    const preRef = useRef<HTMLPreElement>(null);
    const [state, setState] = useState<CopyState>('idle');

    // Syncs with: a browser timer that resets the label after copy feedback.
    useEffect(() => {
        if (state === 'idle') return;
        const timer = setTimeout(() => setState('idle'), COPY_FEEDBACK_MS);
        return () => clearTimeout(timer);
    }, [state]);

    async function copy() {
        // textContent drops the highlighting markup. Trim the trailing newline
        // so a pasted shell command does not run straight away.
        const text = (preRef.current?.textContent ?? '').trimEnd();
        try {
            await copyText(text);
            setState('copied');
        } catch {
            setState('failed');
        }
    }

    return (
        <div className="group relative">
            <pre ref={preRef} className={className}>
                {children}
            </pre>
            <button
                type="button"
                onClick={() => void copy()}
                aria-label="Copy code"
                className={`hud-label absolute top-2 right-2 transition group-hover:opacity-100 hover:text-cyan ${state === 'failed' ? 'text-magenta' : 'text-cyan/60'} ${state === 'idle' ? 'opacity-60' : 'opacity-100'}`}
            >
                {LABELS[state]}
            </button>
        </div>
    );
}
