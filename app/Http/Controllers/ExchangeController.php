<?php

namespace App\Http\Controllers;

use App\Chat\ChatModel;
use App\Chat\ReplyRecorder;
use App\Http\Requests\StoreExchangeRequest;
use App\Http\Responses\NdjsonStreamResponse;
use App\Models\Conversation;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ExchangeController extends Controller
{
    /**
     * Ask the model about a new prompt and stream the reply as
     * newline-delimited JSON (see App\Chat\ChatEvent), saving it as it goes.
     */
    public function store(
        StoreExchangeRequest $request,
        Conversation $conversation,
        ChatModel $chatModel,
        ReplyRecorder $recorder,
    ): StreamedResponse {
        $messages = $request->chatMessages();
        $model = $request->requestedModel();
        $exchange = $conversation->startExchange($request->prompt(), $model);

        return NdjsonStreamResponse::from(
            fn (): iterable => $recorder->record($exchange, $chatModel->stream($messages, $model)),
        );
    }
}
