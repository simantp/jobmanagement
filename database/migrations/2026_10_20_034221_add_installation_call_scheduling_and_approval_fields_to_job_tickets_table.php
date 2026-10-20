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
            // Client Call Confirmation details recorded by assigned staff
            $table->dateTime('installation_call_date')->nullable()->after('installation_scheduled_date');
            $table->foreignId('installation_called_by')->nullable()->after('installation_call_date')->constrained('users')->nullOnDelete();
            $table->string('installation_client_confirmed', 50)->nullable()->after('installation_called_by'); // 'confirmed', 'pending_reschedule', 'client_unreachable', etc.
            $table->text('installation_client_notes')->nullable()->after('installation_client_confirmed');

            // Installation Team Approval workflow
            $table->string('installation_team_status', 50)->default('pending')->after('installation_client_notes'); // 'pending', 'approved', 'reschedule_requested'
            $table->foreignId('installation_approved_by')->nullable()->after('installation_team_status')->constrained('users')->nullOnDelete();
            $table->dateTime('installation_approved_at')->nullable()->after('installation_approved_by');
            $table->text('installation_reschedule_reason')->nullable()->after('installation_approved_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('job_tickets', function (Blueprint $table) {
            $table->dropForeign(['installation_called_by']);
            $table->dropForeign(['installation_approved_by']);
            $table->dropColumn([
                'installation_call_date',
                'installation_called_by',
                'installation_client_confirmed',
                'installation_client_notes',
                'installation_team_status',
                'installation_approved_by',
                'installation_approved_at',
                'installation_reschedule_reason',
            ]);
        });
    }
};
