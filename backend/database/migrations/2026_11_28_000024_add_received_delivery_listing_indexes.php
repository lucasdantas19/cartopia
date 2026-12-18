<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('deliveries', function (Blueprint $table): void {
            $table->index(
                ['recipient_user_id', 'arrives_at', 'id'],
                'deliveries_recipient_user_arrival_idx',
            );
        });

        if (DB::connection()->getDriverName() === 'pgsql') {
            DB::statement('CREATE INDEX deliveries_recipient_email_arrival_idx ON deliveries (LOWER(recipient_email), arrives_at, id)');
        }
    }

    public function down(): void
    {
        if (DB::connection()->getDriverName() === 'pgsql') {
            DB::statement('DROP INDEX IF EXISTS deliveries_recipient_email_arrival_idx');
        }

        Schema::table('deliveries', function (Blueprint $table): void {
            $table->dropIndex('deliveries_recipient_user_arrival_idx');
        });
    }
};
