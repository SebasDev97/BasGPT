import { type RefObject, useEffect } from 'react';

/** Grow a textarea with its content, up to `maxHeight` pixels. */
export function useAutoGrow(ref: RefObject<HTMLTextAreaElement | null>, value: string, maxHeight = 200): void {
    // Syncs with: the textarea's DOM height, measured from its scrollHeight.
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        el.style.height = 'auto';
        el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
    }, [ref, value, maxHeight]);
}
