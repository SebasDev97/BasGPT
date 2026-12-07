export default function Logo({ className = '', glitch = false }: { className?: string; glitch?: boolean }) {
    return (
        <h1
            data-text="BasGPT"
            className={`neon-cyan font-display font-black tracking-wider text-cyan ${glitch ? 'glitch' : ''} ${className}`}
        >
            Bas<span className="neon-magenta text-magenta">GPT</span>
        </h1>
    );
}
