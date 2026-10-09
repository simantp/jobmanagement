<?php

namespace Tests\Feature;

use App\Models\JobTicket;
use App\Models\User;
use App\Models\WorkflowStage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StageHistoryTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected User $staff;

    protected WorkflowStage $stage1;

    protected WorkflowStage $stage2;

    protected WorkflowStage $stage3;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::factory()->create([
            'role' => 'admin',
            'is_active' => true,
        ]);

        $this->staff = User::factory()->create([
            'role' => 'staff',
            'is_active' => true,
        ]);

        $this->stage1 = WorkflowStage::firstOrCreate(
            ['slug' => 'lead-captured'],
            ['name' => 'Lead Captured', 'color' => '#3B82F6', 'sort_order' => 10, 'is_active' => true, 'is_default' => true]
        );

        $this->stage2 = WorkflowStage::firstOrCreate(
            ['slug' => 'measurement-required'],
            ['name' => 'Measurement Required', 'color' => '#F59E0B', 'sort_order' => 20, 'is_active' => true]
        );

        $this->stage3 = WorkflowStage::firstOrCreate(
            ['slug' => 'in-production'],
            ['name' => 'In Production', 'color' => '#10B981', 'sort_order' => 30, 'is_active' => true]
        );
    }

    public function test_initial_stage_history_is_created_when_job_ticket_is_created(): void
    {
        $job = JobTicket::create([
            'title' => 'Initial History Test Job',
            'client_name' => 'Sydney Co',
            'priority' => 'medium',
            'status' => 'pending',
            'current_stage_id' => $this->stage1->id,
            'created_by' => $this->admin->id,
            'estimated_hours' => 5,
        ]);

        $this->assertDatabaseHas('job_stage_histories', [
            'job_ticket_id' => $job->id,
            'workflow_stage_id' => $this->stage1->id,
            'stage_name' => $this->stage1->name,
            'exited_at' => null,
        ]);

        $this->assertCount(1, $job->stageHistories);
        $this->assertTrue($job->stageHistories->first()->is_active);
    }

    public function test_transition_to_stage_closes_previous_history_and_computes_duration(): void
    {
        $twoHoursAgo = now()->subHours(2);

        $job = JobTicket::create([
            'title' => 'Transition Test Job',
            'client_name' => 'Bondi Cafe',
            'priority' => 'high',
            'status' => 'pending',
            'current_stage_id' => $this->stage1->id,
            'created_by' => $this->admin->id,
            'estimated_hours' => 3,
        ]);

        // Artificially simulate entering 2 hours ago
        $firstHistory = $job->stageHistories()->first();
        $firstHistory->update(['entered_at' => $twoHoursAgo]);

        // Transition to stage 2
        $job->transitionToStage($this->stage2, $this->admin->id, 'Advancing to site measurements');

        $job->refresh();

        $this->assertEquals($this->stage2->id, $job->current_stage_id);
        $this->assertCount(2, $job->stageHistories);

        $closedHistory = $job->stageHistories()->where('workflow_stage_id', $this->stage1->id)->first();
        $this->assertNotNull($closedHistory->exited_at);
        $this->assertGreaterThanOrEqual(7190, $closedHistory->duration_seconds);
        $this->assertEquals(2.0, round($closedHistory->duration_hours, 1));

        $activeHistory = $job->stageHistories()->where('workflow_stage_id', $this->stage2->id)->first();
        $this->assertNull($activeHistory->exited_at);
        $this->assertEquals('Advancing to site measurements', $activeHistory->notes);
        $this->assertTrue($activeHistory->is_active);
    }

    public function test_update_stage_endpoint_records_stage_history(): void
    {
        $job = JobTicket::create([
            'title' => 'Endpoint Stage Transition Job',
            'client_name' => 'Parramatta Hub',
            'priority' => 'urgent',
            'status' => 'in_progress',
            'current_stage_id' => $this->stage1->id,
            'created_by' => $this->admin->id,
            'estimated_hours' => 10,
        ]);

        $response = $this->actingAs($this->admin)->patch(route('jobs.update-stage', $job), [
            'stage_id' => $this->stage2->id,
            'confirmed' => '1',
            'confirmed_by_name' => $this->admin->name,
            'notes' => 'Field survey scheduled for tomorrow morning.',
        ]);

        $response->assertRedirect();
        $job->refresh();

        $this->assertEquals($this->stage2->id, $job->current_stage_id);
        $this->assertDatabaseHas('job_stage_histories', [
            'job_ticket_id' => $job->id,
            'workflow_stage_id' => $this->stage2->id,
            'user_id' => $this->admin->id,
            'notes' => 'Field survey scheduled for tomorrow morning.',
        ]);
    }

    public function test_job_show_page_eager_loads_stage_histories(): void
    {
        $job = JobTicket::create([
            'title' => 'Eager Load Job Test',
            'client_name' => 'Surry Hills Design',
            'priority' => 'medium',
            'status' => 'pending',
            'current_stage_id' => $this->stage1->id,
            'created_by' => $this->admin->id,
            'estimated_hours' => 4,
        ]);

        $response = $this->actingAs($this->admin)->get(route('jobs.show', $job));

        $response->assertOk();
        $response->assertInertia(function ($page) use ($job) {
            $page->component('Jobs/Show')
                ->has('job.stage_histories')
                ->where('job.id', $job->id);
        });
    }
}
