<?php

use App\Models\Delivery;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Routing\Middleware\ThrottleRequests;

it('registers and authenticates a user without exposing the token hash', function () {
    $response = $this->postJson('/api/auth/register', [
        'name' => 'Lucas', 'email' => 'lucas@example.com', 'password' => 'Password123',
    ])->assertCreated();

    $token = $response->json('token');
    expect($token)->toBeString()->and($response->json('data.email'))->toBe('lucas@example.com');
    expect(User::first()->api_token_hash)->toBe(hash('sha256', $token));

    $this->withToken($token)->getJson('/api/auth/me')->assertOk()->assertJsonPath('data.name', 'Lucas');
});

it('requires a mixed case password with a number only when registering', function () {
    foreach (['password123', 'PASSWORD123', 'Password'] as $password) {
        $this->postJson('/api/auth/register', [
            'name' => 'Nova conta',
            'email' => 'new-'.$password.'@example.com',
            'password' => $password,
        ])->assertUnprocessable()->assertJsonValidationErrors('password');
    }

    $legacyUser = User::factory()->create([
        'email' => 'legacy@example.com',
        'password' => 'password',
    ]);

    $this->postJson('/api/auth/login', [
        'email' => $legacyUser->email,
        'password' => 'password',
    ])->assertOk();
});

it('resolves a recipient account address according to the selected delivery source', function () {
    $sender = User::factory()->create();
    $recipient = User::factory()->create(['email' => 'ana@example.com', 'allow_contact_delivery' => true]);
    $senderToken = $this->postJson('/api/auth/login', ['email' => $sender->email, 'password' => 'password'])->json('token');
    $default = $recipient->savedLocations()->create([
        'name' => 'Casa', 'label' => 'Casa da Ana', 'latitude' => -8.05, 'longitude' => -34.9, 'is_default' => true,
    ]);

    $this->withToken($senderToken)->getJson('/api/account/recipient-delivery-options?recipient_email=ana%40example.com')
        ->assertOk()
        ->assertJsonPath('data.available', true)
        ->assertJsonPath('data.recipient_default_available', true);

    $response = $this->withToken($senderToken)->postJson('/api/deliveries', deliveryPayload([
        'recipient_email' => 'ANA@example.com',
        'destination_source' => 'recipient_default',
        'destination' => null,
    ]))->assertCreated();

    $delivery = Delivery::where('public_id', $response->json('data.public_id'))->firstOrFail();
    expect($delivery->recipient_user_id)->toBe($recipient->id)
        ->and($delivery->destination_source)->toBe('recipient_default')
        ->and($delivery->destination)->toBe($default->label)
        ->and($delivery->destination_location['latitude'])->toBe($default->latitude);
});

it('uses a recipient preference for a specific sender and protects it from other users', function () {
    $sender = User::factory()->create(['email' => 'sender@example.com']);
    $other = User::factory()->create();
    $recipient = User::factory()->create(['email' => 'ana@example.com', 'allow_contact_delivery' => true]);
    $senderToken = $this->postJson('/api/auth/login', ['email' => $sender->email, 'password' => 'password'])->json('token');
    $otherToken = $this->postJson('/api/auth/login', ['email' => $other->email, 'password' => 'password'])->json('token');
    $location = $recipient->savedLocations()->create([
        'name' => 'Trabalho', 'label' => 'Escritório da Ana', 'latitude' => -8.1, 'longitude' => -34.95,
    ]);
    $recipientToken = $this->postJson('/api/auth/login', ['email' => $recipient->email, 'password' => 'password'])->json('token');

    $this->withToken($recipientToken)->postJson('/api/account/delivery-preferences', [
        'sender_email' => $sender->email, 'location_id' => $location->id,
    ])->assertCreated();
    $this->withToken($otherToken)->deleteJson('/api/account/delivery-preferences/1')->assertNotFound();

    $response = $this->withToken($senderToken)->postJson('/api/deliveries', deliveryPayload([
        'recipient_email' => $recipient->email,
        'destination_source' => 'contact_preference',
        'destination' => null,
    ]))->assertCreated();

    expect(Delivery::where('public_id', $response->json('data.public_id'))->firstOrFail()->destination)
        ->toBe($location->label);
});

