<?php

namespace App\Http\Controllers;

use App\Models\SavedLocation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AccountLocationController extends AccountController
{
    public function index(Request $request): JsonResponse
    {
        $filters = $request->validate(['search' => ['nullable', 'string', 'max:120']]);
        $query = $request->user()->savedLocations();
        $search = trim((string) ($filters['search'] ?? ''));
        if ($search !== '') {
            $like = '%'.mb_strtolower($search).'%';
            $query->where(fn ($locationQuery) => $locationQuery
                ->whereRaw('LOWER(name) LIKE ?', [$like])
                ->orWhereRaw('LOWER(label) LIKE ?', [$like]));
        }
        $locations = $query->latest()->paginate($this->pageSize($request));

        return response()->json(['data' => $locations->getCollection(), 'meta' => $this->paginationMeta($locations)]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'label' => ['required', 'string', 'max:255'],
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
            'is_default' => ['sometimes', 'boolean'],
        ]);
        $location = $request->user()->savedLocations()->create($data);

        if ($location->is_default) {
            $request->user()->savedLocations()->where('id', '!=', $location->id)->update(['is_default' => false]);
        }

        return response()->json(['data' => $location->fresh()], 201);
    }

    public function setDefault(Request $request, SavedLocation $location): JsonResponse
    {
        $this->ensureOwnedByUser($request, $location);
        $request->user()->savedLocations()->update(['is_default' => false]);
        $location->update(['is_default' => true]);

        return response()->json(['data' => $location->fresh()]);
    }

    public function clearDefault(Request $request, SavedLocation $location): JsonResponse
    {
        $this->ensureOwnedByUser($request, $location);
        $location->update(['is_default' => false]);

        return response()->json(['data' => $location->fresh()]);
    }

    public function destroy(Request $request, SavedLocation $location): JsonResponse
    {
        $this->ensureOwnedByUser($request, $location);
        $location->delete();

        return response()->json(['data' => ['deleted' => true]]);
    }

    public function update(Request $request, SavedLocation $location): JsonResponse
    {
        $this->ensureOwnedByUser($request, $location);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'label' => ['required', 'string', 'max:255'],
            'latitude' => ['required', 'numeric', 'between:-90,90'],
            'longitude' => ['required', 'numeric', 'between:-180,180'],
        ]);
        $location->update($data);

        return response()->json(['data' => $location->fresh()]);
    }

    private function ensureOwnedByUser(Request $request, SavedLocation $location): void
    {
        abort_unless($location->user_id === $request->user()->id, 404);
    }
}
