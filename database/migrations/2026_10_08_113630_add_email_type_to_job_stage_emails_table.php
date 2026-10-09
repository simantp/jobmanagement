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
        Schema::table('job_stage_emails', function (Blueprint $table) {
            $table->string('email_type')->default('stage_update')->after('workflow_stage_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('job_stage_emails', function (Blueprint $table) {
            $table->dropColumn('email_type');
        });
    }
};
