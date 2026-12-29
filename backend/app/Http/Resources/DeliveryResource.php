<?php

namespace App\Http\Resources;

use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Crypt;

class DeliveryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $allSteps = $this->routeSteps();
        $hiddenStepsCount = 0;
        $nextStepArrivesAt = null;
        $destinationRevealed = true;
        $steps = $allSteps;
        if (($this->access_role ?? null) === 'recipient' && $this->route_visibility === 'progressive') {
            $now = CarbonImmutable::now('UTC');
            $nextHiddenStep = collect($allSteps)->first(function (array $step) use ($now): bool {
                $startsAt = $step['starts_at'] instanceof CarbonImmutable ? $step['starts_at'] : CarbonImmutable::parse($step['starts_at']);

                return $now->lt($startsAt);
            });
            $nextStepArrivesAt = $nextHiddenStep
                ? (($nextHiddenStep['arrives_at'] instanceof CarbonImmutable ? $nextHiddenStep['arrives_at'] : CarbonImmutable::parse($nextHiddenStep['arrives_at']))->toISOString())
                : null;
            $steps = array_values(array_filter($allSteps, function (array $step) use ($now): bool {
                $startsAt = $step['starts_at'] instanceof CarbonImmutable ? $step['starts_at'] : CarbonImmutable::parse($step['starts_at']);

                return $now->gte($startsAt);
            }));
            $hiddenStepsCount = count($allSteps) - count($steps);
            $finalLegStartsAt = $allSteps
                ? ($allSteps[array_key_last($allSteps)]['arrives_at'] instanceof CarbonImmutable
                    ? $allSteps[array_key_last($allSteps)]['arrives_at']
                    : CarbonImmutable::parse($allSteps[array_key_last($allSteps)]['arrives_at']))
                : $this->starts_at;
            $destinationRevealed = $now->gte($finalLegStartsAt);
        }
        $routeLegs = $this->route_legs ?: [[
            'origin' => $this->origin,
            'destination' => $this->destination,
            'starts_at' => $this->starts_at?->toISOString(),
            'arrives_at' => $this->arrives_at?->toISOString(),
        ]];
        if (($this->access_role ?? null) === 'recipient' && $this->route_visibility === 'progressive') {
            $routeLegs = $destinationRevealed ? [[
                'origin' => $this->origin,
                'destination' => $this->destination,
                'starts_at' => $this->starts_at?->toISOString(),
                'arrives_at' => $this->arrives_at?->toISOString(),
            ]] : [];
        }

        $hideDestination = ($this->access_role ?? null) === 'recipient'
            && $this->route_visibility === 'progressive'
            && ! $destinationRevealed;

        return [
            'public_id' => $this->public_id,
            'sender_name' => $this->sender_name,
            'recipient_name' => $this->recipient_name,
            'delivery_mode' => $this->delivery_mode ?? 'real',
            'unlock_type' => $this->unlock_type ?? 'none',
            ...(($this->access_role ?? null) === 'sender' ? [
                'unlock_hint' => $this->unlock_hint,
                'unlock_answer' => $this->unlock_type !== 'none' && $this->unlock_answer_encrypted
                    ? Crypt::decryptString($this->unlock_answer_encrypted)
                    : null,
            ] : []),
            'unlock_locked' => ($this->access_role ?? null) === 'sender'
                && ($this->unlock_type ?? 'none') !== 'none'
                && $this->opened_at === null
                && (int) $this->unlock_attempts >= (int) config('deliveries.max_unlock_attempts'),
            'origin' => $this->origin,
            'origin_location' => $this->origin_location,
            'destination' => $hideDestination ? 'Destino surpresa' : $this->destination,
            'destination_location' => $hideDestination ? null : $this->destination_location,
            'steps' => array_map(fn (array $step): array => [
                'title' => $step['title'],
                'description' => $step['description'] ?? null,
                'location' => $step['location'] ?? null,
                'starts_at' => is_string($step['starts_at']) ? $step['starts_at'] : $step['starts_at']->toISOString(),
                'arrives_at' => is_string($step['arrives_at']) ? $step['arrives_at'] : $step['arrives_at']->toISOString(),
            ], $steps),
            'route_visibility' => $this->route_visibility,
            'hidden_steps_count' => $hiddenStepsCount,
            'next_step_arrives_at' => $nextStepArrivesAt,
            'destination_revealed' => $destinationRevealed,
            // Compatibilidade temporária com clientes que ainda conhecem apenas trechos.
            'route_legs' => $routeLegs,
            'current_step' => $this->currentStepIndex(),
            'courier' => $this->courier,
            'starts_at' => $this->starts_at?->toISOString(),
            'arrives_at' => $this->arrives_at?->toISOString(),
            'final_duration_minutes' => $this->final_duration_minutes,
            'status' => $this->status(),
            'progress' => $this->progress(),
            'opened_at' => $this->opened_at?->toISOString(),
            'access_role' => $this->access_role ?? null,
        ];
    }
}