it('shows deliveries addressed to the account in its received messages', function () {
    $recipient = User::factory()->create(['email' => 'recipient@example.com']);
    $sender = User::factory()->create();
    $senderToken = $this->postJson('/api/auth/login', ['email' => $sender->email, 'password' => 'password'])->json('token');
    $recipientToken = $this->postJson('/api/auth/login', ['email' => $recipient->email, 'password' => 'password'])->json('token');

    $created = $this->withToken($senderToken)->postJson('/api/deliveries', deliveryPayload([
        'recipient_email' => 'RECIPIENT@example.com',
        'recipient_name' => $recipient->name,
        'unlock_type' => 'hangman',
        'unlock_password' => 'Nárnia',
    ]))->assertCreated();
    Delivery::where('public_id', $created->json('data.public_id'))->update([
        'starts_at' => CarbonImmutable::now()->subHour(),
        'arrives_at' => CarbonImmutable::now()->subMinute(),
    ]);

    $this->withToken($recipientToken)->getJson('/api/account/incoming-deliveries')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.public_id', $created->json('data.public_id'))
        ->assertJsonPath('data.0.unlock_type', 'hangman');
    $this->withToken($recipientToken)->getJson('/api/account/incoming-deliveries/'.$created->json('data.public_id').'/token')
        ->assertOk()
        ->assertJsonPath('data.role', 'recipient');
});

it('filters received correspondence by delivered state, opening, sender and inclusive arrival dates', function () {
    $recipient = User::factory()->create(['email' => 'recipient@example.com']);
    $sender = User::factory()->create();
    $recipientToken = $this->postJson('/api/v1/auth/login', [
        'email' => $recipient->email,
        'password' => 'password',
    ])->json('token');
    $now = CarbonImmutable::parse('2026-11-28 12:00:00 UTC');
    CarbonImmutable::setTestNow($now);

    $createDelivery = function (string $senderName, CarbonImmutable $arrivesAt, ?CarbonImmutable $openedAt = null) use ($recipient, $sender): Delivery {
        return Delivery::create([
            ...deliveryPayload([
                'sender_name' => $senderName,
                'recipient_email' => $recipient->email,
            ]),
            'courier' => 'paper-swallow',
            'user_id' => $sender->id,
            'recipient_user_id' => $recipient->id,
            'starts_at' => $arrivesAt->subHour(),
            'arrives_at' => $arrivesAt,
            'opened_at' => $openedAt,
            'access_token_hash' => hash('sha256', $senderName.$arrivesAt->toISOString()),
        ]);
    };

    $olderOpened = $createDelivery('Ana', $now->subDays(2), $now->subDay());
    $newerUnopened = $createDelivery('Ana Clara', $now->subDay());
    $createDelivery('Bia', $now->subHours(2)->addHours(4));

    $this->withToken($recipientToken)
        ->getJson('/api/v1/account/incoming-deliveries?opened=false&search=ana&received_from=2026-11-27T00%3A00%3A00.000Z&received_to=2026-11-28T12%3A00%3A00.000Z')
        ->assertOk()
        ->assertJsonPath('meta.total', 1)
        ->assertJsonPath('data.0.public_id', $newerUnopened->public_id)
        ->assertJsonMissingPath('data.0.message');

    $this->withToken($recipientToken)
        ->getJson('/api/v1/account/incoming-deliveries?opened=true')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.public_id', $olderOpened->public_id);

    $this->withToken($recipientToken)
        ->getJson('/api/v1/account/incoming-deliveries?received_from=2026-11-29T00%3A00%3A00.000Z')
        ->assertUnprocessable();
});

