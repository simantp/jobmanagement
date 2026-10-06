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
        Schema::create('teams', function (Blueprint $table): void {
            $table->id();
            $table->string('name');
            $table->string('slug')->nullable();
            $table->text('description')->nullable();
            $table->string('type')->default('task_specific'); // 'job_specific' or 'task_specific'
            $table->string('specialty')->nullable(); // e.g. "Site Installation", "Vinyl Wrapping", "CNC & Metalwork", "Electrical"
            $table->foreignId('leader_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('job_ticket_id')->nullable()->constrained('job_tickets')->nullOnDelete();
            $table->string('color', 30)->default('#EA580C');
            $table->boolean('is_active')->default(true);
            $table->softDeletes();
            $table->timestamps();
        });

        Schema::create('team_user', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('team_id')->constrained('teams')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('role_in_team')->nullable()->default('member'); // 'leader', 'member', 'technician', 'specialist'
            $table->timestamps();

            $table->unique(['team_id', 'user_id']);
        });

        Schema::table('job_tickets', function (Blueprint $table): void {
            $table->foreignId('team_id')->nullable()->after('assigned_to')->constrained('teams')->nullOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('job_tickets', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('team_id');
        });

        Schema::dropIfExists('team_user');
        Schema::dropIfExists('teams');
    }
};
