<?php

namespace App\Http\Controllers;

use App\Notifications\ConfirmEmail;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Validation\ValidationException;

class EmailVerificationController extends Controller
{
    public function send(Request $request): JsonResponse
    {
        $user = $request->user();
        abort_if($user->hasVerifiedEmail(), 409);
        $mailerDisabled = in_array(config('mail.default'), ['array', 'log'], true);
        $cacheDisabled = config('cache.default') === 'array';
        if (! app()->environment('testing') && ($mailerDisabled || $cacheDisabled)) {
            Log::warning('Email de confirmação indisponível por configuração de ambiente.', [
                'user_id' => $user->id,
                'environment' => app()->environment(),
                'mailer' => config('mail.default'),
                'cache_store' => config('cache.default'),
                'mailer_disabled' => $mailerDisabled,
                'cache_disabled' => $cacheDisabled,
            ]);

            return response()->json(['message' => 'O envio de códigos está indisponível neste ambiente.'], 503);
        }

        $key = $this->key($request);
        if (! Cache::add($key.':cooldown', true, 60)) {
            Log::notice('Envio de confirmação bloqueado pelo intervalo de 60 segundos.', [
                'user_id' => $user->id,
            ]);

            abort(429);
        }
        $code = (string) random_int(10000000, 99999999);
        Cache::put($key, hash('sha256', $code), 600);
        try {
            $user->notify(new ConfirmEmail($code));
        } catch (\Throwable $exception) {
            Cache::forget($key);
            Cache::forget($key.':cooldown');

            $smtp = config('mail.mailers.smtp', []);
            $sensitiveValues = array_values(array_filter([
                $smtp['username'] ?? null,
                $smtp['password'] ?? null,
                config('mail.from.address'),
                $user->email,
            ], static fn ($value): bool => is_string($value) && $value !== ''));
            $error = str_replace($sensitiveValues, '[redigido]', $exception->getMessage());

            Log::error('Falha ao enviar email de confirmação.', [
                'user_id' => $user->id,
                'mailer' => config('mail.default'),
                'smtp_host' => $smtp['host'] ?? null,
                'smtp_port' => $smtp['port'] ?? null,
                'exception' => $exception::class,
                'error' => $error,
            ]);

            return response()->json(['message' => 'Não foi possível enviar o código. Tente novamente.'], 503);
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
