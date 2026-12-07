import type { Exchange } from '../lib/conversation';
import { describeModel } from '../lib/model';
import Logo from './Logo';
import Reply from './Reply';
import UserMessage from './UserMessage';

interface MessageListProps {
    exchanges: Exchange[];
    streaming: boolean;
    /** The model picked for the next message, named on the start screen. */
    model: string;
    loading: boolean;
    loadError: string | null;
}

export default function MessageList({ exchanges, streaming, model, loading, loadError }: MessageListProps) {
    if (loadError) {
        return (
            <div className="flex h-full items-center justify-center px-6">
                <p className="cut-sm border border-magenta/50 bg-magenta/10 px-3 py-2 text-xs text-magenta">
                    ERR :: {loadError}
                </p>
            </div>
        );
    }

    if (loading) {
        return (
            <div className="flex h-full items-center justify-center text-xs tracking-widest text-cyan/70 uppercase">
                loading<span className="animate-pulse">_</span>
            </div>
        );
    }

    if (exchanges.length === 0) {
        return (
            <div className="flex h-full flex-col items-center justify-center gap-5 px-6 text-center">
                <Logo className="text-5xl sm:text-7xl" glitch />
                <div className="h-px w-48 bg-gradient-to-r from-transparent via-magenta to-transparent" />
                <p className="text-xs tracking-[0.35em] text-acid/80 uppercase">{describeModel(model).label}</p>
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
                        modelShort={describeModel(exchange.model).short}
                    />
                </div>
            ))}
        </div>
    );
}
