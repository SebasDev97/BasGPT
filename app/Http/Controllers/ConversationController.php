<?php

namespace App\Http\Controllers;

use App\Http\Resources\ConversationResource;
use App\Models\Conversation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class ConversationController extends Controller
{
    /**
     * All conversations, most recently active first.
     */
    public function index(): AnonymousResourceCollection
    {
        return ConversationResource::collection(Conversation::query()->latest('updated_at')->get());
    }

    /**
     * Start an empty conversation. It is titled by its first prompt.
     */
    public function store(): JsonResponse
    {
        return ConversationResource::make(Conversation::create())
            ->response()
            ->setStatusCode(Response::HTTP_CREATED);
    }

    /**
     * A conversation with all its exchanges.
     */
    public function show(Conversation $conversation): ConversationResource
    {
        return ConversationResource::make($conversation->load('exchanges'));
    }

    /**
     * Delete a conversation and its exchanges.
     */
    public function destroy(Conversation $conversation): Response
    {
        $conversation->delete();

        return response()->noContent();
    }
}
