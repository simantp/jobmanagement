<?php

namespace Tests\Feature;

use App\Models\JobTicket;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TeamManagementTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $staff1;

    private User $staff2;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::factory()->create([
            'role' => 'admin',
            'is_active' => true,
        ]);

        $this->staff1 = User::factory()->create([
            'role' => 'staff',
            'is_active' => true,
            'department' => 'Rigging & Signage',
        ]);

        $this->staff2 = User::factory()->create([
            'role' => 'staff',
            'is_active' => true,
            'department' => 'Vinyl Wrapping',
        ]);
    }

    public function test_admin_can_view_teams_index_page(): void
    {
        Team::factory()->create([
            'name' => 'Installation Alpha',
            'type' => Team::TYPE_TASK_SPECIFIC,
            'specialty' => 'Site Installation & Rigging',
            'leader_id' => $this->staff1->id,
        ]);

        $response = $this->actingAs($this->admin)->get(route('teams.index'));

        $response->assertOk();
        $response->assertInertia(fn ($page) => $page
            ->component('Teams/Index')
            ->has('teams.data', 1)
            ->where('teams.data.0.name', 'Installation Alpha')
        );
    }

    public function test_staff_cannot_access_teams_management_index(): void
    {
        $response = $this->actingAs($this->staff1)->get(route('teams.index'));

        $response->assertForbidden();
    }

    public function test_admin_can_create_task_specific_team(): void
    {
        $response = $this->actingAs($this->admin)->post(route('teams.store'), [
            'name' => 'Vinyl Squad Bravo',
            'type' => Team::TYPE_TASK_SPECIFIC,
            'specialty' => 'Vehicle & Fleet Vinyl Wrapping',
            'description' => 'Dedicated crew for vehicle and fleet wrapping.',
            'leader_id' => $this->staff2->id,
            'color' => '#16A34A',
            'member_ids' => [$this->staff1->id, $this->staff2->id],
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        $this->assertDatabaseHas('teams', [
            'name' => 'Vinyl Squad Bravo',
            'type' => Team::TYPE_TASK_SPECIFIC,
            'specialty' => 'Vehicle & Fleet Vinyl Wrapping',
            'leader_id' => $this->staff2->id,
            'color' => '#16A34A',
        ]);

        $team = Team::where('name', 'Vinyl Squad Bravo')->first();
        $this->assertNotNull($team);
        $this->assertCount(2, $team->members);
    }

    public function test_admin_can_create_job_specific_team_and_link_to_work_order(): void
    {
        $job = JobTicket::factory()->create([
            'status' => 'in_progress',
        ]);

        $response = $this->actingAs($this->admin)->post(route('teams.store'), [
            'name' => "Squad for {$job->job_number}",
            'type' => Team::TYPE_JOB_SPECIFIC,
            'specialty' => 'Site Installation & Rigging',
            'leader_id' => $this->staff1->id,
            'job_ticket_id' => $job->id,
            'member_ids' => [$this->staff1->id],
        ]);

        $response->assertRedirect();

        $this->assertDatabaseHas('teams', [
            'name' => "Squad for {$job->job_number}",
            'type' => Team::TYPE_JOB_SPECIFIC,
            'job_ticket_id' => $job->id,
        ]);

        // Job should also have team_id assigned automatically
        $job->refresh();
        $team = Team::where('name', "Squad for {$job->job_number}")->first();
        $this->assertEquals($team->id, $job->team_id);
    }

    public function test_admin_can_view_team_detail_page(): void
    {
        $team = Team::factory()->create([
            'name' => 'CNC Routing Crew',
            'type' => Team::TYPE_TASK_SPECIFIC,
            'leader_id' => $this->staff1->id,
        ]);
        $team->members()->sync([$this->staff1->id, $this->staff2->id]);

        $job = JobTicket::factory()->create([
            'team_id' => $team->id,
        ]);

        $response = $this->actingAs($this->admin)->get(route('teams.show', $team->id));

        $response->assertOk();
        $response->assertInertia(fn ($page) => $page
            ->component('Teams/Show')
            ->where('team.name', 'CNC Routing Crew')
            ->has('assignedJobs', 1)
        );
    }

    public function test_admin_can_update_team(): void
    {
        $team = Team::factory()->create([
            'name' => 'Old Crew Name',
            'type' => Team::TYPE_TASK_SPECIFIC,
            'leader_id' => $this->staff1->id,
        ]);

        $response = $this->actingAs($this->admin)->patch(route('teams.update', $team->id), [
            'name' => 'Updated Crew Name',
            'type' => Team::TYPE_TASK_SPECIFIC,
            'specialty' => 'Large Format UV Printing',
            'leader_id' => $this->staff2->id,
            'color' => '#0284C7',
            'member_ids' => [$this->staff2->id],
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('teams', [
            'id' => $team->id,
            'name' => 'Updated Crew Name',
            'specialty' => 'Large Format UV Printing',
            'leader_id' => $this->staff2->id,
            'color' => '#0284C7',
        ]);
    }

    public function test_admin_can_safely_archive_and_restore_team(): void
    {
        $team = Team::factory()->create([
            'name' => 'Archivable Team',
        ]);

        // Soft delete / Archive
        $response = $this->actingAs($this->admin)->delete(route('teams.destroy', $team->id));
        $response->assertRedirect(route('teams.index'));

        $this->assertSoftDeleted('teams', ['id' => $team->id]);

        // Restore / Unarchive
        $restoreResponse = $this->actingAs($this->admin)->patch(route('teams.restore', $team->id));
        $restoreResponse->assertRedirect();

        $this->assertDatabaseHas('teams', [
            'id' => $team->id,
            'deleted_at' => null,
        ]);
    }

    public function test_admin_can_assign_and_remove_team_on_job_ticket(): void
    {
        $team = Team::factory()->create([
            'name' => 'Alpha Riggers',
        ]);
        $job = JobTicket::factory()->create();

        // Assign team
        $response = $this->actingAs($this->admin)->patch(route('jobs.assign-team', $job->id), [
            'team_id' => $team->id,
        ]);

        $response->assertRedirect();
        $job->refresh();
        $this->assertEquals($team->id, $job->team_id);

        // Remove team assignment
        $responseRemove = $this->actingAs($this->admin)->patch(route('jobs.assign-team', $job->id), [
            'team_id' => null,
        ]);

        $responseRemove->assertRedirect();
        $job->refresh();
        $this->assertNull($job->team_id);
    }
}
