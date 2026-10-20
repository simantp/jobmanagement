<?php

namespace Tests\Feature;

use App\Models\AppNotification;
use App\Models\JobTicket;
use App\Models\Team;
use App\Models\User;
use App\Models\WorkflowStage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InstallationAssignmentTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected User $staffA;

    protected User $staffB;

    protected Team $installTeam;

    protected WorkflowStage $stageInstall;

    protected WorkflowStage $stageCompleted;

    protected WorkflowStage $stageProduction;

    protected JobTicket $job;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::factory()->create([
            'role' => 'admin',
            'is_active' => true,
        ]);

        $this->staffA = User::factory()->create([
            'name' => 'Installer Alice',
            'role' => 'staff',
            'is_active' => true,
        ]);

        $this->staffB = User::factory()->create([
            'name' => 'Installer Bob',
            'role' => 'staff',
            'is_active' => true,
        ]);

        $this->installTeam = Team::create([
            'name' => 'Installation Rig Crew',
            'color' => '#16A34A',
            'leader_id' => $this->staffA->id,
            'is_active' => true,
        ]);
        $this->installTeam->members()->sync([$this->staffA->id, $this->staffB->id]);

        $this->stageProduction = WorkflowStage::firstOrCreate(
            ['slug' => 'job-in-production'],
            ['name' => 'Job in Production', 'color' => '#16A34A', 'sort_order' => 110, 'is_active' => true]
        );

        $this->stageInstall = WorkflowStage::firstOrCreate(
            ['slug' => 'ready-to-install-call-client-and-set-date'],
            ['name' => 'Ready to Install / Call Client and Set Date', 'color' => '#16A34A', 'sort_order' => 170, 'is_active' => true]
        );

        $this->stageCompleted = WorkflowStage::firstOrCreate(
            ['slug' => 'job-completed'],
            ['name' => 'Job Completed', 'color' => '#059669', 'sort_order' => 180, 'is_active' => true]
        );

        $this->job = JobTicket::factory()->create([
            'client_name' => 'Pinnacle Store',
            'client_email' => 'client@pinnacle.com',
            'status' => 'in_progress',
            'current_stage_id' => $this->stageProduction->id,
            'created_by' => $this->admin->id,
        ]);
    }

    public function test_job_in_production_stage_has_green_color_theme(): void
    {
        $this->assertSame('#16A34A', $this->stageProduction->color);
    }

    public function test_transitioning_to_job_completed_stage_syncs_job_status_to_completed(): void
    {
        $this->actingAs($this->admin);

        $response = $this->patch(route('jobs.update-stage', $this->job->id), [
            'stage_id' => $this->stageCompleted->id,
            'confirmed' => true,
            'confirmed_by_name' => $this->admin->name,
            'notes' => 'Job successfully finalized and handed over.',
        ]);

        $response->assertRedirect();
        $this->job->refresh();

        $this->assertSame($this->stageCompleted->id, $this->job->current_stage_id);
        $this->assertSame('completed', $this->job->status);
    }

    public function test_assigning_installation_task_to_single_staff_during_stage_transition(): void
    {
        $this->actingAs($this->admin);

        $response = $this->patch(route('jobs.update-stage', $this->job->id), [
            'stage_id' => $this->stageInstall->id,
            'confirmed' => true,
            'confirmed_by_name' => $this->admin->name,
            'installation_assigned_type' => 'staff',
            'installation_staff_id' => $this->staffA->id,
            'installation_instructions' => 'Bring cherry picker and safety harness.',
            'installation_scheduled_date' => '2026-10-25',
        ]);

        $response->assertRedirect();
        $this->job->refresh();

        $this->assertSame($this->stageInstall->id, $this->job->current_stage_id);
        $this->assertSame('staff', $this->job->installation_assigned_type);
        $this->assertSame([$this->staffA->id], $this->job->installation_staff_ids);
        $this->assertSame($this->staffA->id, $this->job->assigned_to);
        $this->assertSame($this->staffA->id, $this->job->installation_claimed_by);
        $this->assertSame('2026-10-25', $this->job->installation_scheduled_date->format('Y-m-d'));
        $this->assertStringContainsString('Bring cherry picker', (string) $this->job->installation_instructions);

        $notification = AppNotification::where('user_id', $this->staffA->id)
            ->where('type', 'installation_assigned')
            ->first();

        $this->assertNotNull($notification);
        $this->assertStringContainsString($this->job->job_number, $notification->title);
    }

    public function test_group_pool_installation_can_be_claimed_by_eligible_staff_atomically(): void
    {
        $this->actingAs($this->admin);

        // Assign to a group pool of Alice and Bob
        $this->post(route('jobs.assign-installation', $this->job->id), [
            'assignment_type' => 'group',
            'installation_staff_ids' => [$this->staffA->id, $this->staffB->id],
            'instructions' => 'Site contact code is #4432.',
            'scheduled_date' => '2026-10-28',
        ]);

        $this->job->refresh();
        $this->assertSame('group', $this->job->installation_assigned_type);
        $this->assertNull($this->job->installation_claimed_by);

        // Bob claims the installation task
        $this->actingAs($this->staffB);
        $claimResponse = $this->post(route('jobs.claim-installation', $this->job->id));
        $claimResponse->assertRedirect();
        $claimResponse->assertSessionHas('success');

        $this->job->refresh();
        $this->assertSame($this->staffB->id, $this->job->installation_claimed_by);
        $this->assertSame($this->staffB->id, $this->job->assigned_to);
        $this->assertNotNull($this->job->installation_claimed_at);

        // Alice attempts to claim now, should fail gracefully
        $this->actingAs($this->staffA);
        $secondClaim = $this->post(route('jobs.claim-installation', $this->job->id));
        $secondClaim->assertRedirect();
        $secondClaim->assertSessionHas('error');
    }

    public function test_admin_can_reassign_installation_task(): void
    {
        $this->actingAs($this->admin);

        // Initially assigned to Alice
        $this->job->update([
            'installation_assigned_type' => 'staff',
            'installation_staff_ids' => [$this->staffA->id],
            'installation_claimed_by' => $this->staffA->id,
            'assigned_to' => $this->staffA->id,
            'installation_team_status' => 'approved',
        ]);

        // Admin reassigns to Bob
        $response = $this->post(route('jobs.assign-installation', $this->job->id), [
            'assignment_type' => 'staff',
            'staff_id' => $this->staffB->id,
            'instructions' => 'Reassigned to Bob due to schedule conflict.',
            'scheduled_date' => '2026-10-30',
        ]);

        $response->assertRedirect();
        $this->job->refresh();
        $this->assertSame('staff', $this->job->installation_assigned_type);
        $this->assertSame($this->staffB->id, $this->job->installation_claimed_by);
        $this->assertSame($this->staffB->id, $this->job->assigned_to);
        $this->assertSame('pending', $this->job->installation_team_status);
        $this->assertStringContainsString('Reassigned to Bob', (string) $this->job->installation_instructions);

        // Admin reassigns to Team
        $teamResponse = $this->post(route('jobs.assign-installation', $this->job->id), [
            'assignment_type' => 'team',
            'team_id' => $this->installTeam->id,
            'instructions' => 'Assigned to installation crew.',
            'scheduled_date' => '2026-11-01',
        ]);

        $teamResponse->assertRedirect();
        $this->job->refresh();
        $this->assertSame('team', $this->job->installation_assigned_type);
        $this->assertSame($this->installTeam->id, $this->job->installation_team_id);
        $this->assertNull($this->job->installation_claimed_by);
    }
}
