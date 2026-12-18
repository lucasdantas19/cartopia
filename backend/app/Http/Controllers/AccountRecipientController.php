<?php

namespace App\Http\Controllers;

use App\Models\SavedRecipient;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AccountRecipientController extends AccountController
{
    public function index(Request $request): JsonResponse
    {
        $query = $request->user()->savedRecipients();
        $search = trim((string) $request->input('search'));

        if ($search !== '') {
            $like = '%'.strtolower($search).'%';
            $query->where(function ($recipientQuery) use ($like): void {
                $recipientQuery->whereRaw('LOWER(name) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(COALESCE(nickname, \'\')) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(COALESCE(email, \'\')) LIKE ?', [$like]);
            });
        }

        $recipients = $query->latest()->paginate($this->pageSize($request));

        return response()->json(['data' => $recipients->getCollection(), 'meta' => $this->paginationMeta($recipients)]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate($this->rules());

        return response()->json(['data' => $request->user()->savedRecipients()->create($data)], 201);
    }

    public function destroy(Request $request, SavedRecipient $recipient): JsonResponse
    {
        $this->ensureOwnedByUser($request, $recipient);
        $recipient->delete();

        return response()->json(['data' => ['deleted' => true]]);
    }

    public function update(Request $request, SavedRecipient $recipient): JsonResponse
    {
        $this->ensureOwnedByUser($request, $recipient);
        $recipient->update($request->validate($this->rules()));

        return response()->json(['data' => $recipient->fresh()]);
    }

    private function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:120'],
            'email' => ['nullable', 'email', 'max:255'],
            'nickname' => ['nullable', 'string', 'max:80'],
        ];
    }

    private function ensureOwnedByUser(Request $request, SavedRecipient $recipient): void
    {
        abort_unless($recipient->user_id === $request->user()->id, 404);
    }
}
