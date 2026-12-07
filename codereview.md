# Code Review — BasGPT

**Scope:** all application code: `app/`, `routes/`, `bootstrap/`, `config/services.php`, `resources/js/`, `resources/views/`, `tests/`, and the README and `.env.example`. Framework config files that were not changed from the Laravel skeleton were not reviewed.
**Focus:** SOLID, clean code, Inversion of Control / Dependency Injection, plus any bugs found along the way.

The codebase is small: one controller of 113 lines (`ChatController`) and one React file of 445 lines (`App.jsx`). The code is readable and well commented. Its main structural problem is that each file does too much: nearly all backend logic is in one method, and nearly all frontend logic is in one component.

---

## Status (follow-up)

| # | Status |
|---|--------|
| 1 | **Fixed.** State is now a list of `{ id, prompt, reply }` exchanges, updated by id, so late updates from a cleared request do nothing. `reset()` also releases the streaming state. An `ErrorBoundary` wraps the app. |
| 2-4 | **Fixed.** `ChatRequest` (FormRequest), the `ChatModel` interface and `OllamaChatModel` (bound in `AppServiceProvider`, config injected), `NdjsonLineReader`, `ChatEvent`, and `NdjsonStreamResponse`. The controller is now 3 lines. |
| 5-6 | **Fixed.** `api/chatClient.js`, `hooks/useChat`, `useFollowScroll`, `useAutoGrow`, `lib/conversation.js`, `lib/model.js`, and `components/*`. `app.jsx` is the composition root: the model name, endpoint and default system prompt come from `#root` data attributes. |
| 7 | **Fixed.** `Role` enum, `ChatMessage`, `ChatEvent` (named constructors). |
| 8 | **Fixed.** The server emits an error when the stream ends without `done` or contains invalid JSON. It flushes the final line, and `read_timeout` is configurable. The client treats a close without `done` as an error. |
| 9 | **Fixed (backend).** `tests/Feature/ChatTest.php`, `tests/Unit/Chat/NdjsonLineReaderTest.php`, `tests/Feature/HomePageTest.php`. **Open (frontend):** adding Vitest is a new dependency, and the Boost guidelines require approval for that. |
| 10 | **Fixed.** `throttle:chat` (`CHAT_REQUESTS_PER_MINUTE`). Errors are reported server-side and a generic message is sent to the client. Total conversation length is limited (`config/chat.php`). |
| 11 | **Fixed.** Named constants and config, flattened nesting, a `.hud-label` class for the repeated label style. |
| 12 | **Mostly fixed.** The README is rewritten, models are aligned on `qwen3.5:9b`, the system prompt moved to `resources/prompts/default-system.md` (configurable), composer metadata is fixed, and the `inspire` command and example tests are removed. **Kept on purpose:** the `User` model, migrations and auth config. They are standard Laravel scaffolding, and deleting them is irreversible in a repo without git. |

---

## Summary

| # | Severity | Area | Finding |
|---|----------|------|---------|
| 1 | **Bug** | Frontend | Clicking "New chat" while a reply is streaming can crash the UI |
| 2 | High | SRP | `ChatController::__invoke` has at least 6 responsibilities |
| 3 | High | DIP / IoC | The controller is hard-wired to Ollama through facades and global helpers |
| 4 | High | OCP | Adding or swapping an LLM provider means editing the controller |
| 5 | High | SRP | `App` in `App.jsx` is a god component |
| 6 | Medium | IoC | Frontend dependencies (model name, endpoint, `fetch`) are hidden globals |
| 7 | Medium | Clean code | Arrays and strings stand in for domain types (primitive obsession) |
| 8 | Medium | Robustness | A stream that ends without `done`, or with malformed JSON, fails silently |
| 9 | Medium | Testing | `ChatController` and the streaming logic have no tests |
| 10 | Medium | Security | `/api/chat` has no auth or rate limit, and errors leak internal details |
| 11 | Low | Clean code | Magic numbers, deep nesting, closures inside closures |
| 12 | Low | Clean code | Unused skeleton code and out-of-date docs and metadata |

---

## 1. Bug: "New chat" during streaming can crash the UI

`resources/js/App.jsx:195-199`, `:102-107`, `:176-188`

`newChat()` calls `stop()` and then `setMessages([])`. The aborted `fetch` rejects later, in a microtask, so `send()`'s `catch` and `finally` run against the **empty** message list:

