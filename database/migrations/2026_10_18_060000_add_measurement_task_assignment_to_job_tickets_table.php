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
        Schema::table('job_tickets', function (Blueprint $table): void {
            $table->string('measurement_assigned_type', 50)->nullable()->after('client_id'); // 'staff' | 'group' | 'team'
            $table->json('measurement_staff_ids')->nullable()->after('measurement_assigned_type');
            $table->foreignId('measurement_team_id')->nullable()->after('measurement_staff_ids')->constrained('teams')->nullOnDelete();
            $table->timestamp('measurement_assigned_at')->nullable()->after('measurement_team_id');
            $table->foreignId('measurement_assigned_by')->nullable()->after('measurement_assigned_at')->constrained('users')->nullOnDelete();
            $table->text('measurement_instructions')->nullable()->after('measurement_assigned_by');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('job_tickets', function (Blueprint $table): void {
            $table->dropForeign(['measurement_team_id']);
            $table->dropForeign(['measurement_assigned_by']);
            $table->dropColumn([
                'measurement_assigned_type',
                'measurement_staff_ids',
                'measurement_team_id',
                'measurement_assigned_at',
                'measurement_assigned_by',
                'measurement_instructions',
            ]);
        });
    }
};
