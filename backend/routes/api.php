<?php

use App\Http\Controllers\AccountDeliveryController;
use App\Http\Controllers\AccountProfileController;
use App\Http\Controllers\AccountLocationController;
use App\Http\Controllers\AccountPreferenceController;
use App\Http\Controllers\AccountRecipientController;
use App\Http\Controllers\AccountTrackingController;
use App\Http\Controllers\AdminDeliveryController;
use App\Http\Controllers\AdminUserController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\DeliveryController;
use App\Http\Controllers\DeviceController;
use Illuminate\Support\Facades\Route;

Route::get('/health', function () {
    return response()->json(['status' => 'ok']);
});

Route::post('/auth/register', [AuthController::class, 'register']);
Route::post('/auth/login', [AuthController::class, 'login']);

Route::middleware('user.auth')->group(function (): void {
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::patch('/account/profile', [AccountProfileController::class, 'update']);
    Route::get('/account/deliveries', [AccountDeliveryController::class, 'deliveries']);
    Route::get('/account/deliveries/{publicId}/token', [AccountDeliveryController::class, 'sentDeliveryToken']);
    Route::get('/account/active-map-deliveries', [AccountDeliveryController::class, 'activeMapDeliveries']);
    Route::get('/account/incoming-deliveries', [AccountDeliveryController::class, 'incomingDeliveries']);
    Route::get('/account/incoming-deliveries/{publicId}/token', [AccountDeliveryController::class, 'incomingDeliveryToken']);
    Route::get('/account/delivery-settings', [AccountDeliveryController::class, 'deliverySettings']);
    Route::put('/account/delivery-settings', [AccountDeliveryController::class, 'updateDeliverySettings']);
    Route::get('/account/recipient-delivery-options', [AccountDeliveryController::class, 'recipientDeliveryOptions']);
    Route::get('/account/locations', [AccountLocationController::class, 'index']);
    Route::post('/account/locations', [AccountLocationController::class, 'store']);
    Route::put('/account/locations/{location}/default', [AccountLocationController::class, 'setDefault']);
    Route::delete('/account/locations/{location}/default', [AccountLocationController::class, 'clearDefault']);
    Route::delete('/account/locations/{location}', [AccountLocationController::class, 'destroy']);
    Route::put('/account/locations/{location}', [AccountLocationController::class, 'update']);
    Route::get('/account/recipients', [AccountRecipientController::class, 'index']);
    Route::post('/account/recipients', [AccountRecipientController::class, 'store']);
    Route::delete('/account/recipients/{recipient}', [AccountRecipientController::class, 'destroy']);
    Route::put('/account/recipients/{recipient}', [AccountRecipientController::class, 'update']);
    Route::get('/account/delivery-preferences', [AccountPreferenceController::class, 'index']);
    Route::post('/account/delivery-preferences', [AccountPreferenceController::class, 'store']);
    Route::delete('/account/delivery-preferences/{preference}', [AccountPreferenceController::class, 'destroy']);
    Route::get('/account/tracked-deliveries', [AccountTrackingController::class, 'index']);
    Route::post('/account/tracked-deliveries', [AccountTrackingController::class, 'store']);
    Route::get('/account/tracked-deliveries/{trackedDelivery}/token', [AccountTrackingController::class, 'token']);
    Route::delete('/account/tracked-deliveries/{trackedDelivery}', [AccountTrackingController::class, 'destroy']);
    Route::post('/account/devices', [DeviceController::class, 'store']);
    Route::delete('/account/devices/{device}', [DeviceController::class, 'destroy']);
});

Route::post('/deliveries', [DeliveryController::class, 'store'])
    ->middleware(['throttle:delivery-creation', 'user.optional']);
Route::get('/deliveries/{publicId}', [DeliveryController::class, 'show'])
    ->middleware('throttle:delivery-tracking');
Route::get('/deliveries/{publicId}/recipient-share-link', [DeliveryController::class, 'recipientShareLink'])
    ->middleware('throttle:delivery-tracking');
Route::get('/deliveries/{publicId}/message', [DeliveryController::class, 'message'])
    ->middleware('throttle:message-opening');
Route::get('/deliveries/{publicId}/challenge', [DeliveryController::class, 'challenge'])
    ->middleware('throttle:delivery-challenge');
Route::post('/deliveries/{publicId}/challenge', [DeliveryController::class, 'attemptChallenge'])
    ->middleware('throttle:delivery-challenge');
Route::post('/deliveries/{publicId}/challenge/reset', [DeliveryController::class, 'resetChallenge'])
    ->middleware('throttle:delivery-challenge');

Route::middleware('admin.access')->prefix('admin')->group(function (): void {
    Route::get('/users', [AdminUserController::class, 'index']);
    Route::get('/users/{userId}', [AdminUserController::class, 'show']);
    Route::get('/deliveries', [AdminDeliveryController::class, 'index']);
    Route::post('/deliveries/{publicId}/regenerate-links', [AdminDeliveryController::class, 'regenerateLinks']);
    Route::delete('/deliveries/{publicId}', [AdminDeliveryController::class, 'destroy']);
});

Route::prefix('v1')->group(function (): void {
    require __DIR__.'/api_v1.php';
});
