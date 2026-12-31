<?php

use App\Http\Controllers\AdminDeliveryController;
use App\Http\Controllers\AdminUserController;
use App\Http\Controllers\CourierController;
use Illuminate\Support\Facades\Route;

Route::get('/couriers', [CourierController::class, 'index']);
Route::get('/couriers/assets/{filename}', [CourierController::class, 'asset'])
    ->where('filename', '[A-Za-z0-9_-]+\.(png|jpe?g|gif|webp)');

Route::middleware('admin.access')->prefix('admin')->group(function (): void {
    Route::post('/couriers', [CourierController::class, 'store']);
    Route::put('/couriers/{code}', [CourierController::class, 'update']);
    Route::delete('/couriers/{code}', [CourierController::class, 'destroy']);
    Route::get('/sent-count', [AdminDeliveryController::class, 'sentCount']);
    Route::get('/active-map-deliveries', [AdminDeliveryController::class, 'activeMap']);
    Route::get('/users', [AdminUserController::class, 'index']);
    Route::get('/users/{userId}', [AdminUserController::class, 'show']);
    Route::get('/deliveries', [AdminDeliveryController::class, 'index']);
    Route::post('/deliveries/{publicId}/regenerate-links', [AdminDeliveryController::class, 'regenerateLinks']);
    Route::delete('/deliveries/{publicId}', [AdminDeliveryController::class, 'destroy']);
});
