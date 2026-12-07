# BasGPT

A minimal local chat app for Ollama, built with Laravel and React.

It is meant to run on your own machine. `/api/chat` has no authentication (only a rate limit), so don't expose it to a network you don't trust.

## Requirements

- PHP 8.3 or newer, with Composer
- Node.js
- Ollama running with `qwen3.5:9b` pulled (`ollama pull qwen3.5:9b`), or any other model set in `OLLAMA_MODEL`

## First run

```sh
composer install
npm install
```

## Start

```sh
composer dev
```

Then open http://localhost:8000.

To run without Vite (from a production build):

```sh
npm run build
php artisan serve
```

## Config

Set these in `.env` (defaults shown):

```
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=qwen3.5:9b
OLLAMA_NUM_CTX=8192          # context window in tokens; higher = longer memory, more GPU memory
OLLAMA_CONNECT_TIMEOUT=5     # seconds
OLLAMA_READ_TIMEOUT=300      # seconds to wait for the next piece of a reply

CHAT_REQUESTS_PER_MINUTE=30
CHAT_SYSTEM_PROMPT_PATH=     # defaults to resources/prompts/default-system.md
```

Request size limits are in `config/chat.php`.

## How it works

- `POST /api/chat` takes `{ messages: [{ role, content }, ...], system }`. The last message must be from the user.
  The reply streams back as NDJSON: `{"thinking": "..."}` chunks (thinking models only) and `{"content": "..."}` chunks,
  then exactly one `{"done": true}` or `{"error": "..."}`.
- The whole conversation is sent with every message, so the model remembers earlier messages.
  "New chat" clears it.

### Backend (`app/`)

- `Http/Controllers/ChatController` connects the pieces below.
- `Http/Requests/ChatRequest` validates the request and turns it into `Chat\ChatMessage`s.
- `Chat\ChatModel` is the interface for a language model. `Chat\Ollama\OllamaChatModel` implements it and is
  bound in `Providers/AppServiceProvider`. To use another provider, implement the interface and change the binding.
- `Http/Responses/NdjsonStreamResponse` writes `Chat\ChatEvent`s to the browser.

### Frontend (`resources/js/`)

- `app.jsx` is the composition root: it reads the model name, endpoint and default system prompt from `#root` and passes them in.
- `api/chatClient.js` handles the HTTP request and stream parsing. `hooks/useChat.js` holds the conversation state.
- `lib/` contains pure helpers. `components/` contains the UI.

## Tests

```sh
php artisan test
```
