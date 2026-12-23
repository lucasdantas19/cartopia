<?php

namespace App\Http\Controllers;

use App\Notifications\ConfirmEmail;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

class EmailVerificationController extends Controller
{
    public function send(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_if($user->hasVerifiedEmail(), 409);
        if (! app()->environment('testing') && (in_array(config('mail.default'), ['array', 'log'])
            || config('cache.default') === 'array')) {
            return response()->json(['message' => 'O envio de códigos está indisponível neste ambiente.'], 503);
        }

        $key = $this->key($request);
        abort_unless(Cache::add($key.':cooldown', true, 60), 429);
        $code = (string) random_int(10000000, 99999999);
        Cache::put($key, hash('sha256', $code), 600);
        try {
            $user->notify(new ConfirmEmail($code));
        } catch (\Throwable) {
            Cache::forget($key);

            return response()->json(['message' => 'Não foi possível enviar o código. Tente novamente em um minuto.'], 503);
        }

        return response()->json(['sent' => true]);
    }

    public function confirm(Request $request): JsonResponse
    {
        $code = $request->validate(['code' => ['required', 'string', 'regex:/^[0-9]{8}$/']])['code'];
        $key = $this->key($request);
        $attempts = $key.':attempts';
        abort_if(RateLimiter::tooManyAttempts($attempts, 5), 429);
        RateLimiter::hit($attempts, 600);
        if (! hash_equals((string) Cache::get($key), hash('sha256', $code))) {
            throw ValidationException::withMessages(['code' => 'Código inválido ou expirado.']);
        }

        Cache::forget($key);
        RateLimiter::clear($attempts);
        $request->user()->markEmailAsVerified();

        return response()->json(['verified' => true]);
    }

    private function key(Request $request): string
    {
        $user = $request->user();

        return 'verify-email:'.$user->id.':'.hash('sha256', $user->email);
    }
}
