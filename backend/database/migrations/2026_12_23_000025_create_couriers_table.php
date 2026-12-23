<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('couriers', function (Blueprint $table) {
            $table->id();
            $table->string('code', 48)->unique();
            $table->string('label', 60);
            $table->string('description', 160);
            $table->string('motto', 100);
            $table->string('art', 48);
            $table->boolean('active')->default(true);
        });

        foreach ([
            ['paper-swallow', 'Andorinha de Papel', 'Leve e veloz, desliza pelo caminho.', 'Encontra o vento certo.'],
            ['postal-cat', 'Gatinho Carteiro', 'Cuidadoso, curioso e cheio de charme.', 'Nunca perde uma esquina.'],
            ['little-dragon', 'Dragão Mensageiro', 'Corajoso, caloroso e pronto para voar.', 'Aquece a rota até chegar.'],
        ] as [$code, $label, $description, $motto]) {
            DB::table('couriers')->insert(compact('code', 'label', 'description', 'motto') + ['art' => $code]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('couriers');
    }
};
