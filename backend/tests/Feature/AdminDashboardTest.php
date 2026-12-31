<?php

use App\Models\Delivery;
use App\Models\User;
use App\Services\CreateDelivery;
use Carbon\CarbonImmutable;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    config(['deliveries.admin_token' => 'test-admin-token']);
});

it('protects the dashboard and courier mutations on both API versions', function () {
    foreach (['/api', '/api/v1'] as $prefix) {
        $this->getJson("$prefix/admin/sent-count")->assertUnauthorized();
        $this->getJson("$prefix/admin/active-map-deliveries")->assertUnauthorized();
        $this->postJson("$prefix/admin/couriers")->assertUnauthorized();
        $this->putJson("$prefix/admin/couriers/postal-cat")->assertUnauthorized();
        $this->deleteJson("$prefix/admin/couriers/postal-cat")->assertUnauthorized();
        $this->getJson("$prefix/couriers")->assertOk()->assertJsonCount(3, 'data');
    }
});

it('counts started letters by sender and inclusive UTC dates independently of creation time', function () {
    $user = User::factory()->create();
    $now = CarbonImmutable::parse('2026-12-12 12:00 UTC');
    CarbonImmutable::setTestNow($now);
    foreach ([-2, -1, 0, 1] as $days) {
        $start = $now->addDays($days)->startOfDay();
        app(CreateDelivery::class)->handle(deliveryPayload(), $user->id)['delivery']
            ->forceFill(['starts_at' => $start, 'arrives_at' => $start->addHour()])->save();
    }
    app(CreateDelivery::class)->handle(deliveryPayload());
    app(CreateDelivery::class)->handle(deliveryPayload(), User::factory()->create()->id);
    $this->withToken('test-admin-token');
    $url = '/api/v1/admin/sent-count';
    $this->getJson($url)->assertOk()->assertJsonPath('data.total', 5)->assertJsonPath('data.arrived', 3)->assertJsonPath('data.opened', 0);
    $this->getJson("$url?user_id=$user->id&from=2026-12-11&to=2026-12-12")->assertJsonPath('data.total', 2);
    $this->getJson("$url?to=2026-12-10")->assertJsonPath('data.total', 1);
    $this->getJson("$url?from=2026-12-12&to=2026-12-10")->assertUnprocessable();
    $this->getJson("$url?from=invalid")->assertUnprocessable();
});

it('caps the global map at five upcoming mappable arrivals without private content', function () {
    $now = CarbonImmutable::now('UTC');
    CarbonImmutable::setTestNow($now);
    $service = app(CreateDelivery::class);
    $service->handle(deliveryPayload(['duration_minutes' => 1]));
    $points = [
        'origin_location' => ['label' => 'A', 'latitude' => 10, 'longitude' => 20],
        'destination_location' => ['label' => 'B', 'latitude' => 11, 'longitude' => 21],
    ];
    foreach (range(8, 1) as $minutes) {
        $delivery = $service->handle(deliveryPayload($points + ['duration_minutes' => $minutes]))['delivery'];
        if ($minutes === 1) {
            $delivery->forceFill(['starts_at' => $now->subHour(), 'arrives_at' => $now])->save();
        } elseif ($minutes === 2) {
            $delivery->forceFill(['starts_at' => $now->addMinute()])->save();
        } else {
            $ids[$minutes] = $delivery->public_id;
        }
    }
    $this->withToken('test-admin-token')->getJson('/api/v1/admin/active-map-deliveries?limit=500')
        ->assertOk()->assertJsonCount(5, 'data')->assertJsonPath('meta.limit', 5)
        ->assertJsonPath('data.0.public_id', $ids[3])->assertJsonPath('data.4.public_id', $ids[7])
        ->assertJsonMissingPath('data.0.message')->assertJsonMissingPath('data.0.access_token_hash');
});

