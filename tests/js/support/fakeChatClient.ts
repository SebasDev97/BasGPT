import type { ChatClient, ChatEvent, StreamOptions } from '../../../resources/js/api/chatClient';

type QueueItem = { event: ChatEvent } | { end: true } | { error: Error };

export interface FakeStream {
    request: StreamOptions;
    emit(event: ChatEvent): void;
    finish(): void;
    fail(error: Error): void;
}

/**
 * What fetch throws on abort. Browsers throw a DOMException, which is an Error
 * there; jsdom's DOMException comes from another realm and is not, so the fake
 * throws a plain Error with the same name.
 */
function abortError(): Error {
    return Object.assign(new Error('Aborted'), { name: 'AbortError' });
}

/**
 * A chat client whose streams are driven by the test: each call to stream()
 * records a FakeStream to emit events, finish, or fail the reply. Aborting the
 * request's signal fails it with an AbortError, like fetch does.
 */
export function fakeChatClient() {
    const streams: FakeStream[] = [];

    const client: ChatClient = {
        stream(request) {
            const queue: QueueItem[] = [];
            let wake: (() => void) | null = null;
            const push = (item: QueueItem) => {
                queue.push(item);
                wake?.();
            };

            const stream: FakeStream = {
                request,
                emit: (event) => push({ event }),
                finish: () => push({ end: true }),
                fail: (error) => push({ error }),
            };
            request.signal?.addEventListener('abort', () => stream.fail(abortError()));
            streams.push(stream);

            return (async function* () {
                while (true) {
                    if (queue.length === 0) await new Promise<void>((resolve) => (wake = resolve));
                    const item = queue.shift();
                    if (!item) continue;
                    if ('error' in item) throw item.error;
                    if ('end' in item) return;
                    yield item.event;
                }
            })();
        },
    };

    function latest(): FakeStream {
        const stream = streams.at(-1);
        if (!stream) throw new Error('No chat request was sent.');
        return stream;
    }

    return { client, streams, latest };
}
