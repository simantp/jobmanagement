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
        Schema::table('job_tickets', function (Blueprint $table) {
            $table->string('design_assigned_type', 20)->nullable()->after('measurement_instructions'); // staff, group, team
            $table->json('design_staff_ids')->nullable()->after('design_assigned_type');
            $table->foreignId('design_team_id')->nullable()->constrained('teams')->nullOnDelete()->after('design_staff_ids');
            $table->timestamp('design_assigned_at')->nullable()->after('design_team_id');
            $table->foreignId('design_assigned_by')->nullable()->constrained('users')->nullOnDelete()->after('design_assigned_at');
            $table->text('design_instructions')->nullable()->after('design_assigned_by');
            $table->foreignId('design_claimed_by')->nullable()->constrained('users')->nullOnDelete()->after('design_instructions');
            $table->timestamp('design_claimed_at')->nullable()->after('design_claimed_by');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('job_tickets', function (Blueprint $table) {
            $table->dropForeign(['design_team_id']);
            $table->dropForeign(['design_assigned_by']);
            $table->dropForeign(['design_claimed_by']);
            $table->dropColumn([
                'design_assigned_type',
                'design_staff_ids',
                'design_team_id',
                'design_assigned_at',
                'design_assigned_by',
                'design_instructions',
                'design_claimed_by',
                'design_claimed_at',
            ]);
        });
    }
};
