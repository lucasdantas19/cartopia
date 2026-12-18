<?php

namespace App\Http\Controllers;

use App\Models\Delivery;
use App\Models\DeliveryPreference;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;

class AccountDeliveryController extends AccountController
{
    public function notificationCounts(Request $request): JsonResponse
    {
        $user = $request->user();
        $arrived = CarbonImmutable::now('UTC');

        return response()->json(['data' => [
            'incoming' => Delivery::query()
                ->where(function ($query) use ($user): void {
                    $query->where('recipient_user_id', $user->id)
                        ->orWhereRaw('LOWER(recipient_email) = ?', [strtolower($user->email)]);
                })
                ->where('arrives_at', '<=', $arrived)
                ->whereNull('opened_at')
                ->count(),
            'sent' => Delivery::query()
                ->where('user_id', $user->id)
                ->where('arrives_at', '<=', $arrived)
                ->whereNull('delivery_confirmation_viewed_at')
                ->count(),
        ]]);
    }

    public function activeMapDeliveries(Request $request): JsonResponse
    {
        $now = CarbonImmutable::now('UTC');
        $user = $request->user();
        $deliveries = Delivery::query()
            ->where('starts_at', '<=', $now)
            ->where('arrives_at', '>', $now)
            ->where(function ($query) use ($user): void {
                $query->where('user_id', $user->id)
                    ->orWhere('recipient_user_id', $user->id)
                    ->orWhereRaw('LOWER(recipient_email) = ?', [strtolower($user->email)])
                    ->orWhereHas('trackedByUsers', fn ($tracked) => $tracked->where('user_id', $user->id));
            })
            ->orderBy('arrives_at')
            ->orderByDesc('created_at')
            ->limit(5)
            ->get();

        return response()->json(['data' => $deliveries->map(fn (Delivery $delivery): array => [
            'public_id' => $delivery->public_id,
            'recipient_name' => $delivery->recipient_name,
            'courier' => $delivery->courier,
            'origin' => $delivery->origin,
            'destination' => $delivery->destination,
            'origin_location' => $delivery->origin_location,
            'destination_location' => $delivery->destination_location,
            'starts_at' => $delivery->starts_at?->toISOString(),
            'arrives_at' => $delivery->arrives_at?->toISOString(),
            'status' => $delivery->status(),
            'progress' => $delivery->progress(),
        ])]);
    }

