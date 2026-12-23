<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('deliveries', function (Blueprint $table) {
            $table->index(['user_id', 'starts_at']);
            $table->index('starts_at');
            $table->index(['arrives_at', 'id']);
        });
    }

    public function down(): void
    {
        Schema::table('deliveries', function (Blueprint $table) {
            $table->dropIndex(['user_id', 'starts_at']);
            $table->dropIndex(['starts_at']);
            $table->dropIndex(['arrives_at', 'id']);
        });
    }
};
