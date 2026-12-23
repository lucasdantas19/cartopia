<?php

use App\Models\User;
use App\Notifications\ConfirmEmail;
use App\Services\CreateDelivery;
use Illuminate\Support\Facades\Notification;

it('keeps incoming letters private until the account confirms its mailbox', function () {
    Notification::fake();
    $user = User::factory()->unverified()->create();
    $letter = app(CreateDelivery::class)->handle(deliveryPayload(['recipient_email' => $user->email]));
    $delivery = $letter['delivery'];
    expect($delivery->recipient_user_id)->toBeNull();
    $url = '/api/v1/deliveries/'.$delivery->public_id;
    $this->withToken($letter['recipient_access_token'])->getJson($url)->assertOk();
    $token = $this->withoutToken()->postJson('/api/auth/login', ['email' => $user->email, 'password' => 'password'])->json('token');
    $this->withToken($token)->getJson($url)->assertNotFound();
    $this->getJson('/api/v1/account/active-map-deliveries')->assertJsonCount(0, 'data');
    $delivery->forceFill(['starts_at' => now()->subHours(2), 'arrives_at' => now()->subHour()])->save();
    $incoming = '/api/v1/account/incoming-deliveries';
    $this->getJson($incoming)->assertJsonCount(0, 'data');
    $this->getJson($incoming.'/'.$delivery->public_id.'/token')->assertNotFound();
    $this->postJson('/api/v1/auth/email/send')->assertOk();
    $this->postJson('/api/v1/auth/email/send')->assertStatus(429);
    $code = Notification::sent($user, ConfirmEmail::class)->first()->code;
    $this->postJson('/api/auth/email/confirm', ['code' => '00000000'])->assertUnprocessable();
    $this->postJson('/api/auth/email/confirm', compact('code'))->assertOk();
    $this->postJson('/api/auth/email/confirm', compact('code'))->assertUnprocessable();
    $this->getJson($incoming)->assertJsonCount(1, 'data');
    $this->getJson($url)->assertOk();
});

it('expires confirmation codes and requires authentication', function () {
    Notification::fake();
    $this->postJson('/api/auth/email/send')->assertUnauthorized();
    $user = User::factory()->unverified()->create();
    $token = $this->postJson('/api/auth/login', ['email' => $user->email, 'password' => 'password'])->json('token');
    $this->withToken($token)->postJson('/api/auth/email/send')->assertOk();
    $code = Notification::sent($user, ConfirmEmail::class)->first()->code;
    $this->travel(11)->minutes();
    $this->postJson('/api/auth/email/confirm', compact('code'))->assertUnprocessable();
    expect($user->fresh()->hasVerifiedEmail())->toBeFalse();
});
