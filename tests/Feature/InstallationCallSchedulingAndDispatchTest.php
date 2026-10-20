<?php

namespace Tests\Feature;

use App\Models\JobTicket;
use App\Models\Team;
use App\Models\User;
use App\Models\WorkflowStage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InstallationCallSchedulingAndDispatchTest extends TestCase
{
    use RefreshDatabase;

    public function test_can_assign_single_staff_during_transfer_and_dispatch_stages(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'is_active' => true]);
        $staff = User::factory()->create(['role' => 'staff', 'is_active' => true]);

        $stageTransfer = WorkflowStage::firstOrCreate(
            ['slug' => 'ready-to-transfer'],
            ['name' => 'Ready to Transfer', 'color' => '#4F46E5', 'sort_order' => 140, 'is_active' => true]
        );

        $job = JobTicket::factory()->create([
            'status' => 'in_progress',
            'assigned_to' => null,
        ]);

        $response = $this->actingAs($admin)->patch(route('jobs.update-stage', $job->id), [
            'stage_id' => $stageTransfer->id,
            'assigned_staff_id' => $staff->id,
            'confirmed' => true,
            'confirmed_by_name' => $admin->name,
        ]);

        $response->assertSessionHasNoErrors();
        $response->assertRedirect();
        $fresh = $job->fresh();
        $this->assertEquals($stageTransfer->id, $fresh->current_stage_id);
        $this->assertEquals($staff->id, $fresh->assigned_to);
    }

    public function test_assigned_staff_can_record_client_call_and_schedule_installation(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'is_active' => true]);
        $callerStaff = User::factory()->create(['role' => 'staff', 'is_active' => true]);
        $crewMember = User::factory()->create(['role' => 'staff', 'is_active' => true]);

        $installTeam = Team::create([
            'name' => 'Installation Rigging Crew',
            'type' => 'task_specific',
            'specialty' => 'Site Installation & Rigging',
            'is_active' => true,
        ]);
        $installTeam->members()->sync([$crewMember->id]);

        $stageInstall = WorkflowStage::firstOrCreate(
            ['slug' => 'ready-to-install-call-client-and-set-date'],
            ['name' => 'Ready to Install / Call Client and Set Date', 'color' => '#16A34A', 'sort_order' => 170, 'is_active' => true]
        );

        $job = JobTicket::factory()->create([
            'current_stage_id' => $stageInstall->id,
            'assigned_to' => $callerStaff->id,
            'installation_assigned_type' => 'staff',
            'installation_staff_ids' => [$callerStaff->id],
        ]);

        $response = $this->actingAs($callerStaff)->post(route('jobs.record-installation-call', $job->id), [
            'scheduled_date' => '2026-11-05',
            'call_date' => '2026-10-20',
            'call_time' => '10:30',
            'client_confirmed' => 'confirmed',
            'client_notes' => 'Client confirmed morning install at 10 AM, side entrance gate code 4821.',
            'installation_team_id' => $installTeam->id,
        ]);

        $response->assertRedirect();
        $fresh = $job->fresh();
        $this->assertEquals('2026-11-05', $fresh->installation_scheduled_date->format('Y-m-d'));
        $this->assertEquals($callerStaff->id, $fresh->installation_called_by);
        $this->assertEquals('confirmed', $fresh->installation_client_confirmed);
        $this->assertEquals('pending', $fresh->installation_team_status);
        $this->assertEquals($installTeam->id, $fresh->installation_team_id);
    }

    public function test_installation_crew_can_approve_or_ask_to_reschedule(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'is_active' => true]);
        $crewMember = User::factory()->create(['role' => 'staff', 'is_active' => true]);

        $installTeam = Team::create([
            'name' => 'Installation Team',
            'type' => 'task_specific',
            'specialty' => 'Site Installation & Rigging',
            'is_active' => true,
        ]);
        $installTeam->members()->sync([$crewMember->id]);

        $job = JobTicket::factory()->create([
            'installation_team_id' => $installTeam->id,
            'installation_scheduled_date' => '2026-11-10',
            'installation_team_status' => 'pending',
        ]);

        // 1. Crew requests reschedule because busy
        $rescheduleResponse = $this->actingAs($crewMember)->post(route('jobs.respond-installation-schedule', $job->id), [
            'decision' => 'reschedule_requested',
            'reason' => 'All technicians are scheduled on an all-day exterior pylon sign. Please set for 2026-11-12.',
        ]);
        $rescheduleResponse->assertRedirect();
        $fresh = $job->fresh();
        $this->assertEquals('reschedule_requested', $fresh->installation_team_status);
        $this->assertStringContainsString('exterior pylon sign', $fresh->installation_reschedule_reason);

        // 2. Later crew member approves revised schedule
        $approveResponse = $this->actingAs($crewMember)->post(route('jobs.respond-installation-schedule', $job->id), [
            'decision' => 'approved',
        ]);
        $approveResponse->assertRedirect();
        $fresh2 = $job->fresh();
        $this->assertEquals('approved', $fresh2->installation_team_status);
        $this->assertEquals($crewMember->id, $fresh2->installation_approved_by);
        $this->assertNotNull($fresh2->installation_approved_at);
    }
}
