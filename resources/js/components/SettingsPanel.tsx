interface SettingsPanelProps {
    systemPrompt: string;
    onChange: (value: string) => void;
    onReset: () => void;
}

export default function SettingsPanel({ systemPrompt, onChange, onReset }: SettingsPanelProps) {
    return (
        <div className="border-b border-magenta/30 bg-panel/90 px-5 py-4">
            <div className="mx-auto max-w-3xl">
                <div className="mb-2 flex items-center justify-between">
                    <label
                        htmlFor="system"
                        className="neon-magenta text-[11px] tracking-[0.25em] text-magenta uppercase"
                    >
                        &gt; System_prompt
                    </label>
                    <button
                        type="button"
                        className="text-[11px] tracking-widest text-cyan/50 uppercase transition hover:text-cyan"
                        onClick={onReset}
                    >
                        [Reset]
                    </button>
                </div>
                <textarea
                    id="system"
                    rows={3}
                    value={systemPrompt}
                    onChange={(e) => onChange(e.target.value)}
                    className="cut-sm w-full resize-y border border-cyan/30 bg-void px-3 py-2 text-sm text-cyan outline-none focus:border-cyan"
                />
            </div>
        </div>
    );
}
