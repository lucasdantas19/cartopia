<?php

namespace App\Http\Controllers;

use App\Models\DeliveryPreference;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AccountPreferenceController extends AccountController
{
    public function index(Request $request): JsonResponse
    {
        $preferences = $request->user()->deliveryPreferences()
            ->with(['senderUser:id,name,email', 'savedLocation:id,name,label'])
            ->latest()
            ->paginate($this->pageSize($request));

        return response()->json(['data' => $preferences->getCollection()->map(fn (DeliveryPreference $preference): array => [
            'id' => $preference->id,
            'sender' => $preference->senderUser,
            'location' => $preference->savedLocation,
        ]), 'meta' => $this->paginationMeta($preferences)]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'sender_email' => ['required', 'email', 'max:255'],
            'location_id' => ['required', 'integer'],
        ]);
        $user = $request->user();
        $sender = User::whereNotNull('email_verified_at')->whereRaw('LOWER(email) = ?', [strtolower($data['sender_email'])])->firstOrFail();
        $location = $user->savedLocations()->findOrFail($data['location_id']);

        if ($sender->id === $user->id) {
            return response()->json(['error' => ['message' => 'Escolha outro usuário para criar uma preferência.']], 422);
        }

        $preference = DeliveryPreference::updateOrCreate(
            ['recipient_user_id' => $user->id, 'sender_user_id' => $sender->id],
            ['saved_location_id' => $location->id],
        );

        return response()->json(['data' => $preference->load(['senderUser:id,name,email', 'savedLocation:id,name,label'])], 201);
    }

    public function destroy(Request $request, DeliveryPreference $preference): JsonResponse
    {
        abort_unless($preference->recipient_user_id === $request->user()->id, 404);
        $preference->delete();

        return response()->json(['data' => ['deleted' => true]]);
    }
}
