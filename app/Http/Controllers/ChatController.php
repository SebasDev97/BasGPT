<?php

namespace App\Http\Controllers;

use App\Chat\ChatModel;
use App\Http\Requests\ChatRequest;
use App\Http\Responses\NdjsonStreamResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ChatController extends Controller
{
    /**
     * Stream the model's reply to the conversation as newline-delimited JSON
     * (see App\Chat\ChatEvent for the format).
     */
    public function __invoke(ChatRequest $request, ChatModel $model): StreamedResponse
    {
        $messages = $request->chatMessages();

        return NdjsonStreamResponse::from(fn (): iterable => $model->stream($messages));
    }
}
