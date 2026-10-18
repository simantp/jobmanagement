<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // 1. Find the sort_order of "Measurement Required" stage
        $measurementRequired = DB::table('workflow_stages')
            ->where('slug', 'measurement-required')
            ->first();

        $measurementCompleted = DB::table('workflow_stages')
            ->where('slug', 'measurement-completed')
            ->first();

        // Target sort_order between Measurement Required (20) and Measurement Completed (30), e.g. 25
        $newSortOrder = 25;
        if ($measurementRequired && $measurementCompleted) {
            $newSortOrder = (int) round(($measurementRequired->sort_order + $measurementCompleted->sort_order) / 2);
            // If they are consecutive (e.g. 20 and 21), bump all subsequent stages up by 10
            if ($newSortOrder === (int) $measurementRequired->sort_order || $newSortOrder === (int) $measurementCompleted->sort_order) {
                DB::table('workflow_stages')
                    ->where('sort_order', '>', $measurementRequired->sort_order)
                    ->increment('sort_order', 10);
                $newSortOrder = (int) $measurementRequired->sort_order + 5;
            }
        } elseif ($measurementRequired) {
            $newSortOrder = (int) $measurementRequired->sort_order + 5;
        }

        // Insert "On Site" stage if it doesn't already exist
        $existing = DB::table('workflow_stages')
            ->where('slug', 'on-site')
            ->first();

        if (! $existing) {
            DB::table('workflow_stages')->insert([
                'name' => 'On Site',
                'slug' => 'on-site',
                'color' => '#0284C7',
                'description' => 'Technician or crew actively present on customer site conducting surveys, taking measurements and photos.',
                'sort_order' => $newSortOrder,
                'is_active' => true,
                'is_default' => false,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('workflow_stages')
            ->where('slug', 'on-site')
            ->delete();
    }
};
