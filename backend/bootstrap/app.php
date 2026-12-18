<?php

use App\Http\Middleware\AuthenticateAdmin;
use App\Http\Middleware\AuthenticateDeliveryBroadcast;
use App\Http\Middleware\AuthenticateOptionalUser;
use App\Http\Middleware\AuthenticateUser;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Middleware\TrustProxies;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withBroadcasting(__DIR__.'/../routes/channels.php', [
        'prefix' => 'api',
        'middleware' => ['api', 'throttle:broadcasting-auth', AuthenticateDeliveryBroadcast::class],
    ])
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias([
            'admin.access' => AuthenticateAdmin::class,
            'user.auth' => AuthenticateUser::class,
            'user.optional' => AuthenticateOptionalUser::class,
        ]);
        $middleware->replace(
            TrustProxies::class,
            App\Http\Middleware\TrustProxies::class,
        );
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->render(function (ThrottleRequestsException $exception, Request $request) {
            if (! $request->is('api/*')) {
                return null;
            }

            return response()->json([
                'error' => [
                    'code' => 'RATE_LIMIT_EXCEEDED',
                    'message' => 'Muitas tentativas. Aguarde um pouco e tente novamente.',
                ],
            ], 429, $exception->getHeaders());
        });
    })->create();