it('manages the catalog while retaining historical couriers and a working default', function () {
    Storage::fake('public');
    $fields = ['code' => 'gato-azul', 'label' => 'Gato', 'motto' => 'Já vou!', 'description' => 'Rápido'];
    $url = '/api/v1/admin/couriers';
    $this->withToken('test-admin-token');
    $this->postJson($url, $fields)->assertUnprocessable()->assertJsonValidationErrors('image');
    $this->post($url, $fields + ['image' => UploadedFile::fake()->image('gato.png')], ['Accept' => 'application/json'])
        ->assertCreated()->assertJsonPath('data.3.art', 'custom');
    $this->postJson($url, $fields)->assertUnprocessable();
    $this->withToken('test-admin-token')->putJson("$url/gato-azul", ['label' => 'Azul'] + $fields)->assertJsonPath('data.3.label', 'Azul');
    $payload = deliveryPayload(['courier' => 'gato-azul']);
    $this->withoutToken()->postJson('/api/v1/deliveries', $payload)->assertCreated();
    $this->withToken('test-admin-token')->deleteJson("$url/gato-azul")->assertJsonPath('data.3.active', false);
    $this->withoutToken()->postJson('/api/v1/deliveries', $payload)->assertUnprocessable();
    expect(Delivery::sole()->courier)->toBe('gato-azul');
    $this->withToken('test-admin-token')->deleteJson("$url/paper-swallow")->assertOk();
    $this->deleteJson("$url/postal-cat")->assertOk();
    $this->deleteJson("$url/little-dragon")->assertUnprocessable();
    $this->withoutToken()->postJson('/api/v1/deliveries', deliveryPayload())->assertCreated()->assertJsonPath('data.courier', 'little-dragon');
    $this->withToken('test-admin-token')->putJson("$url/gato-azul", $fields)->assertJsonPath('data.3.active', true);
});

it('stores and serves an uploaded courier image from the public catalog', function () {
    Storage::fake('public');
    $url = '/api/v1/admin/couriers';
    $fields = [
        'code' => 'fox-runner',
        'label' => 'Raposa',
        'motto' => 'Sempre encontra o caminho.',
        'description' => 'Atenta e veloz.',
        'image' => UploadedFile::fake()->image('fox.png'),
        'animation' => UploadedFile::fake()->image('fox.gif'),
    ];

    $response = $this->withToken('test-admin-token')
        ->post($url, $fields, ['Accept' => 'application/json'])
        ->assertCreated();

    $imageUrl = $response->json('data.3.image_url');
    expect($imageUrl)->toContain('/api/couriers/assets/');
    $animationUrl = $response->json('data.3.animation_url');
    expect($animationUrl)->toContain('/api/couriers/assets/');
    expect(Storage::disk('public')->allFiles('couriers'))->toHaveCount(2);
    $this->get(parse_url($imageUrl, PHP_URL_PATH))->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff');
    $this->get(parse_url($animationUrl, PHP_URL_PATH))->assertOk();
    $this->get('/api/couriers/assets/unknown.webp')->assertNotFound();

    $this->getJson('/api/v1/couriers')
        ->assertOk()
        ->assertJsonPath('data.3.image_url', $imageUrl)
        ->assertJsonPath('data.3.animation_url', $animationUrl);

    unset($fields['image'], $fields['animation'], $fields['code']);
    $this->putJson("$url/fox-runner", $fields)
        ->assertOk()->assertJsonPath('data.3.animation_url', $animationUrl);
    $this->putJson("$url/fox-runner", $fields + ['remove_animation' => true])
        ->assertOk()->assertJsonPath('data.3.animation_url', null)
        ->assertJsonPath('data.3.image_url', $imageUrl);
    expect(Storage::disk('public')->allFiles('couriers'))->toHaveCount(1);
    $this->get(parse_url($animationUrl, PHP_URL_PATH))->assertNotFound();
    $this->get(parse_url($imageUrl, PHP_URL_PATH))->assertOk();
});