it('counts delivered notifications and records sender confirmation views once', function () {
    $sender = User::factory()->create();
    $recipient = User::factory()->create();
    $senderToken = $this->postJson('/api/auth/login', ['email' => $sender->email, 'password' => 'password'])->json('token');
    $recipientToken = $this->postJson('/api/auth/login', ['email' => $recipient->email, 'password' => 'password'])->json('token');
    $now = CarbonImmutable::parse('2026-11-28 12:00:00 UTC');
    CarbonImmutable::setTestNow($now);

    $delivered = Delivery::create([
        ...deliveryPayload(['recipient_email' => $recipient->email]),
        'courier' => 'paper-swallow',
        'user_id' => $sender->id,
        'recipient_user_id' => $recipient->id,
        'starts_at' => $now->subHour(),
        'arrives_at' => $now,
        'access_token_hash' => hash('sha256', 'count-test'),
    ]);
    $inTransit = Delivery::create([
        ...deliveryPayload(['recipient_email' => $recipient->email]),
        'courier' => 'paper-swallow',
        'user_id' => $sender->id,
        'recipient_user_id' => $recipient->id,
        'starts_at' => $now,
        'arrives_at' => $now->addHour(),
        'access_token_hash' => hash('sha256', 'transit-test'),
    ]);

    $this->withToken($recipientToken)->getJson('/api/v1/account/notification-counts')
        ->assertOk()->assertJsonPath('data.incoming', 1)->assertJsonPath('data.sent', 0);
    $this->withToken($senderToken)->getJson('/api/v1/account/notification-counts')
        ->assertJsonPath('data.incoming', 0)->assertJsonPath('data.sent', 1);
    $this->withToken($senderToken)->postJson('/api/v1/account/deliveries/'.$delivered->public_id.'/confirmation-viewed')->assertOk();
    $this->withToken($senderToken)->postJson('/api/v1/account/deliveries/'.$delivered->public_id.'/confirmation-viewed')->assertOk();
    $this->withToken($senderToken)->getJson('/api/v1/account/notification-counts')
        ->assertJsonPath('data.sent', 0);
    $this->withToken($recipientToken)->postJson('/api/v1/account/deliveries/'.$delivered->public_id.'/confirmation-viewed')->assertNotFound();
    $this->withToken($senderToken)->postJson('/api/v1/account/deliveries/'.$inTransit->public_id.'/confirmation-viewed')->assertOk();
    $this->withToken($senderToken)->getJson('/api/v1/account/notification-counts')->assertJsonPath('data.sent', 0);
});

it('returns a sender token only to the owner of a sent delivery', function () {
    $owner = User::factory()->create();
    $other = User::factory()->create();
    $ownerToken = $this->postJson('/api/auth/login', ['email' => $owner->email, 'password' => 'password'])->json('token');
    $otherToken = $this->postJson('/api/auth/login', ['email' => $other->email, 'password' => 'password'])->json('token');
    $created = $this->withToken($ownerToken)->postJson('/api/deliveries', deliveryPayload())->assertCreated();
    Delivery::where('public_id', $created->json('data.public_id'))->update(['sender_access_token_encrypted' => null]);

    $this->withToken($ownerToken)
        ->getJson('/api/account/deliveries/'.$created->json('data.public_id').'/token')
        ->assertOk()
        ->assertJsonPath('data.role', 'sender');
    $this->withToken($otherToken)
        ->getJson('/api/account/deliveries/'.$created->json('data.public_id').'/token')
        ->assertNotFound();
});

it('keeps account data private and allows anonymous deliveries', function () {
    $user = User::factory()->create();
    $login = $this->postJson('/api/auth/login', ['email' => $user->email, 'password' => 'password'])->assertOk();
    $token = $login->json('token');

    $this->getJson('/api/account/deliveries')->assertUnauthorized();
    $this->withToken($token)->getJson('/api/account/deliveries')->assertOk()->assertJsonCount(0, 'data');

    $anonymous = $this->withHeaders(['Authorization' => ''])->postJson('/api/deliveries', deliveryPayload())->assertCreated();
    expect(Delivery::where('public_id', $anonymous->json('data.public_id'))->firstOrFail()->user_id)->toBeNull();

    $created = $this->withToken($token)->postJson('/api/deliveries', deliveryPayload(['recipient_name' => 'Pessoa autenticada']))->assertCreated();
    Delivery::where('public_id', $created->json('data.public_id'))->update(['opened_at' => now('UTC')]);
    expect(Delivery::where('user_id', $user->id)->count())->toBe(1);
    $this->withToken($token)->getJson('/api/account/deliveries')
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.opened_at', fn ($value) => is_string($value));
});

it('filters sent account deliveries by recipient and delivery status', function () {
    $user = User::factory()->create();
    $token = $this->postJson('/api/auth/login', [
        'email' => $user->email,
        'password' => 'password',
    ])->json('token');

    $arrived = $this->withToken($token)->postJson('/api/deliveries', deliveryPayload([
        'recipient_name' => 'Mariana',
        'duration_minutes' => 1,
    ]))->assertCreated();
    Delivery::where('public_id', $arrived->json('data.public_id'))->update([
        'starts_at' => now('UTC')->subMinutes(2),
        'arrives_at' => now('UTC')->subMinute(),
    ]);

    $this->withToken($token)->postJson('/api/deliveries', deliveryPayload([
        'recipient_name' => 'Gabriel',
        'duration_minutes' => 60,
    ]))->assertCreated();

    $this->withToken($token)->getJson('/api/account/deliveries?search=mariana&status=delivered')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.recipient_name', 'Mariana')
        ->assertJsonPath('data.0.status', 'DELIVERED');

    $this->withToken($token)->getJson('/api/account/deliveries?status=journey')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.recipient_name', 'Gabriel');
});

