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
        // 1. Performance indexes for job_tickets
        Schema::table('job_tickets', function (Blueprint $table) {
            $table->index(['status', 'assigned_to'], 'idx_jobs_status_assigned');
            $table->index(['status', 'created_at'], 'idx_jobs_status_created');
            $table->index(['current_stage_id', 'status'], 'idx_jobs_stage_status');
            $table->index(['priority', 'status'], 'idx_jobs_priority_status');
        });

        // 2. Performance indexes for app_notifications
        Schema::table('app_notifications', function (Blueprint $table) {
            $table->index(['user_id', 'read_at', 'type'], 'idx_notif_user_read_type');
            $table->index(['user_id', 'created_at'], 'idx_notif_user_created');
        });

        // 3. Performance indexes for chat_messages
        Schema::table('chat_messages', function (Blueprint $table) {
            $table->index(['channel_id', 'created_at'], 'idx_chat_channel_created');
            $table->index(['user_id', 'created_at'], 'idx_chat_user_created');
        });

        // 4. Performance indexes for job_notes & job_attachments
        Schema::table('job_notes', function (Blueprint $table) {
            $table->index(['job_ticket_id', 'created_at'], 'idx_notes_job_created');
        });

        Schema::table('job_attachments', function (Blueprint $table) {
            $table->index(['job_ticket_id', 'file_type'], 'idx_attachments_job_type');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('job_tickets', function (Blueprint $table) {
            $table->dropIndex('idx_jobs_status_assigned');
            $table->dropIndex('idx_jobs_status_created');
            $table->dropIndex('idx_jobs_stage_status');
            $table->dropIndex('idx_jobs_priority_status');
        });

        Schema::table('app_notifications', function (Blueprint $table) {
            $table->dropIndex('idx_notif_user_read_type');
            $table->dropIndex('idx_notif_user_created');
        });

        Schema::table('chat_messages', function (Blueprint $table) {
            $table->dropIndex('idx_chat_channel_created');
            $table->dropIndex('idx_chat_user_created');
        });

        Schema::table('job_notes', function (Blueprint $table) {
            $table->dropIndex('idx_notes_job_created');
        });

        Schema::table('job_attachments', function (Blueprint $table) {
            $table->dropIndex('idx_attachments_job_type');
        });
    }
};
