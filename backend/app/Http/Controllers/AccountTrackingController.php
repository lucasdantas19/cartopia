<?php

namespace App\Http\Controllers;

use App\Models\Delivery;
use App\Models\TrackedDelivery;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;

class AccountTrackingController extends AccountController
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:120'],
            'status' => ['nullable', 'in:journey,delivered'],
        ]);
        $query = $request->user()->trackedDeliveries()
            ->with('delivery')
            ->latest();
        $search = trim((string) ($filters['search'] ?? ''));
        if ($search !== '') {
            $like = '%'.mb_strtolower($search).'%';
            $query->where(function ($trackedQuery) use ($like): void {
                $trackedQuery->whereRaw('LOWER(COALESCE(label, \'\')) LIKE ?', [$like])
                    ->orWhereHas('delivery', fn ($deliveryQuery) => $deliveryQuery
                        ->whereRaw('LOWER(recipient_name) LIKE ?', [$like])
                        ->orWhereRaw('LOWER(origin) LIKE ?', [$like])
                        ->orWhereRaw('LOWER(destination) LIKE ?', [$like]));
            });
        }
        if (($filters['status'] ?? null) === 'journey') {
            $query->whereHas('delivery', fn ($deliveryQuery) => $deliveryQuery->where('arrives_at', '>', now('UTC')));
        } elseif (($filters['status'] ?? null) === 'delivered') {
            $query->whereHas('delivery', fn ($deliveryQuery) => $deliveryQuery->where('arrives_at', '<=', now('UTC')));
        }
        $tracked = $query->paginate($this->pageSize($request));

        return response()->json(['data' => $tracked->getCollection()->map(fn (TrackedDelivery $item): array => [
            'id' => $item->id,
            'public_id' => $item->delivery->public_id,
            'label' => $item->label,
            'role' => $item->role,
            'recipient_name' => $item->delivery->recipient_name,
            'origin' => $item->delivery->origin,
            'destination' => $item->delivery->destination,
            'status' => $item->delivery->status(),
            'progress' => $item->delivery->progress(),
            'arrives_at' => $item->delivery->arrives_at?->toISOString(),
        ]), 'meta' => $this->paginationMeta($tracked)]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'public_id' => ['required', 'uuid'],
            'access_token' => ['required', 'string', 'max:255'],
            'role' => ['nullable', 'in:sender,recipient'],
            'label' => ['nullable', 'string', 'max:120'],
        ]);
        $delivery = Delivery::where('public_id', $data['public_id'])->first();
        $role = $data['role'] ?? 'recipient';
        $tokenHash = hash('sha256', $data['access_token']);
        $valid = $delivery && (($role === 'sender' && hash_equals((string) $delivery->sender_access_token_hash, $tokenHash)) || ($role === 'recipient' && hash_equals($delivery->access_token_hash, $tokenHash)));

        if (! $valid) {
            return response()->json(['error' => ['code' => 'INVALID_DELIVERY_LINK', 'message' => 'Esse link não é válido ou não dá acesso a esta entrega.']], 422);
        }

        $tracked = $request->user()->trackedDeliveries()->updateOrCreate(
            ['delivery_id' => $delivery->id, 'role' => $role],
            ['access_token_encrypted' => Crypt::encryptString($data['access_token']), 'label' => $data['label'] ?? null],
        );

        return response()->json(['data' => [
            'id' => $tracked->id,
            'public_id' => $delivery->public_id,
            'role' => $role,
        ]], 201);
    }

    public function token(Request $request, TrackedDelivery $trackedDelivery): JsonResponse
    {
        $this->ensureOwnedByUser($request, $trackedDelivery);

        return response()->json(['data' => [
            'public_id' => $trackedDelivery->delivery->public_id,
            'role' => $trackedDelivery->role,
            'access_token' => Crypt::decryptString($trackedDelivery->access_token_encrypted),
        ]]);
    }

    public function destroy(Request $request, TrackedDelivery $trackedDelivery): JsonResponse
    {
        $this->ensureOwnedByUser($request, $trackedDelivery);
        $trackedDelivery->delete();

        return response()->json(['data' => ['deleted' => true]]);
    }

    private function ensureOwnedByUser(Request $request, TrackedDelivery $trackedDelivery): void
    {
        abort_unless($trackedDelivery->user_id === $request->user()->id, 404);
    }
}
