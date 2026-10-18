<?php

namespace Tests\Feature;

use App\Models\JobTicket;
use App\Models\Team;
use App\Models\User;
use App\Models\WorkflowStage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DesignAssignmentTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected User $designerA;

    protected User $designerB;

    protected User $otherStaff;

    protected Team $designTeam;

    protected WorkflowStage $designStage;

    protected JobTicket $job;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::factory()->create([
            'role' => 'admin',
            'is_active' => true,
        ]);

        $this->designerA = User::factory()->create([
            'name' => 'Designer Alice',
            'role' => 'staff',
            'is_active' => true,
        ]);

        $this->designerB = User::factory()->create([
            'name' => 'Designer Bob',
            'role' => 'staff',
            'is_active' => true,
        ]);

        $this->otherStaff = User::factory()->create([
            'name' => 'Other Staff',
            'role' => 'staff',
            'is_active' => true,
        ]);

        $this->designTeam = Team::create([
            'name' => 'Creative Graphics Team',
            'type' => 'task_specific',
            'leader_id' => $this->designerA->id,
            'is_active' => true,
        ]);
        $this->designTeam->members()->attach([$this->designerA->id, $this->designerB->id]);

        $this->designStage = WorkflowStage::firstOrCreate(
            ['slug' => 'in-design-desk'],
            [
                'name' => 'In Design Desk',
                'color' => '#8B5CF6',
                'sort_order' => 60,
                'is_active' => true,
            ]
        );

        $this->job = JobTicket::create([
            'title' => 'Custom 3D Acrylic Lettering',
            'service_type' => 'Acrylic Signage',
            'description' => 'Fabricate extruded illuminated sign',
            'client_name' => 'Design Studio Co',
            'client_email' => 'client@designstudio.test',
            'status' => 'in_progress',
            'created_by' => $this->admin->id,
            'job_number' => 'JOB-09991',
        ]);
    }

    public function test_can_assign_single_staff_during_in_design_desk_stage_change(): void
    {
        $response = $this->actingAs($this->admin)->patch(route('jobs.update-stage', $this->job), [
            'stage_id' => $this->designStage->id,
            'confirmed' => true,
            'confirmed_by_name' => $this->admin->name,
            'design_assigned_type' => 'staff',
            'design_staff_id' => $this->designerA->id,
            'design_instructions' => 'Please create 3 vector mockups with gold trim.',
        ]);

        $response->assertRedirect();
        $this->job->refresh();

        $this->assertEquals('staff', $this->job->design_assigned_type);
        $this->assertEquals($this->designerA->id, $this->job->design_claimed_by);
        $this->assertNotNull($this->job->design_claimed_at);
        $this->assertEquals('Please create 3 vector mockups with gold trim.', $this->job->design_instructions);
        $this->assertEquals($this->designerA->id, $this->job->designClaimedByUser->id);

        // Designer received notification
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $this->designerA->id,
            'type' => 'design_assigned',
        ]);
    }

    public function test_can_assign_group_of_designers_and_notify_members(): void
    {
        $response = $this->actingAs($this->admin)->patch(route('jobs.update-stage', $this->job), [
            'stage_id' => $this->designStage->id,
            'confirmed' => true,
            'confirmed_by_name' => $this->admin->name,
            'design_assigned_type' => 'group',
            'design_staff_ids' => [$this->designerA->id, $this->designerB->id],
            'design_instructions' => 'Group pool: first available designer claim this task.',
        ]);

        $response->assertRedirect();
        $this->job->refresh();

        $this->assertEquals('group', $this->job->design_assigned_type);
        $this->assertNull($this->job->design_claimed_by);
        $this->assertNull($this->job->design_claimed_at);
        $this->assertEquals([$this->designerA->id, $this->designerB->id], $this->job->design_staff_ids);

        // Both designers received pool notifications
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $this->designerA->id,
            'type' => 'design_assigned',
        ]);
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $this->designerB->id,
            'type' => 'design_assigned',
        ]);
        // Unselected staff did not
        $this->assertDatabaseMissing('app_notifications', [
            'user_id' => $this->otherStaff->id,
            'type' => 'design_assigned',
        ]);
    }

    public function test_staff_dashboard_shows_claimable_design_task(): void
    {
        $this->job->update([
            'current_stage_id' => $this->designStage->id,
            'design_assigned_type' => 'group',
            'design_staff_ids' => [$this->designerA->id, $this->designerB->id],
            'design_assigned_at' => now(),
            'design_assigned_by' => $this->admin->id,
        ]);

        // Designer A dashboard shows the claimable job
        $response = $this->actingAs($this->designerA)->get(route('dashboard'));
        $response->assertOk();
        $response->assertInertia(fn ($page) => $page
            ->component('Dashboard/StaffDashboard')
            ->where('stats.claimable_design', 1)
            ->has('claimableDesignJobs', 1)
        );

        // Other unassigned staff dashboard has 0 claimable jobs
        $responseOther = $this->actingAs($this->otherStaff)->get(route('dashboard'));
        $responseOther->assertOk();
        $responseOther->assertInertia(fn ($page) => $page
            ->component('Dashboard/StaffDashboard')
            ->where('stats.claimable_design', 0)
            ->has('claimableDesignJobs', 0)
        );
    }

    public function test_first_designer_claims_task_and_second_is_blocked_atomically(): void
    {
        $this->job->update([
            'current_stage_id' => $this->designStage->id,
            'design_assigned_type' => 'group',
            'design_staff_ids' => [$this->designerA->id, $this->designerB->id],
            'design_assigned_at' => now(),
            'design_assigned_by' => $this->admin->id,
        ]);

        // Designer A claims
        $claimResponseA = $this->actingAs($this->designerA)->post(route('jobs.claim-design', $this->job));
        $claimResponseA->assertRedirect();
        $claimResponseA->assertSessionHas('success');

        $this->job->refresh();
        $this->assertEquals($this->designerA->id, $this->job->design_claimed_by);
        $this->assertNotNull($this->job->design_claimed_at);

        // Designer B attempts to claim the same job - must be blocked with error and claimer's name
        $claimResponseB = $this->actingAs($this->designerB)->post(route('jobs.claim-design', $this->job));
        $claimResponseB->assertRedirect();
        $claimResponseB->assertSessionHas('error');
        $this->assertStringContainsString('Designer Alice', session('error'));

        // Admin received claim notification
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $this->admin->id,
            'type' => 'design_claimed',
        ]);
    }

    public function test_unauthorized_user_cannot_claim_design_task(): void
    {
        $this->job->update([
            'current_stage_id' => $this->designStage->id,
            'design_assigned_type' => 'group',
            'design_staff_ids' => [$this->designerA->id, $this->designerB->id],
            'design_assigned_at' => now(),
            'design_assigned_by' => $this->admin->id,
        ]);

        $response = $this->actingAs($this->otherStaff)->post(route('jobs.claim-design', $this->job));
        $response->assertRedirect();
        $response->assertSessionHas('error', 'You are not assigned or authorized to claim this design task.');

        $this->job->refresh();
        $this->assertNull($this->job->design_claimed_by);
    }
}