it('rejects an expired account token when creating a delivery', function () {
    $user = User::factory()->create();
    $token = $this->postJson('/api/v1/auth/login', [
        'email' => $user->email, 'password' => 'password',
    ])->json('token');
    $this->withToken($token)->postJson('/api/v1/auth/logout')->assertOk();

    $this->withToken($token)->postJson('/api/v1/deliveries', deliveryPayload())
        ->assertUnauthorized()->assertJsonPath('error.code', 'UNAUTHENTICATED');
    expect(Delivery::count())->toBe(0);
});

it('shows the five closest active arrivals associated with the account on the map', function () {
    $this->withoutMiddleware(ThrottleRequests::class);
    $user = User::factory()->create(['email' => 'ana@example.com']);
    $other = User::factory()->create();
    $token = $this->postJson('/api/v1/auth/login', [
        'email' => $user->email, 'password' => 'password',
    ])->json('token');
    $now = CarbonImmutable::now('UTC');
    $ids = [];

    for ($index = 0; $index < 7; $index++) {
        $created = $this->postJson('/api/v1/deliveries', deliveryPayload([
            'recipient_email' => 'ANA@example.com',
        ]))->assertCreated();
        $id = $created->json('data.public_id');
        Delivery::where('public_id', $id)->update([
            'starts_at' => $now->subMinutes(5),
            'arrives_at' => $now->addMinutes(10 + $index),
            'created_at' => $now->addSeconds($index),
        ]);
        $ids[] = $id;
    }

    $this->withToken($token)->postJson('/api/v1/deliveries', deliveryPayload())->assertCreated();
    $unrelated = $this->withHeaders(['Authorization' => ''])->postJson('/api/v1/deliveries', deliveryPayload())->assertCreated();
    Delivery::where('public_id', $unrelated->json('data.public_id'))->update([
        'starts_at' => $now->subMinutes(5), 'arrives_at' => $now->addMinutes(30),
    ]);

    $this->getJson('/api/v1/account/active-map-deliveries')->assertUnauthorized();
    $response = $this->withToken($token)->getJson('/api/v1/account/active-map-deliveries')
        ->assertOk()->assertJsonCount(5, 'data');
    expect(array_column($response->json('data'), 'public_id'))->toBe(array_slice($ids, 0, 5));
    expect($response->json('data.0.status'))->toBe('IN_TRANSIT');
    expect($response->json('data.0'))->toHaveKeys(['origin_location', 'destination_location', 'starts_at', 'arrives_at', 'courier']);
    $otherToken = $this->postJson('/api/v1/auth/login', [
        'email' => $other->email, 'password' => 'password',
    ])->json('token');
    $this->withToken($otherToken)->getJson('/api/v1/account/active-map-deliveries')->assertJsonCount(0, 'data');
});

it('includes sent and explicitly tracked active deliveries once each', function () {
    $user = User::factory()->create(['email' => 'ana@example.com']);
    $token = $this->postJson('/api/v1/auth/login', [
        'email' => $user->email, 'password' => 'password',
    ])->json('token');
    $sent = $this->withToken($token)->postJson('/api/v1/deliveries', deliveryPayload([
        'recipient_email' => 'ana@example.com',
    ]))->assertCreated();
    $tracked = $this->withHeaders(['Authorization' => ''])->postJson('/api/v1/deliveries', deliveryPayload())->assertCreated();
    $now = CarbonImmutable::now('UTC');
    Delivery::query()->update(['starts_at' => $now->subMinute(), 'arrives_at' => $now->addHour()]);

    $this->withToken($token)->postJson('/api/v1/account/tracked-deliveries', [
        'public_id' => $tracked->json('data.public_id'),
        'access_token' => $tracked->json('recipient_access_token'),
    ])->assertCreated();

    $response = $this->withToken($token)->getJson('/api/v1/account/active-map-deliveries')
        ->assertOk()->assertJsonCount(2, 'data');
    expect(array_column($response->json('data'), 'public_id'))
        ->toContain($sent->json('data.public_id'), $tracked->json('data.public_id'));
});

