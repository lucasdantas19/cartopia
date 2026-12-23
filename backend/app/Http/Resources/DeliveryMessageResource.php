<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class DeliveryMessageResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'public_id' => $this->public_id,
            'message' => $this->message,
            'photos' => $this->photos ?? [],
            'delivered_at' => $this->arrives_at?->toISOString(),
            'opened_at' => $this->opened_at?->toISOString(),
        ];
    }
}
