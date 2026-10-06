<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('job_quote_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('job_quote_id')->constrained('job_quotes')->cascadeOnDelete();
            $table->text('description');
            $table->decimal('quantity', 10, 2)->default(1.00);
            $table->string('unit')->default('item'); // item, sqm, l/m, hrs, set, etc.
            $table->decimal('unit_price', 12, 2)->default(0.00);
            $table->decimal('total', 12, 2)->default(0.00);
            $table->integer('sort_order')->default(0);
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('job_quote_items');
    }
};