it('lets an account owner follow their sent delivery without exposing recipient content', function () {
    $owner = User::factory()->create();
    $other = User::factory()->create();
    $ownerToken = $this->postJson('/api/v1/auth/login', ['email' => $owner->email, 'password' => 'password'])->json('token');
    $otherToken = $this->postJson('/api/v1/auth/login', ['email' => $other->email, 'password' => 'password'])->json('token');
    $created = $this->withToken($ownerToken)->postJson('/api/v1/deliveries', deliveryPayload())->assertCreated();
    $publicId = $created->json('data.public_id');

    $this->withToken($ownerToken)->getJson('/api/v1/deliveries/'.$publicId)
        ->assertOk()->assertJsonPath('data.access_role', 'sender');
    $this->withToken($ownerToken)->getJson('/api/v1/deliveries/'.$publicId.'/recipient-share-link')
        ->assertOk()->assertJsonPath('data.recipient_access_token', $created->json('recipient_access_token'));
    Delivery::where('public_id', $publicId)->update(['sender_access_token_hash' => null]);
    $this->withToken($ownerToken)->getJson('/api/v1/deliveries/'.$publicId)
        ->assertOk()->assertJsonPath('data.access_role', 'sender');
    $this->withToken($ownerToken)->getJson('/api/v1/deliveries/'.$publicId.'/message')->assertNotFound();
    $this->withToken($otherToken)->getJson('/api/v1/deliveries/'.$publicId)->assertNotFound();
    $this->withToken($otherToken)->getJson('/api/v1/deliveries/'.$publicId.'/recipient-share-link')->assertNotFound();

    $this->withToken($ownerToken)->postJson('/api/v1/auth/logout')->assertOk();
    $this->withToken($ownerToken)->getJson('/api/v1/deliveries/'.$publicId)->assertNotFound();
});

it('stores saved recipients and locations only for their owner', function () {
    $first = User::factory()->create();
    $second = User::factory()->create();
    $firstToken = $this->postJson('/api/auth/login', ['email' => $first->email, 'password' => 'password'])->json('token');
    $secondToken = $this->postJson('/api/auth/login', ['email' => $second->email, 'password' => 'password'])->json('token');

    $location = $this->withToken($firstToken)->postJson('/api/account/locations', ['name' => 'Casa', 'label' => 'Meu endereço', 'latitude' => -8, 'longitude' => -34])->assertCreated()->json('data');
    $recipient = $this->withToken($firstToken)->postJson('/api/account/recipients', ['name' => 'Ana'])->assertCreated()->json('data');

    $this->withToken($secondToken)->getJson('/api/account/locations')->assertJsonCount(0, 'data');
    $this->withToken($secondToken)->deleteJson('/api/account/locations/'.$location['id'])->assertNotFound();
    $this->withToken($secondToken)->deleteJson('/api/account/recipients/'.$recipient['id'])->assertNotFound();
});

it('filters sent deliveries by a saved recipient across the complete history', function () {
    $user = User::factory()->create();
    $token = $this->postJson('/api/auth/login', [
        'email' => $user->email, 'password' => 'password',
    ])->json('token');

    $this->withToken($token)->postJson('/api/deliveries', deliveryPayload([
        'recipient_name' => 'Ana',
        'recipient_email' => 'ana@example.com',
    ]))->assertCreated();
    $this->withToken($token)->postJson('/api/deliveries', deliveryPayload([
        'recipient_name' => 'Bruno',
        'recipient_email' => 'bruno@example.com',
    ]))->assertCreated();

    $response = $this->withToken($token)->getJson('/api/account/deliveries?recipient_name=Ana&recipient_email=ANA%40example.com&per_page=1')
        ->assertOk()
        ->assertJsonPath('meta.total', 1)
        ->assertJsonPath('meta.per_page', 1);

    expect($response->json('data.0.recipient_name'))->toBe('Ana');
});

