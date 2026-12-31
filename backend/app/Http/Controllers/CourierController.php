<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CourierController extends Controller
{
    public function index(): JsonResponse
    {
        // Archived entries still identify couriers on previously sent letters.
        return response()->json(['data' => DB::table('couriers')->orderBy('id')
            ->get(['code', 'label', 'description', 'motto', 'art', 'active', 'image_path', 'animation_path'])
            ->map(fn (object $courier): array => [
                'code' => $courier->code,
                'label' => $courier->label,
                'description' => $courier->description,
                'motto' => $courier->motto,
                'art' => $courier->art,
                'active' => $courier->active,
                'image_url' => $this->assetUrl($courier->image_path),
                'animation_url' => $this->assetUrl($courier->animation_path),
            ])]);
    }

    // Serve only artwork referenced by the courier catalog, including archived couriers.
    // This avoids exposing a storage directory or relying on a deployment-specific symlink.
    public function asset(string $filename): StreamedResponse
    {
        $path = 'couriers/'.$filename;
        abort_unless(DB::table('couriers')->where('image_path', $path)->orWhere('animation_path', $path)->exists(), 404);
        abort_unless(Storage::disk('public')->exists($path), 404);

        return Storage::disk('public')->response($path, null, [
            'Cache-Control' => 'public, max-age=86400',
            'X-Content-Type-Options' => 'nosniff',
        ], 'inline');
    }

    private function assetUrl(?string $path): ?string
    {
        return $path ? rtrim(config('app.url'), '/').'/api/couriers/assets/'.rawurlencode(basename($path)) : null;
    }

    public function store(Request $request): JsonResponse
    {
        $fields = $request->validate($this->rules(creating: true) + [
            'code' => ['required', 'string', 'max:48', 'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/', 'unique:couriers'],
        ]);
        unset($fields['image'], $fields['animation'], $fields['remove_animation']);
        $fields['art'] = 'custom';
        $fields['image_path'] = $request->file('image')->storePublicly('couriers', 'public');
        $fields['animation_path'] = $request->file('animation')?->storePublicly('couriers', 'public');
        DB::table('couriers')->insert($fields);

        return $this->index()->setStatusCode(201);
    }

    public function update(Request $request, string $code): JsonResponse
    {
        $fields = $request->validate($this->rules());
        unset($fields['image'], $fields['animation'], $fields['remove_animation']);
        $courier = DB::table('couriers')->where('code', $code)->first();
        abort_unless($courier, 404);
        $newImagePath = $request->file('image')?->storePublicly('couriers', 'public');
        if ($newImagePath) {
            $fields['image_path'] = $newImagePath;
        }
        $newAnimationPath = $request->file('animation')?->storePublicly('couriers', 'public');
        if ($newAnimationPath || $request->boolean('remove_animation')) {
            $fields['animation_path'] = $newAnimationPath;
        }
        DB::table('couriers')->where('code', $code)->update($fields + ['active' => true]);
        if ($newImagePath && $courier->image_path) {
            Storage::disk('public')->delete($courier->image_path);
        }
        if (array_key_exists('animation_path', $fields) && $courier->animation_path) {
            Storage::disk('public')->delete($courier->animation_path);
        }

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

    private function rules(bool $creating = false): array
    {
        return [
            'label' => ['required', 'string', 'max:60'],
            'description' => ['required', 'string', 'max:160'],
            'motto' => ['required', 'string', 'max:100'],
            'image' => [$creating ? 'required' : 'nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
            'animation' => ['nullable', 'image', 'mimes:gif,webp', 'max:5120', 'prohibited_if:remove_animation,1'],
            'remove_animation' => ['sometimes', 'boolean'],
        ];
    }
}
