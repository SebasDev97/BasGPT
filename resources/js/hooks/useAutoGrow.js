import { useEffect } from 'react';

/** Grow a textarea with its content, up to `maxHeight` pixels. */
export function useAutoGrow(ref, value, maxHeight = 200) {
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        el.style.height = 'auto';
        el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
    }, [ref, value, maxHeight]);
}