it('updates saved agenda items and searches recipients', function () {
    $user = User::factory()->create();
    $token = $this->postJson('/api/auth/login', [
        'email' => $user->email, 'password' => 'password',
    ])->json('token');
    $location = $this->withToken($token)->postJson('/api/account/locations', [
        'name' => 'Casa', 'label' => 'Rua antiga', 'latitude' => -8, 'longitude' => -34,
    ])->assertCreated()->json('data');
    $recipient = $this->withToken($token)->postJson('/api/account/recipients', [
        'name' => 'Ana Souza', 'email' => 'ana@example.com', 'nickname' => 'Aninha',
    ])->assertCreated()->json('data');

    $this->withToken($token)->putJson('/api/account/locations/'.$location['id'], [
        'name' => 'Casa nova', 'label' => 'Rua atual', 'latitude' => -8.1, 'longitude' => -34.1,
    ])->assertOk()->assertJsonPath('data.name', 'Casa nova');
    $this->withToken($token)->putJson('/api/account/recipients/'.$recipient['id'], [
        'name' => 'Ana Souza', 'email' => 'ana@example.com', 'nickname' => 'Aninha querida',
    ])->assertOk()->assertJsonPath('data.nickname', 'Aninha querida');

    $this->withToken($token)->getJson('/api/account/locations?search=atual')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.name', 'Casa nova');
    $this->withToken($token)->getJson('/api/account/recipients?search=querida')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $recipient['id']);
});

it('allows an account to configure and change its default location', function () {
    $user = User::factory()->create();
    $token = $this->postJson('/api/auth/login', [
        'email' => $user->email, 'password' => 'password',
    ])->json('token');

    $first = $this->withToken($token)->postJson('/api/account/locations', [
        'name' => 'Casa', 'label' => 'Meu endereço', 'latitude' => -8, 'longitude' => -34, 'is_default' => true,
    ])->assertCreated()->json('data');
    $second = $this->withToken($token)->postJson('/api/account/locations', [
        'name' => 'Escritório', 'label' => 'Meu trabalho', 'latitude' => -9, 'longitude' => -35,
    ])->assertCreated()->json('data');

    expect($first['is_default'])->toBeTrue();
    expect($second['is_default'])->toBeFalse();

    $this->withToken($token)->putJson('/api/account/locations/'.$second['id'].'/default')
        ->assertOk()->assertJsonPath('data.is_default', true);
    $locations = $this->withToken($token)->getJson('/api/account/locations')
        ->assertOk()->json('data');
    expect(collect($locations)->firstWhere('id', $second['id'])['is_default'])->toBeTrue();
    expect(collect($locations)->firstWhere('id', $first['id'])['is_default'])->toBeFalse();

    $this->withToken($token)->deleteJson('/api/account/locations/'.$second['id'].'/default')
        ->assertOk()->assertJsonPath('data.is_default', false);

    $locations = $this->withToken($token)->getJson('/api/account/locations')
        ->assertOk()->json('data');
    expect(collect($locations)->every(fn (array $location) => $location['is_default'] === false))->toBeTrue();
});

it('associates a delivery link with the authenticated account and protects it from other users', function () {
    $owner = User::factory()->create();
    $other = User::factory()->create();
    $ownerToken = $this->postJson('/api/auth/login', ['email' => $owner->email, 'password' => 'password'])->json('token');
    $otherToken = $this->postJson('/api/auth/login', ['email' => $other->email, 'password' => 'password'])->json('token');
    $delivery = $this->postJson('/api/deliveries', deliveryPayload())->assertCreated();

    $this->withToken($ownerToken)->postJson('/api/account/tracked-deliveries', [
        'public_id' => $delivery->json('data.public_id'),
        'access_token' => $delivery->json('recipient_access_token'),
        'label' => 'Carta importante',
    ])->assertCreated();

    $this->withToken($ownerToken)->getJson('/api/account/tracked-deliveries')->assertOk()->assertJsonPath('data.0.label', 'Carta importante');
    $this->withToken($otherToken)->getJson('/api/account/tracked-deliveries')->assertOk()->assertJsonCount(0, 'data');
    $this->withToken($ownerToken)->postJson('/api/account/tracked-deliveries', [
        'public_id' => $delivery->json('data.public_id'), 'access_token' => 'token-invalido',
    ])->assertUnprocessable()->assertJsonPath('error.code', 'INVALID_DELIVERY_LINK');
});