    public function deliveries(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:120'],
            'status' => ['nullable', 'in:journey,delivered'],
            'sent_from' => ['nullable', 'date', 'before_or_equal:now'],
            'sent_to' => ['nullable', 'date', 'after_or_equal:sent_from', 'before_or_equal:now'],
        ]);
        $query = Delivery::where('user_id', $request->user()->id);
        $recipientEmail = trim((string) $request->input('recipient_email'));
        $recipientName = trim((string) $request->input('recipient_name'));

        if ($recipientEmail !== '') {
            $query->where(function ($recipientQuery) use ($recipientEmail, $recipientName): void {
                $recipientQuery->whereRaw('LOWER(recipient_email) = ?', [strtolower($recipientEmail)]);

                if ($recipientName !== '') {
                    $recipientQuery->orWhere(function ($legacyQuery) use ($recipientName): void {
                        $legacyQuery->whereNull('recipient_email')
                            ->whereRaw('LOWER(recipient_name) = ?', [strtolower($recipientName)]);
                    });
                }
            });
        } elseif ($recipientName !== '') {
            $query->whereRaw('LOWER(recipient_name) = ?', [strtolower($recipientName)]);
        }

        $search = trim((string) ($filters['search'] ?? ''));
        if ($search !== '') {
            $query->whereRaw('LOWER(recipient_name) LIKE ?', ['%'.mb_strtolower($search).'%']);
        }

        if (($filters['status'] ?? null) === 'delivered') {
            $query->where('arrives_at', '<=', CarbonImmutable::now('UTC'));
        } elseif (($filters['status'] ?? null) === 'journey') {
            $query->where('arrives_at', '>', CarbonImmutable::now('UTC'));
        }

        if (! empty($filters['sent_from'])) {
            $query->where('created_at', '>=', CarbonImmutable::parse($filters['sent_from']));
        }
        if (! empty($filters['sent_to'])) {
            $query->where('created_at', '<=', CarbonImmutable::parse($filters['sent_to'])->endOfDay());
        }

        $deliveries = $query->latest()->paginate($this->pageSize($request));

        return response()->json(['data' => $deliveries->getCollection()->map(fn (Delivery $delivery): array => [
            'public_id' => $delivery->public_id,
            'recipient_name' => $delivery->recipient_name,
            'recipient_email' => $delivery->recipient_email,
            'origin' => $delivery->origin,
            'destination' => $delivery->destination,
            'status' => $delivery->status(),
            'progress' => $delivery->progress(),
            'starts_at' => $delivery->starts_at?->toISOString(),
            'arrives_at' => $delivery->arrives_at?->toISOString(),
            'sent_at' => $delivery->created_at?->toISOString(),
            'opened_at' => $delivery->opened_at?->toISOString(),
            'delivery_confirmation_viewed_at' => $delivery->delivery_confirmation_viewed_at?->toISOString(),
        ]), 'meta' => $this->paginationMeta($deliveries)]);
    }

    public function incomingDeliveries(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'opened' => ['nullable', 'in:true,false'],
            'search' => ['nullable', 'string', 'max:120'],
            'received_from' => ['nullable', 'date', 'before_or_equal:now'],
            'received_to' => ['nullable', 'date', 'after_or_equal:received_from', 'before_or_equal:now'],
        ]);
        $user = $request->user();
        $now = CarbonImmutable::now('UTC');
        $query = Delivery::query()->where(function ($query) use ($user): void {
            $query->where('recipient_user_id', $user->id)
                ->orWhereRaw('LOWER(recipient_email) = ?', [strtolower($user->email)]);
        })->where('arrives_at', '<=', $now);

        if (($filters['opened'] ?? null) === 'true') {
            $query->whereNotNull('opened_at');
        } elseif (($filters['opened'] ?? null) === 'false') {
            $query->whereNull('opened_at');
        }

        $search = trim((string) ($filters['search'] ?? ''));
        if ($search !== '') {
            $query->whereRaw('LOWER(sender_name) LIKE ?', ['%'.mb_strtolower($search).'%']);
        }

        if (! empty($filters['received_from'])) {
            $query->where('arrives_at', '>=', CarbonImmutable::parse($filters['received_from']));
        }
        if (! empty($filters['received_to'])) {
            $query->where('arrives_at', '<=', CarbonImmutable::parse($filters['received_to']));
        }

        $deliveries = $query
            ->orderByDesc('arrives_at')
            ->orderByDesc('id')
            ->paginate($this->pageSize($request));

        return response()->json(['data' => $deliveries->getCollection()->map(fn (Delivery $delivery): array => [
            'public_id' => $delivery->public_id,
            'sender_name' => $delivery->sender_name,
            'recipient_name' => $delivery->recipient_name,
            'origin' => $delivery->origin,
            'destination' => $delivery->destination,
            'status' => $delivery->status(),
            'progress' => $delivery->progress(),
            'arrives_at' => $delivery->arrives_at?->toISOString(),
            'opened_at' => $delivery->opened_at?->toISOString(),
            'delivery_confirmation_viewed_at' => $delivery->delivery_confirmation_viewed_at?->toISOString(),
        ]), 'meta' => $this->paginationMeta($deliveries)]);
    }

    public function viewDeliveryConfirmation(Request $request, string $publicId): JsonResponse
    {
        $delivery = Delivery::where('user_id', $request->user()->id)
            ->where('public_id', $publicId)
            ->firstOrFail();

        if ($delivery->hasArrived() && $delivery->delivery_confirmation_viewed_at === null) {
            Delivery::query()
                ->whereKey($delivery->getKey())
                ->whereNull('delivery_confirmation_viewed_at')
                ->update(['delivery_confirmation_viewed_at' => now('UTC')]);
        }

        return response()->json(['data' => [
            'delivery_confirmation_viewed_at' => $delivery->fresh()->delivery_confirmation_viewed_at?->toISOString(),
        ]]);
    }

    public function incomingDeliveryToken(Request $request, string $publicId): JsonResponse
    {
        $delivery = Delivery::where('public_id', $publicId)
            ->where(function ($query) use ($request): void {
                $query->where('recipient_user_id', $request->user()->id)
                    ->orWhereRaw('LOWER(recipient_email) = ?', [strtolower($request->user()->email)]);
            })
            ->firstOrFail();

        return response()->json(['data' => [
            'public_id' => $delivery->public_id,
            'role' => 'recipient',
            'access_token' => Crypt::decryptString($delivery->recipient_access_token_encrypted),
        ]]);
    }

    public function sentDeliveryToken(Request $request, string $publicId): JsonResponse
    {
        $delivery = $request->user()->deliveries()->where('public_id', $publicId)->firstOrFail();

        return response()->json(['data' => [
            'public_id' => $delivery->public_id,
            'role' => 'sender',
            'access_token' => $request->bearerToken(),
        ]]);
    }

    public function deliverySettings(Request $request): JsonResponse
    {
        return response()->json(['data' => [
            'allow_contact_delivery' => (bool) $request->user()->allow_contact_delivery,
        ]]);
    }

    public function updateDeliverySettings(Request $request): JsonResponse
    {
        $data = $request->validate(['allow_contact_delivery' => ['required', 'boolean']]);
        $request->user()->update($data);

        return $this->deliverySettings($request);
    }

    public function recipientDeliveryOptions(Request $request): JsonResponse
    {
        $data = $request->validate(['recipient_email' => ['required', 'email', 'max:255']]);
        $recipient = User::whereRaw('LOWER(email) = ?', [strtolower($data['recipient_email'])])->first();

        if ($recipient === null || ! $recipient->allow_contact_delivery) {
            return response()->json(['data' => [
                'available' => false,
                'recipient_name' => null,
                'recipient_default_available' => false,
                'contact_preference_available' => false,
            ]]);
        }

        return response()->json(['data' => [
            'available' => true,
            'recipient_name' => $recipient->name,
            'recipient_default_available' => $recipient->savedLocations()->where('is_default', true)->exists(),
            'contact_preference_available' => DeliveryPreference::query()
                ->where('recipient_user_id', $recipient->id)
                ->where('sender_user_id', $request->user()->id)
                ->exists(),
        ]]);
    }
}
