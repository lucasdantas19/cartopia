<?php

use App\Models\User;
use App\Notifications\ConfirmEmail;
use App\Services\CreateDelivery;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Notification;
use Symfony\Component\Mime\Email;

it('renders the confirmation email with the Cartopia logo and code', function () {
    $user = User::factory()->make(['name' => 'Ana']);
    $mail = (new ConfirmEmail('12345678'))->toMail($user);

    $html = view($mail->view['html'], $mail->data())->render();
    $text = view($mail->view['text'], $mail->data())->render();
    $message = new Email();
    foreach ($mail->callbacks as $callback) {
        $callback($message);
    }

    expect($html)
        ->toContain('cid:cartopia-logo.png')
        ->toContain('12345678')
        ->toContain('Olá, Ana');
    expect($text)
        ->toContain('12345678')
        ->toContain('Olá, Ana');
    expect($message->getAttachments())->toHaveCount(1);
    expect($message->getAttachments()[0]->getName())->toBe('cartopia-logo.png');
});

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

it('logs safe mail diagnostics and releases the cooldown after a send failure', function () {
    $user = User::factory()->unverified()->create();
    $token = $this->postJson('/api/auth/login', [
        'email' => $user->email,
        'password' => 'password',
    ])->json('token');
    $attempt = 0;

    Notification::shouldReceive('send')
        ->twice()
        ->andReturnUsing(function () use (&$attempt, $user): void {
            $attempt++;
            if ($attempt === 1) {
                throw new RuntimeException('SMTP authentication rejected for '.$user->email);
            }
        });
    Log::spy();

    $this->withToken($token)
        ->postJson('/api/auth/email/send')
        ->assertStatus(503);

    $this->withToken($token)
        ->postJson('/api/auth/email/send')
        ->assertOk()
        ->assertJsonPath('sent', true);

    Log::shouldHaveReceived('error')
        ->once()
        ->with('Falha ao enviar email de confirmação.', Mockery::on(function (array $context) use ($user): bool {
            return $context['user_id'] === $user->id
                && $context['exception'] === RuntimeException::class
                && ! str_contains($context['error'], $user->email)
                && ! array_key_exists('code', $context)
                && ! array_key_exists('password', $context);
        }));
});
