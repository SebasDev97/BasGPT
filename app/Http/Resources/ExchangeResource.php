<?php

namespace App\Http\Resources;

use App\Models\Exchange;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Exchange
 */
class ExchangeResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'prompt' => $this->prompt,
            'model' => $this->model,
            'status' => $this->status,
            'content' => $this->content,
            'thinking' => $this->thinking,
            'thinking_ms' => $this->thinking_ms,
            'error' => $this->error,
            'created_at' => $this->created_at,
        ];
    }
}
