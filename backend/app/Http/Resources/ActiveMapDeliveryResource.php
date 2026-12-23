<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class ActiveMapDeliveryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'public_id' => $this->public_id,
            'recipient_name' => $this->recipient_name,
            'courier' => $this->courier,
            'origin' => $this->origin,
            'destination' => $this->destination,
            'origin_location' => $this->origin_location,
            'destination_location' => $this->destination_location,
            'starts_at' => $this->starts_at?->toISOString(),
            'arrives_at' => $this->arrives_at?->toISOString(),
            'status' => $this->status(),
            'progress' => $this->progress(),
        ];
    }
}
