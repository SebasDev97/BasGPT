# To do

## Rename conversations and generate titles

A conversation's title is now its first prompt, cut to 60 characters (`Conversation::startExchange()`).

- [ ] Rename a conversation from the sidebar.
    - Add `PATCH /api/conversations/{id}` with `{ title }`: `ConversationController@update` with a form request
      (required, string, max 255). The route is excluded with `->except('update')` in `routes/api.php`.
    - Add `rename(id, title)` to `api/conversationClient.ts` and `useConversations`.
    - In `Sidebar.tsx`: an inline text field (Enter saves, Escape cancels), started from a rename button next to delete.
- [ ] Generate a title with the model after the first reply.
    - Add a separate interface, such as `Chat\TitleGenerator` with an Ollama implementation, bound in
      `AppServiceProvider`. It asks the model for a short title of the first prompt and reply, without streaming.
    - Run it after the first exchange is `done`, as a queued job so the reply isn't delayed.
    - Keep the prompt-based title as the fallback, and never overwrite a title the user chose. This needs a way to tell
      them apart, such as a `title_source` column (`prompt`, `generated` or `user`).
    - The sidebar picks up the new title on its next refresh. It may need a refresh shortly after the reply ends.
- [ ] Tests: the rename endpoint (including validation), the title job with `Http::fake()`, not overwriting a
      user-chosen title, and rename in the sidebar (Vitest).

## Regenerate the last reply

- [ ] A regenerate button under the last reply, shown when no reply is streaming.
- [ ] Backend: replace the last exchange's reply instead of adding a new exchange.
    - Add `POST /api/conversations/{id}/exchanges/{exchange}/regenerate` with `{ model, system }`. Only allow the
      conversation's last exchange (`422` otherwise).
    - Reset the exchange (`status` back to `streaming`, empty content, thinking and error, the new model), then stream
      it through `ReplyRecorder`, as `ExchangeController@store` does.
    - The history is every exchange before this one, so `Conversation::history()` needs a way to exclude it.
- [ ] Frontend: the exchange keeps its id. Live exchanges have a `local-…` id until the conversation is reloaded, so
      the stream needs to send back the saved exchange id, for example as a first `{"exchange": 12}` event.
- [ ] The model picker's current choice is used, so a reply can be regenerated with a different model.
- [ ] Tests: regenerating replaces the reply and sends the right history, only the last exchange is allowed, and the
      button's states in the UI.
