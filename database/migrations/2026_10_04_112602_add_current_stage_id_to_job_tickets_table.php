<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('job_tickets', function (Blueprint $table) {
            $table->foreignId('current_stage_id')->nullable()->after('status')->constrained('workflow_stages')->nullOnDelete();
        });

        // Backfill current_stage_id for existing jobs
        $leadStage = DB::table('workflow_stages')->where('slug', 'lead')->first();
        if ($leadStage) {
            DB::table('job_tickets')->whereNull('current_stage_id')->update([
                'current_stage_id' => $leadStage->id,
            ]);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('job_tickets', function (Blueprint $table) {
            $table->dropForeign(['current_stage_id']);
            $table->dropColumn('current_stage_id');
        });
    }
};
