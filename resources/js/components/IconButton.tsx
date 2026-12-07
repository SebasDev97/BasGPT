import type { ReactNode } from 'react';

interface IconButtonProps {
    label: string;
    active?: boolean;
    onClick: () => void;
    /** SVG shapes drawn on a 24×24 viewBox. */
    children: ReactNode;
}

export default function IconButton({ label, active = false, onClick, children }: IconButtonProps) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-label={label}
            title={label}
            className={`cut-sm grid size-9 place-items-center border transition hover:border-cyan/60 hover:text-cyan hover:shadow-[0_0_12px_rgb(0_240_255/0.3)] ${active ? 'border-cyan/60 text-cyan' : 'border-cyan/15 text-cyan/50'}`}
        >
            <svg
                viewBox="0 0 24 24"
                className="size-[18px]"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="square"
                strokeLinejoin="miter"
            >
                {children}
            </svg>
        </button>
    );
}
