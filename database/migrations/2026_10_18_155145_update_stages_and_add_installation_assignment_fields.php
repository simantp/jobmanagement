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
        // 1. Update 'Job in Production' color to green (#16A34A)
        DB::table('workflow_stages')
            ->where('slug', 'job-in-production')
            ->orWhere('name', 'Job in Production')
            ->update([
                'color' => '#16A34A',
                'updated_at' => now(),
            ]);

        // 2. Ensure 'Job Completed' workflow stage exists as the final stage
        $existingCompleted = DB::table('workflow_stages')
            ->where('slug', 'job-completed')
            ->orWhere('name', 'Job Completed')
            ->first();

        if (! $existingCompleted) {
            $maxSort = (int) DB::table('workflow_stages')->max('sort_order');
            $newSort = max(180, $maxSort + 10);

            DB::table('workflow_stages')->insert([
                'name' => 'Job Completed',
                'slug' => 'job-completed',
                'color' => '#059669',
                'description' => 'Project completed and signed off. All installations, handovers, and documentation finalized.',
                'sort_order' => $newSort,
                'is_active' => true,
                'is_default' => false,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        // 3. Add installation assignment fields to job_tickets table
        Schema::table('job_tickets', function (Blueprint $table) {
            $table->string('installation_assigned_type', 20)->nullable()->after('design_claimed_at'); // staff, group, team
            $table->json('installation_staff_ids')->nullable()->after('installation_assigned_type');
            $table->foreignId('installation_team_id')->nullable()->constrained('teams')->nullOnDelete()->after('installation_staff_ids');
            $table->timestamp('installation_assigned_at')->nullable()->after('installation_team_id');
            $table->foreignId('installation_assigned_by')->nullable()->constrained('users')->nullOnDelete()->after('installation_assigned_at');
            $table->text('installation_instructions')->nullable()->after('installation_assigned_by');
            $table->foreignId('installation_claimed_by')->nullable()->constrained('users')->nullOnDelete()->after('installation_instructions');
            $table->timestamp('installation_claimed_at')->nullable()->after('installation_claimed_by');
            $table->date('installation_scheduled_date')->nullable()->after('installation_claimed_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('job_tickets', function (Blueprint $table) {
            $table->dropForeign(['installation_team_id']);
            $table->dropForeign(['installation_assigned_by']);
            $table->dropForeign(['installation_claimed_by']);
            $table->dropColumn([
                'installation_assigned_type',
                'installation_staff_ids',
                'installation_team_id',
                'installation_assigned_at',
                'installation_assigned_by',
                'installation_instructions',
                'installation_claimed_by',
                'installation_claimed_at',
                'installation_scheduled_date',
            ]);
        });

        DB::table('workflow_stages')
            ->where('slug', 'job-completed')
            ->delete();

        DB::table('workflow_stages')
            ->where('slug', 'job-in-production')
            ->update([
                'color' => '#B91C1C',
                'updated_at' => now(),
            ]);
    }
};
