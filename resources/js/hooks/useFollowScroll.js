import { useEffect, useRef, useState } from 'react';

// Fraction of the remaining distance scrolled per frame while following.
const EASING = 0.18;
// Scrolling to within this many pixels of the bottom resumes following.
const RESUME_THRESHOLD_PX = 8;
const UP_KEYS = ['ArrowUp', 'PageUp', 'Home'];

function distanceToBottom(el) {
    return el.scrollHeight - el.clientHeight - el.scrollTop;
}

/**
 * Keeps a scroll container glued to its bottom while content streams in.
 * Any upward gesture stops following; returning to the bottom resumes it.
 * Easing every frame (instead of jumping on every token) keeps the motion
 * smooth when tokens arrive in bursts.
 */
export function useFollowScroll() {
    const ref = useRef(null);
    const followRef = useRef(true);
    const [following, setFollowing] = useState(true);

    function setFollow(value) {
        followRef.current = value;
        setFollowing(value);
    }

    function unfollow() {
        if (followRef.current) setFollow(false);
    }

    useEffect(() => {
        let frame;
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

    const handlers = {
        onWheel: (e) => e.deltaY < 0 && unfollow(),
        onKeyDown: (e) => UP_KEYS.includes(e.key) && unfollow(),
        onTouchMove: unfollow,
        onPointerDown: (e) => e.target === e.currentTarget && unfollow(),
        onScroll: () => {
            if (!followRef.current && distanceToBottom(ref.current) < RESUME_THRESHOLD_PX) setFollow(true);
        },
    };

    return { ref, following, follow: () => setFollow(true), handlers };
}
