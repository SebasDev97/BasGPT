export default function UserMessage({ text }: { text: string }) {
    return (
        <div className="flex flex-col items-end gap-1">
            <span className="hud-label text-magenta/70">user://</span>
            <div className="cut-sm max-w-[85%] border border-magenta/40 bg-magenta/10 px-4 py-2.5 text-sm whitespace-pre-wrap text-[#f3e9f0]">
                {text}
            </div>
        </div>
    );
}