```js
const updateLast = (fn) => setMessages((prev) => {
    const next = [...prev];
    next[next.length - 1] = fn(next[next.length - 1]); // next[-1] === undefined
    return next;
});
```

- `catch` → `fn(undefined)` returns `{ stopped: true }` and writes it to `next[-1]`, which sets a non-index property on the array.
- `finally` → `(m) => m.thinkStart && ...` with `m === undefined` throws a **TypeError inside a state updater**. There is no error boundary, so React unmounts the whole app.

**Fix:** have `updateLast` do nothing when the list is empty. A better fix is to tag each request with an id and ignore updates from a stale request:

```js
const updateLast = (fn) => setMessages((prev) => {
    if (prev.length === 0) return prev;
    return [...prev.slice(0, -1), fn(prev.at(-1))];
});
```

Also add an error boundary around `<App />` so that one bad update cannot blank the page.

---

## 2. SRP: `ChatController::__invoke` does everything

`app/Http/Controllers/ChatController.php:18-112`

This single method:

1. validates the request (lines 20-29)
2. maps the request to the provider's message format, including the system prompt (31-37)
3. builds and configures an HTTP client: URL, timeouts, model, options (49-60)
4. reads configuration (52-56)
5. parses Ollama's NDJSON stream and buffers its lines (67-106)
6. translates Ollama chunks into the app's own protocol (`thinking`, `content`, `done`, `error`)
7. writes and flushes output and detects client aborts (40-46, 71-75)
8. builds the streamed HTTP response and its headers (107-111)

Each of these is a separate reason for the method to change. For example, a new Ollama response shape, a new client protocol, new validation rules, or a different provider would each require editing this method.

**Suggested split:**

| Responsibility | New home |
|---|---|
| Validation, plus the "last message must be from the user" rule | `App\Http\Requests\ChatRequest` (FormRequest, using `after()` or `withValidator`) |
| Request → domain messages | `ChatRequest::messages(): array<ChatMessage>` |
| Talking to the LLM | `App\Contracts\ChatModel` interface → `App\Services\Ollama\OllamaChatModel` |
| Parsing NDJSON lines | `App\Support\NdjsonLineReader` (a generator over a PSR `StreamInterface`) |
| Mapping Ollama chunks → events | inside `OllamaChatModel`, which yields `ChatEvent` objects |
| Writing NDJSON to the client | `App\Http\Responses\NdjsonStreamResponse` (or a small `NdjsonEmitter`) |

After the split, the controller only coordinates:

```php
public function __invoke(ChatRequest $request, ChatModel $model): StreamedResponse
{
    return NdjsonStreamResponse::from(
        $model->stream($request->messages(), $request->systemPrompt())
    );
}
```

---

## 3. DIP / IoC: hard-wired dependencies

`ChatController.php:49-60`

The high-level policy ("answer this conversation") depends directly on low-level details:

- The **`Http` facade**, a static service locator. The dependency is not visible in any constructor or method signature.
- **`config('services.ollama.*')`**, a global helper read three times in the middle of the logic. The controller knows the config key layout of one specific provider.
- **`response()->stream(...)`**, a global helper.
- **`echo` / `ob_flush()` / `flush()` / `connection_aborted()`**, direct calls to PHP's output globals. These are very hard to replace in a test.

None of this goes through the container: `AppServiceProvider::register()` (`app/Providers/AppServiceProvider.php:12-15`) is empty.

**Fix:** use an abstraction and bind it in the container.

```php
// app/Contracts/ChatModel.php
interface ChatModel
{
    /** @return iterable<ChatEvent> */
    public function stream(array $messages, ?string $system = null): iterable;
}

// AppServiceProvider::register()
$this->app->bind(ChatModel::class, fn ($app) => new OllamaChatModel(
    http: $app->make(\Illuminate\Http\Client\Factory::class),
    baseUrl: config('services.ollama.url'),
    model: config('services.ollama.model'),
    contextSize: config('services.ollama.num_ctx'),
));
```

With this in place:
- Config is read **once**, in the composition root, and passed in as constructor arguments.
- `OllamaChatModel` takes the `Http\Client\Factory` as a dependency instead of calling the facade, so tests can use `Http::fake()` or a plain fake `ChatModel`.
- The controller depends only on `ChatModel`.

---

## 4. OCP: closed to new providers

Ollama is built into the controller: the URL path `/api/chat`, the request body shape, `options.num_ctx`, and the response fields `message.thinking`, `message.content` and `done`. Supporting llama.cpp, LM Studio, OpenAI-compatible servers or a cloud API would mean editing or copying `__invoke`.