it('shows deliveries addressed to a registered recipient in their account', function () {
    $recipient = User::factory()->create(['email' => 'ana@example.com']);
    $recipientToken = $this->postJson('/api/auth/login', ['email' => 'ana@example.com', 'password' => 'password'])->json('token');

    $this->postJson('/api/deliveries', deliveryPayload([
        'recipient_name' => 'Ana', 'recipient_email' => 'ANA@example.com',
    ]))->assertCreated();
    Delivery::query()->update([
        'starts_at' => CarbonImmutable::now()->subHour(),
        'arrives_at' => CarbonImmutable::now()->subMinute(),
    ]);

    $this->withToken($recipientToken)->getJson('/api/account/incoming-deliveries')
        ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.recipient_name', 'Ana');
    $this->withToken($recipientToken)->getJson('/api/account/incoming-deliveries/'.Delivery::first()->public_id.'/token')
        ->assertOk()->assertJsonPath('data.role', 'recipient');
});

it('lets the email recipient open an arrived message with their account session', function () {
    $recipient = User::factory()->create(['email' => 'ana@example.com']);
    $other = User::factory()->create();
    $recipientToken = $this->postJson('/api/v1/auth/login', [
        'email' => $recipient->email, 'password' => 'password',
    ])->json('token');
    $otherToken = $this->postJson('/api/v1/auth/login', [
        'email' => $other->email, 'password' => 'password',
    ])->json('token');
    $created = $this->postJson('/api/v1/deliveries', deliveryPayload([
        'recipient_email' => 'ANA@example.com',
        'message' => 'Mensagem privada para Ana',
        'duration_minutes' => 1,
    ]))->assertCreated();
    $publicId = $created->json('data.public_id');

    $this->withToken($recipientToken)->getJson('/api/v1/deliveries/'.$publicId)
        ->assertOk()->assertJsonPath('data.access_role', 'recipient')->assertDontSee('Mensagem privada para Ana');
    $this->withToken($recipientToken)->getJson('/api/v1/deliveries/'.$publicId.'/message')
        ->assertForbidden()->assertJsonPath('error.code', 'DELIVERY_NOT_ARRIVED');
    $this->withToken($otherToken)->getJson('/api/v1/deliveries/'.$publicId)->assertNotFound();
    $this->withToken($otherToken)->getJson('/api/v1/deliveries/'.$publicId.'/message')->assertNotFound();

    CarbonImmutable::setTestNow(CarbonImmutable::now()->addMinutes(2));

    $this->withToken($recipientToken)->getJson('/api/v1/deliveries/'.$publicId.'/message')
        ->assertOk()->assertJsonPath('data.message', 'Mensagem privada para Ana');
    $this->withToken($recipientToken)->postJson('/api/v1/auth/logout')->assertOk();
    $this->withToken($recipientToken)->getJson('/api/v1/deliveries/'.$publicId.'/message')->assertNotFound();
});

it('gives a matching account the recipient role when sending to their own email', function () {
    $user = User::factory()->create(['email' => 'ana@example.com']);
    $token = $this->postJson('/api/v1/auth/login', [
        'email' => $user->email, 'password' => 'password',
    ])->json('token');
    $created = $this->withToken($token)->postJson('/api/v1/deliveries', deliveryPayload([
        'recipient_email' => 'ANA@example.com',
    ]))->assertCreated();

    $this->withToken($token)->getJson('/api/v1/deliveries/'.$created->json('data.public_id'))
        ->assertOk()->assertJsonPath('data.access_role', 'recipient');
    $this->withToken($token)->getJson('/api/v1/deliveries/'.$created->json('data.public_id').'?role=sender')
        ->assertOk()->assertJsonPath('data.access_role', 'sender');
    $this->withToken($token)->getJson('/api/v1/deliveries/'.$created->json('data.public_id').'/recipient-share-link')
        ->assertOk();
});

it('updates only the authenticated account profile name', function () {
    $user = User::factory()->create();
    $other = User::factory()->create();
    $token = $this->postJson('/api/auth/login', [
        'email' => $user->email, 'password' => 'password',
    ])->json('token');

    $this->patchJson('/api/account/profile', ['name' => 'Visitante'])->assertUnauthorized();
    $this->withToken($token)->patchJson('/api/account/profile', ['name' => ''])
        ->assertUnprocessable()->assertJsonValidationErrors('name');
    $this->withToken($token)->patchJson('/api/account/profile', [
        'name' => 'Ana Cartopia', 'email' => $other->email,
    ])->assertOk()->assertJsonPath('data.name', 'Ana Cartopia')
        ->assertJsonPath('data.email', $user->email);

    expect($user->fresh()->name)->toBe('Ana Cartopia')
        ->and($other->fresh()->name)->toBe($other->name);
});
