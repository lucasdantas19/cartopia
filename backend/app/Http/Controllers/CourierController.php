<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class CourierController extends Controller
{
    public function index(): JsonResponse
    {
        // Archived entries still identify couriers on previously sent letters.
        return response()->json(['data' => DB::table('couriers')->orderBy('id')
            ->get(['code', 'label', 'description', 'motto', 'art', 'active'])]);
    }

    public function store(Request $request): JsonResponse
    {
        $fields = $request->validate($this->rules() + [
            'code' => ['required', 'string', 'max:48', 'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/', 'unique:couriers'],
        ]);
        DB::table('couriers')->insert($fields);

        return $this->index()->setStatusCode(201);
    }

    public function update(Request $request, string $code): JsonResponse
    {
        $fields = $request->validate($this->rules());
        abort_unless(DB::table('couriers')->where('code', $code)->update($fields + ['active' => true]), 404);

        return $this->index();
    }

    public function destroy(string $code): JsonResponse
    {
        DB::transaction(function () use ($code) {
            $codes = DB::table('couriers')->where('active', true)->orderBy('id')->lockForUpdate()->pluck('code');
            abort_unless($codes->containsStrict($code), 404);
            if ($codes->count() === 1) {
                throw ValidationException::withMessages(['code' => 'Mantenha pelo menos um entregador ativo.']);
            }
            DB::table('couriers')->where('code', $code)->update(['active' => false]);
        });

        return $this->index();
    }

    private function rules(): array
    {
        return [
            'label' => ['required', 'string', 'max:60'],
            'description' => ['required', 'string', 'max:160'],
            'motto' => ['required', 'string', 'max:100'],
            'art' => ['required', 'string', Rule::in(config('deliveries.couriers'))],
        ];
    }
}
