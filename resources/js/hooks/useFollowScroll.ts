import {
    type KeyboardEvent,
    type PointerEvent,
    type RefObject,
    type UIEventHandler,
    type WheelEvent,
    useEffect,
    useRef,
    useState,
} from 'react';

// Fraction of the remaining distance scrolled per frame while following.
const EASING = 0.18;
// Scrolling to within this many pixels of the bottom resumes following.
const RESUME_THRESHOLD_PX = 8;
const UP_KEYS = ['ArrowUp', 'PageUp', 'Home'];

function distanceToBottom(el: Element): number {
    return el.scrollHeight - el.clientHeight - el.scrollTop;
}

/**
 * Keeps a scroll container glued to its bottom while content streams in.
 * Any upward gesture stops following; returning to the bottom resumes it.
 * Easing every frame (instead of jumping on every token) keeps the motion
 * smooth when tokens arrive in bursts.
 */
export interface FollowScroll {
    ref: RefObject<HTMLElement | null>;
    following: boolean;
    follow: () => void;
    handlers: {
        onWheel: (e: WheelEvent) => void;
        onKeyDown: (e: KeyboardEvent) => void;
        onTouchMove: () => void;
        onPointerDown: (e: PointerEvent) => void;
        onScroll: UIEventHandler;
    };
}

export function useFollowScroll(): FollowScroll {
    const ref = useRef<HTMLElement>(null);
    const followRef = useRef(true);
    const [following, setFollowing] = useState(true);

    function setFollow(value: boolean): void {
        followRef.current = value;
        setFollowing(value);
    }

    function unfollow(): void {
        if (followRef.current) setFollow(false);
    }

    // Syncs with: a requestAnimationFrame loop that eases the container's scroll position.
    useEffect(() => {
        let frame: number;
        const tick = () => {
            const el = ref.current;
            if (el && followRef.current) {
                const distance = distanceToBottom(el);
                if (distance > 1) el.scrollTop += Math.max(1, Math.ceil(distance * EASING));
            }
            frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(frame);
    }, []);

    const handlers: FollowScroll['handlers'] = {
        onWheel: (e) => {
            if (e.deltaY < 0) unfollow();
        },
        onKeyDown: (e) => {
            if (UP_KEYS.includes(e.key)) unfollow();
        },
        onTouchMove: unfollow,
        onPointerDown: (e) => {
            if (e.target === e.currentTarget) unfollow();
        },
        onScroll: (e) => {
            if (!followRef.current && distanceToBottom(e.currentTarget) < RESUME_THRESHOLD_PX) setFollow(true);
        },
    };

    return { ref, following, follow: () => setFollow(true), handlers };
}