With the `ChatModel` interface from §3, a new provider becomes a new class plus a binding. The controller and the client protocol stay unchanged. A `services.chat.driver` config key, or Laravel's `Manager` pattern, would let you choose the provider through `.env`.

---

## 5. SRP: `App` is a god component

`resources/js/App.jsx:37-334`

One component of about 300 lines owns:

- conversation state, plus the rules for building history (lines 113-122)
- the HTTP call, the NDJSON stream parser, and the protocol handling (133-188)
- timing of the "thinking" phase (`thinkStart` / `thinkEnd`)
- the auto-scroll and follow behaviour, with an rAF loop and five event handlers (46-88)
- auto-growing the textarea (94-100)
- keyboard shortcuts
- the layout of the header, settings panel, message list, jump button and composer

**Suggested split:**

| Concern | Extract to |
|---|---|
| Streaming chat API | `api/chatClient.js`: `async function* streamChat({ messages, system, signal })` that yields parsed events |
| Conversation state and the send/stop/reset lifecycle | `hooks/useChat.js` |
| History construction (pairs, skipping failed replies) | a pure function `buildHistory(messages, nextText)`, which is easy to unit-test |
| Follow-scroll behaviour | `hooks/useFollowScroll.js` returns `{ ref, following, setFollow, handlers }` |
| Auto-grow textarea | `hooks/useAutoGrow.js` |
| UI pieces | `Header`, `SettingsPanel`, `MessageList`, `Composer` components |
| `DEFAULT_SYSTEM_PROMPT` (22 lines of content inside UI code) | its own module (`prompts/default.js`), or serve it from the backend or config |

`Message`, `Thinking`, `IconButton` and `Logo` are already separate components and are well scoped. They should move to their own files.

---

## 6. IoC on the frontend: hidden globals

- `App.jsx:31-35`: the module reads `document.getElementById('root').dataset.model` **when it is imported**. That is a side effect at module load, and it ties the component to a DOM element defined elsewhere. Importing `App.jsx` in a test or Storybook fails without that element.
  **Fix:** read the dataset in `app.jsx`, the composition root, and pass it down: `<App model={root.dataset.model} />`.
- `App.jsx:137`: `fetch('/api/chat', …)` is inlined, so both the endpoint and the transport are hard-coded. Inject a `chatClient` through props or context, or at least isolate it in a module as in §5.
- `MODEL_SHORT` is a module-level constant used inside `Message`, so it is another hidden dependency. Pass it as a prop.

---

## 7. Primitive obsession

- Messages are untyped `['role' => ..., 'content' => ...]` arrays in PHP and plain objects in JS. A `ChatMessage` value object and a `Role` enum (`User`, `Assistant`, `System`) would make the rules explicit. Today they are scattered string literals: `'in:user,assistant'`, `'system'`, `'user'`.
- The client protocol uses string keys (`content`, `thinking`, `done`, `error`) and is only documented in a docblock. Both sides encode it separately, PHP at lines 88-101 and JS at lines 158-173. A small `ChatEvent` type in PHP (with named constructors `ChatEvent::content()`, `::thinking()`, `::done()`, `::error()`) would make the contract explicit, and a matching JS doc or JSDoc typedef would cover the client.

---

## 8. Robustness of the stream

`ChatController.php:67-106`, `App.jsx:149-175`

- If Ollama closes the stream **without** a `done` chunk, the loop exits at EOF and emits nothing. The client never receives `done` or `error`.
- The frontend **ignores `done` entirely** (`App.jsx:158-173`). It treats a closed connection as success, so a truncated reply looks complete.
- `json_decode($line, true)` returns `null` for malformed lines, and the code then skips them silently. Use `JSON_THROW_ON_ERROR`, or at least log the line.
- Whatever is left in `$buffer` after EOF (a final line with no trailing `\n`) is discarded.
- `timeout(0)` means an Ollama server that hangs mid-stream keeps the PHP worker busy indefinitely. Consider a read or idle timeout.
- In the frontend, `JSON.parse(line)` can throw on a bad line. The `catch` turns that into a generic error, which is acceptable, but the user sees a raw parser message.

**Fix:** after EOF, if no terminal event was sent, emit `{"error": "Stream ended unexpectedly"}`. On the client, mark the reply as incomplete when the stream closes without `done`.

---

## 9. Missing tests

`tests/` contains only the two Laravel example tests. There is no coverage of:

- validation rules, including "last message must be from the user"
- message mapping, including system prompt injection
- stream translation: Ollama `thinking`/`content`/`done`/`error` → client events
- the error path when Ollama is unreachable

Because the code is shaped as it is (static facade, `echo`/`flush`, everything in one closure), it can only be tested end to end, with `Http::fake()` and by capturing output from a streamed response. After the refactor in §2 and §3, every piece could be unit-tested separately, and the controller test would need only a fake `ChatModel`.

On the frontend, `buildHistory` and the NDJSON parser are pure logic and good first candidates for tests (Vitest).

---

## 10. Security and operations

- **No auth and no rate limiting on `POST /api/chat`** (`routes/api.php:6`). This is acceptable for a strictly local app, but if the server is ever bound to `0.0.0.0` or put behind a tunnel, anyone who can reach it can use your GPU. Add `->middleware('throttle:…')` at minimum, and document that the app is local-only.
- **Error message leakage:** `'Could not reach Ollama: '.$e->getMessage()` (`ChatController.php:62`) sends Guzzle or cURL messages to the browser, including the internal Ollama URL. Log the exception with `report($e)` and send a generic message.
- **Large payloads:** validation allows 500 messages × 50,000 characters, about 25 MB per request, plus a 10,000-character system prompt. Consider a limit on the total size of the request.
- **Positive:** `react-markdown` does not render raw HTML by default, so model output cannot inject markup. Keep it that way: do not add `rehype-raw`.

---

## 11. Clean code: small issues

- **Magic numbers**
  - PHP: `1024` (read size), `5` (connect timeout), `500` / `50000` / `10000` (validation limits).
  - JS: `0.18` (scroll easing), `200` (max textarea height), `8` (follow threshold), `1` (distance epsilon).
  - Give them named constants, and put the PHP limits in config.
- **Nesting:** the stream closure is nested four levels deep (closure → while → while → if), and it defines another closure, `$emit`, inside itself. It also has five `return` statements. Extracting a line reader (a generator) and an emitter flattens this.
- **Repeated expressions:** `$chunk['message']['thinking'] ?? ''` and `$chunk['message']['content'] ?? ''` each appear twice. Assign them to locals.
- **Inline handlers with logic:** `App.jsx:260-261` puts follow logic in inline `onTouchMove` and `onPointerDown` lambdas, while the other gestures (`onWheel`, `onKeyNav`) have named handlers. Be consistent: move them all into the `useFollowScroll` hook.
- **`App.jsx:117-121`** pairs messages by index stride (`i += 2`). This silently depends on the invariant that messages always arrive in user/assistant pairs. A domain shape like `exchanges: [{ user, reply }]` would make that invariant structural.
- **Very long className strings** in the JSX, for example line 284 and 438. Consider small styled primitives or `@apply` utility classes in `app.css` for the repeated "cut" button styles.
- `Controller.php` is an empty abstract base class. This is harmless and conventional in Laravel.

---

## 12. Unused code, docs and metadata

- **Unused skeleton code:** the `User` model, `UserFactory`, `DatabaseSeeder`, the users/cache/jobs migrations, `config/auth.php` and the `inspire` command are not used by the app. Remove them, or keep them knowingly if auth is planned.
- **`composer.json`:** `name` is still `laravel/laravel` and `description` is "The skeleton application…". `allow-plugins` lists `pestphp/pest-plugin`, but Pest is not installed.
- **The README doesn't match the config:** the README says the model is `qwen3.5:9b`, while `.env.example` and the `config/services.php` default say `qwen2.5-coder:7b`.
- **The protocol docs are incomplete:** the README and the controller docblock list `content`, `done` and `error`, but not `thinking`.
- **Comments** in `App.jsx:30-35` give `devstral-small-2:24b` as the example model, which is a third model name.
- **The system prompt is tied to one user's setup** ("works mainly in Rust on Arch Linux and macOS"). If anyone else will use the app, this belongs in config or `.env`, not in the bundled JS.

---

## Suggested order of work

1. Fix the "New chat" crash (§1). It is small and the user sees it.
2. Handle a missing `done` on both sides (§8).
3. Extract `ChatRequest` and the `ChatModel` interface plus `OllamaChatModel`, bound in `AppServiceProvider` (§2-4).
4. Add feature tests with `Http::fake()` for the controller (§9).
5. Split `App.jsx` into an API module, hooks and components, and inject the model name and client from `app.jsx` (§5-6).
6. Clean up the README, metadata and skeleton code (§12).
