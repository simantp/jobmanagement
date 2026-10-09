<?php

namespace Tests\Feature;

use App\Models\JobMeasurementLog;
use App\Models\JobNote;
use App\Models\JobTicket;
use App\Models\User;
use App\Models\WorkflowStage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MeasurementLogTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected User $staff;

    protected JobTicket $job;

    protected WorkflowStage $stageRequired;

    protected WorkflowStage $stageCompleted;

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

        $this->stageRequired = WorkflowStage::firstOrCreate(
            ['slug' => 'measurement-required'],
            ['name' => 'Measurement Required', 'color' => '#F59E0B', 'sort_order' => 20, 'is_active' => true]
        );

        $this->stageCompleted = WorkflowStage::firstOrCreate(
            ['slug' => 'measurement-completed'],
            ['name' => 'Measurement Completed', 'color' => '#10B981', 'sort_order' => 30, 'is_active' => true]
        );

        $this->job = JobTicket::create([
            'title' => 'Fascia Signage Survey & Fabrication',
            'client_name' => 'Apex Retailers',
            'client_email' => 'contact@apexretailers.com.au',
            'client_phone' => '0498765432',
            'location' => '250 Pitt St, Sydney',
            'priority' => 'high',
            'status' => 'pending',
            'current_stage_id' => $this->stageRequired->id,
            'assigned_to' => $this->staff->id,
            'actual_hours' => 1.5,
            'created_by' => $this->admin->id,
        ]);
    }

    public function test_changing_stage_from_measurement_required_to_completed_with_hours_creates_log(): void
    {
        $response = $this->actingAs($this->admin)->patch(route('jobs.update-stage', $this->job), [
            'stage_id' => $this->stageCompleted->id,
            'confirmed' => true,
            'confirmed_by_name' => $this->admin->name,
            'measurement_hours' => 2.5,
            'measurement_staff_id' => $this->staff->id,
            'measurement_date' => now()->toDateString(),
            'measurement_notes' => 'Measured front facade: 4500mm x 1200mm. Power connection on north side.',
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        // Verify database record in job_measurement_logs
        $this->assertDatabaseHas('job_measurement_logs', [
            'job_ticket_id' => $this->job->id,
            'user_id' => $this->admin->id,
            'staff_id' => $this->staff->id,
            'hours_spent' => 2.5,
            'notes' => 'Measured front facade: 4500mm x 1200mm. Power connection on north side.',
            'stage_from_id' => $this->stageRequired->id,
            'stage_to_id' => $this->stageCompleted->id,
        ]);

        $log = JobMeasurementLog::first();
        $this->assertNotNull($log);
        $this->assertEquals(2.5, (float) $log->hours_spent);
        $this->assertEquals(now()->toDateString(), $log->measurement_date->toDateString());

        // Verify actual_hours incremented: initial 1.5 + 2.5 = 4.0
        $this->job->refresh();
        $this->assertEquals(4.0, (float) $this->job->actual_hours);
        $this->assertEquals($this->stageCompleted->id, $this->job->current_stage_id);

        // Verify dedicated time_log created in job_notes
        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $this->job->id,
            'user_id' => $this->admin->id,
            'type' => 'time_log',
        ]);

        // Verify status_change note content mentions field measurement
        $statusNote = JobNote::where('job_ticket_id', $this->job->id)
            ->where('type', 'status_change')
            ->first();

        $this->assertNotNull($statusNote);
        $this->assertStringContainsString('2.5 hrs on site by '.$this->staff->name, $statusNote->content);
    }

    public function test_staff_can_log_measurement_time_when_completing_measurement(): void
    {
        $response = $this->actingAs($this->staff)->patch(route('jobs.update-stage', $this->job), [
            'stage_id' => $this->stageCompleted->id,
            'confirmed' => true,
            'confirmed_by_name' => $this->staff->name,
            'measurement_hours' => 1.75,
            'measurement_staff_id' => $this->staff->id,
            'measurement_date' => now()->subDay()->toDateString(),
            'measurement_notes' => 'Site survey complete.',
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        $this->assertDatabaseHas('job_measurement_logs', [
            'job_ticket_id' => $this->job->id,
            'user_id' => $this->staff->id,
            'staff_id' => $this->staff->id,
            'hours_spent' => 1.75,
        ]);

        $this->job->refresh();
        $this->assertEquals(3.25, (float) $this->job->actual_hours);
    }

    public function test_job_show_page_loads_measurement_logs_relationship(): void
    {
        JobMeasurementLog::create([
            'job_ticket_id' => $this->job->id,
            'user_id' => $this->admin->id,
            'staff_id' => $this->staff->id,
            'hours_spent' => 3.0,
            'measurement_date' => now()->toDateString(),
            'notes' => 'Historical site measurement',
            'stage_from_id' => $this->stageRequired->id,
            'stage_to_id' => $this->stageCompleted->id,
        ]);

        $response = $this->actingAs($this->admin)->get(route('jobs.show', $this->job));

        $response->assertOk();
        $response->assertInertia(fn ($page) => $page->component('Jobs/Show')
            ->has('job.measurement_logs', 1)
            ->where('job.measurement_logs.0.hours_spent', '3.00')
            ->where('job.measurement_logs.0.notes', 'Historical site measurement')
        );
    }

    public function test_validation_rejects_negative_measurement_hours(): void
    {
        $response = $this->actingAs($this->admin)->patch(route('jobs.update-stage', $this->job), [
            'stage_id' => $this->stageCompleted->id,
            'confirmed' => true,
            'confirmed_by_name' => $this->admin->name,
            'measurement_hours' => -2.5,
        ]);

        $response->assertSessionHasErrors(['measurement_hours']);
        $this->assertDatabaseCount('job_measurement_logs', 0);
    }
}
