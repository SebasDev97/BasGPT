# BasGPT

A minimal local chat app for Ollama, built with Laravel and React.

It is meant to run on your own machine. The API has no authentication (only a rate limit on replies), so don't expose it to a network you don't trust.

## Requirements

- PHP 8.5 or newer with the `pdo_pgsql` extension, and Composer
- PostgreSQL (the app and the tests each use their own database)
- Node.js 24 or newer (see `.nvmrc`)
- Ollama running with `qwen2.5-coder:7b` pulled (`ollama pull qwen2.5-coder:7b`), or any other model set in `OLLAMA_MODEL`

## First run

Create the database user and the two databases (the credentials match `.env.example` and `phpunit.xml`):

```sh
sudo -u postgres psql -c "CREATE ROLE basgpt LOGIN PASSWORD 'basgpt'"
sudo -u postgres createdb -O basgpt basgpt
sudo -u postgres createdb -O basgpt basgpt_test
```

Then install and migrate:

```sh
composer install
npm install
cp .env.example .env && php artisan key:generate
php artisan migrate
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
OLLAMA_MODEL=qwen2.5-coder:7b
OLLAMA_NUM_CTX=8192          # context window in tokens; higher = longer memory, more GPU memory
OLLAMA_TEMPERATURE=0.3       # lower = fewer invented details; empty = the model's own default
OLLAMA_CONNECT_TIMEOUT=5     # seconds
OLLAMA_READ_TIMEOUT=300      # seconds to wait for the next piece of a reply
OLLAMA_LIST_TIMEOUT=10       # seconds to wait for the model list

CHAT_REQUESTS_PER_MINUTE=30
CHAT_REPLY_TOKENS=2048       # context tokens kept free for the reply
CHAT_SYSTEM_PROMPT_PATH=     # defaults to resources/prompts/default-system.md
```

Request size limits are in `config/chat.php`. A conversation must fit in `OLLAMA_NUM_CTX` minus `CHAT_REPLY_TOKENS`
(estimated at 3 characters per token); past that the app asks for a new chat, because Ollama would otherwise silently
drop the oldest messages.

## How it works

- `GET /api/models` lists the models Ollama has pulled: `{ "models": ["qwen2.5-coder:7b", ...] }`, or a 503 when Ollama
  can't be reached. The header has a picker for them; `OLLAMA_MODEL` is selected at start.
- Conversations are saved. The sidebar lists them, most recently active first; open one to continue it. "New chat"
  starts a new one, which is saved with its first prompt.
- The server sends the whole conversation to the model with every prompt, so the model remembers earlier messages.

### Conversations API

Conversations are kept in Postgres. The server keeps the history, so a client only sends the new prompt.

| Request                                  | Does                                                                     |
| ---------------------------------------- | ------------------------------------------------------------------------ |
| `GET /api/conversations`                 | Lists conversations, most recently active first                          |
| `POST /api/conversations`                | Starts an empty conversation (`201`); its first prompt becomes its title |
| `GET /api/conversations/{id}`            | A conversation with its exchanges                                        |
| `DELETE /api/conversations/{id}`         | Deletes a conversation and its exchanges (`204`)                         |
| `POST /api/conversations/{id}/exchanges` | Takes `{ prompt, model, system }` and streams the reply (see below)      |

An exchange is a prompt and its reply, with a `status`: `streaming`, `done`, `stopped` or `failed`. The reply is saved
as it streams: if the client disconnects, the exchange is saved as `stopped` with what arrived so far. The history sent
to the model is every `done` or `stopped` exchange that has reply text.

The reply streams back as NDJSON: `{"thinking": "..."}` chunks (thinking models only) and `{"content": "..."}` chunks,
then exactly one `{"done": true}` or `{"error": "..."}`.

### Backend (`app/`)

- `Http/Controllers/ExchangeController` connects the pieces below. `ConversationController` and `ModelController`
  serve the conversations and the model list.
- `Http/Requests/StoreExchangeRequest` validates a prompt and turns it, with the history, into `Chat\ChatMessage`s.
- `Chat\ChatModel` is the interface for a language model. `Chat\Ollama\OllamaChatModel` implements it and is
  bound in `Providers/AppServiceProvider`. To use another provider, implement the interface and change the binding.
  `Chat\ModelCatalog` (implemented by `Chat\Ollama\OllamaModelCatalog`) lists the models in the same way.
- `Http/Responses/NdjsonStreamResponse` writes `Chat\ChatEvent`s to the browser.
- `Models/Conversation` and `Models/Exchange` store conversations. `Conversation::history()` builds the earlier
  messages. `Chat\ReplyRecorder` saves a reply on its exchange as it streams.

### Frontend (`resources/js/`, TypeScript)

- `main.tsx` is the composition root: it reads the default model, endpoints and default system prompt from `#root` and passes them in.
- `api/chatClient.ts` sends a prompt and parses the streamed reply. `api/conversationClient.ts` lists, opens and
  deletes conversations.
- `hooks/useChat.ts` holds the open conversation: sending, stopping, opening and starting a new one.
  `hooks/useConversations.ts` holds the sidebar's list.
- `api/modelClient.ts` and `hooks/useModels.ts` load the model list for the picker.
- `lib/` contains pure helpers. `components/` contains the UI.

## Tests and checks

```sh
php artisan test           # PHPUnit
composer analyse           # Larastan (PHPStan)
vendor/bin/pint            # PHP code style
npm run lint               # ESLint
npm run types              # TypeScript
npm test                   # Vitest
npm run format             # Prettier
```

`npm install` enables two git hooks in `.githooks/`: `pre-commit` runs these checks on staged files, and `commit-msg`
checks that the message follows [Conventional Commits](https://www.conventionalcommits.org/) (`feat: ...`, `fix: ...`).
CI (`.github/workflows/ci.yml`) runs all of them, plus `composer audit` and `npm audit`, on every push and pull request.
