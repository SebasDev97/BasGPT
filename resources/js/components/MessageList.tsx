import type { Exchange } from '../lib/conversation';
import type { ModelNames } from '../lib/model';
import Logo from './Logo';
import Reply from './Reply';
import UserMessage from './UserMessage';

interface MessageListProps {
    exchanges: Exchange[];
    streaming: boolean;
    model: ModelNames;
}

export default function MessageList({ exchanges, streaming, model }: MessageListProps) {
    if (exchanges.length === 0) {
        return (
            <div className="flex h-full flex-col items-center justify-center gap-5 px-6 text-center">
                <Logo className="text-5xl sm:text-7xl" glitch />
                <div className="h-px w-48 bg-gradient-to-r from-transparent via-magenta to-transparent" />
                <p className="text-xs tracking-[0.35em] text-acid/80 uppercase">{model.label}</p>
            </div>
        );
    }

    return (
        <div className="mx-auto flex max-w-3xl flex-col gap-7 px-5 py-8">
            {exchanges.map((exchange, i) => (
                <div key={exchange.id} className="flex flex-col gap-7">
                    <UserMessage text={exchange.prompt} />
                    <Reply
                        reply={exchange.reply}
                        live={streaming && i === exchanges.length - 1}
                        modelShort={model.short}
                    />
                </div>
            ))}
        </div>
    );
}
