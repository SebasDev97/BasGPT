export default function Logo({ className = '', glitch = false }) {
    return (
        <h1
            data-text="BasGPT"
            className={`font-display font-black tracking-wider text-cyan neon-cyan ${glitch ? 'glitch' : ''} ${className}`}
        >
            Bas<span className="text-magenta neon-magenta">GPT</span>
        </h1>
    );
}
