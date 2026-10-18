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
        $inDesignDesk = DB::table('workflow_stages')
            ->where('slug', 'in-design-desk')
            ->first();

        $designSent = DB::table('workflow_stages')
            ->where('slug', 'design-sent-for-approval')
            ->first();

        $newSortOrder = 65;
        if ($inDesignDesk && $designSent) {
            $newSortOrder = (int) round(($inDesignDesk->sort_order + $designSent->sort_order) / 2);
            if ($newSortOrder === (int) $inDesignDesk->sort_order || $newSortOrder === (int) $designSent->sort_order) {
                DB::table('workflow_stages')
                    ->where('sort_order', '>', $inDesignDesk->sort_order)
                    ->increment('sort_order', 10);
                $newSortOrder = (int) $inDesignDesk->sort_order + 5;
            }
        } elseif ($inDesignDesk) {
            $newSortOrder = (int) $inDesignDesk->sort_order + 5;
        }

        $existing = DB::table('workflow_stages')
            ->where('slug', 'design-completed')
            ->first();

        if (! $existing) {
            DB::table('workflow_stages')->insert([
                'name' => 'Design Completed',
                'slug' => 'design-completed',
                'color' => '#0D9488',
                'description' => 'Graphic design and artwork completed by assigned designer. Production mockups and drawings uploaded and verified.',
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
            ->where('slug', 'design-completed')
            ->delete();
    }
};
