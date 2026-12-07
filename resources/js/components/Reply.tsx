import Markdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import remarkGfm from 'remark-gfm';
import { type Reply as ReplyState, thinkingSeconds } from '../lib/conversation';
import CodeBlock from './CodeBlock';
import Thinking from './Thinking';

// Raw HTML in model output is not rendered (no rehype-raw): keep it that way.
interface ReplyProps {
    reply: ReplyState;
    live: boolean;
    modelShort: string;
}

export default function Reply({ reply, live, modelShort }: ReplyProps) {
    const waiting = live && !reply.content && !reply.thinking;
    const reasoning = live && !reply.content && !!reply.thinking;
    const showAnswer = reply.content || !reply.thinking;

    return (
        <div className="flex flex-col gap-1">
            <span className="hud-label text-cyan/70">{modelShort}://</span>
            <div className="border-l-2 border-cyan/60 pl-4 text-sm">
                {reply.thinking && (
                    <Thinking text={reply.thinking} active={reasoning} seconds={thinkingSeconds(reply)} />
                )}
                {waiting ? (
                    <div className="py-1 text-xs tracking-widest text-cyan/70 uppercase">
                        processing<span className="animate-pulse">_</span>
                    </div>
                ) : (
                    showAnswer && (
                        <div
                            className={`prose prose-sm max-w-none prose-headings:font-display prose-p:leading-relaxed prose-code:before:content-none prose-code:after:content-none prose-pre:my-3 ${live ? 'streaming' : ''}`}
                        >
                            <Markdown
                                remarkPlugins={[remarkGfm]}
                                rehypePlugins={[rehypeHighlight]}
                                components={{ pre: CodeBlock }}
                            >
                                {reply.content}
                            </Markdown>
                        </div>
                    )
                )}
                {reply.stopped && <p className="hud-label mt-2 text-acid/70">// transmission aborted</p>}
                {reply.error && (
                    <p className="cut-sm mt-2 border border-magenta/50 bg-magenta/10 px-3 py-2 text-xs text-magenta">
                        ERR :: {reply.error}
                    </p>
                )}
            </div>
        </div>
    );
}
