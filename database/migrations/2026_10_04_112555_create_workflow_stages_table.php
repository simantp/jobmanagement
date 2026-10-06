<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('workflow_stages', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('color')->default('#EA580C');
            $table->text('description')->nullable();
            $table->integer('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->boolean('is_default')->default(false);
            $table->timestamps();
        });

        // Seed initial 17 workflow stages
        $initialStages = [
            ['name' => 'Lead', 'color' => '#8B5CF6', 'description' => 'Initial customer inquiry or field lead captured.', 'is_default' => true],
            ['name' => 'Measurement Required', 'color' => '#F59E0B', 'description' => 'Site visit required to take exact dimensions and survey.'],
            ['name' => 'Measurement Completed', 'color' => '#10B981', 'description' => 'Site measurements verified and recorded.'],
            ['name' => 'Quote Sent', 'color' => '#0284C7', 'description' => 'Formal quotation sent to customer for review.'],
            ['name' => 'Quote Approved', 'color' => '#059669', 'description' => 'Client approved quote and terms.'],
            ['name' => 'In Design Desk', 'color' => '#EC4899', 'description' => 'Graphic design / signage proofs in progress.'],
            ['name' => 'Design Sent for Approval', 'color' => '#6366F1', 'description' => 'Artwork sent to client for sign-off.'],
            ['name' => 'Design Revision Required', 'color' => '#E11D48', 'description' => 'Client requested modifications or adjustments.'],
            ['name' => 'Design Approved', 'color' => '#14B8A6', 'description' => 'Artwork sign-off received. Ready for production.'],
            ['name' => 'Invoice Sent / Awaiting Payment', 'color' => '#F97316', 'description' => 'Deposit or full invoice issued to client.'],
            ['name' => 'Job in Production', 'color' => '#B91C1C', 'description' => 'Fabrication, printing, or assembly actively underway.'],
            ['name' => 'Ready for Pick Up – RIVERWOOD', 'color' => '#D97706', 'description' => 'Items completed and waiting at Riverwood branch.'],
            ['name' => 'Ready for Pick Up – ROCKDALE', 'color' => '#CA8A04', 'description' => 'Items completed and waiting at Rockdale branch.'],
            ['name' => 'Ready to Transfer', 'color' => '#4F46E5', 'description' => 'Consignment packaged for inter-branch transfer.'],
            ['name' => 'Ready to Dispatch – RIV', 'color' => '#0D9488', 'description' => 'Ready for courier or vehicle dispatch from Riverwood.'],
            ['name' => 'Ready to Dispatch – ROCK', 'color' => '#0891B2', 'description' => 'Ready for courier or vehicle dispatch from Rockdale.'],
            ['name' => 'Ready to Install / Call Client and Set Date', 'color' => '#16A34A', 'description' => 'Installation crew scheduled; client contact confirmed.'],
        ];

        $now = now();
        foreach ($initialStages as $index => $stage) {
            DB::table('workflow_stages')->insert([
                'name' => $stage['name'],
                'slug' => Str::slug($stage['name']),
                'color' => $stage['color'],
                'description' => $stage['description'] ?? null,
                'sort_order' => ($index + 1) * 10,
                'is_active' => true,
                'is_default' => $stage['is_default'] ?? false,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('workflow_stages');
    }
};
