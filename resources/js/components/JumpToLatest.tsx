export default function JumpToLatest({ streaming, onClick }: { streaming: boolean; onClick: () => void }) {
    return (
        <div className="pointer-events-none relative z-10 -mt-12 flex h-12 justify-center">
            <button
                type="button"
                onClick={onClick}
                className="cut-sm pointer-events-auto self-start border border-cyan/50 bg-void/90 px-3 py-1.5 text-[10px] tracking-[0.25em] text-cyan uppercase shadow-[0_0_15px_rgb(0_240_255/0.25)] backdrop-blur transition hover:bg-cyan hover:text-void"
            >
                ▾ {streaming ? 'Live feed' : 'Latest'}
            </button>
        </div>
    );
}
