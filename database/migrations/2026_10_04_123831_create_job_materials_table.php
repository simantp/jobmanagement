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
        Schema::create('job_materials', function (Blueprint $table) {
            $table->id();
            $table->foreignId('job_ticket_id')->constrained('job_tickets')->cascadeOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('name');
            $table->string('category')->nullable();
            $table->decimal('quantity', 10, 2)->default(1.00);
            $table->string('unit')->default('pcs');
            $table->decimal('unit_cost', 10, 2)->nullable()->default(0.00);
            $table->decimal('total_cost', 10, 2)->nullable()->default(0.00);
            $table->string('supplier')->nullable();
            $table->string('status')->default('allocated'); // 'allocated', 'in_stock', 'ordered', 'used'
            $table->text('notes')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('job_materials');
    }
};
