<?php

namespace Tests\Feature;

use App\Mail\JobStageUpdatedMail;
use App\Models\JobNote;
use App\Models\JobTicket;
use App\Models\User;
use App\Models\WorkflowStage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class WorkflowStageTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_admin_can_view_workflow_stages_page(): void
    {
        $admin = User::where('role', 'admin')->first();

        $response = $this->actingAs($admin)->get(route('workflow-stages.index'));

        $response->assertStatus(200);
        $response->assertInertia(fn ($page) => $page
            ->component('Admin/Settings/Index')
            ->has('stages')
        );
    }

    public function test_admin_can_view_settings_page(): void
    {
        $admin = User::where('role', 'admin')->first();

        $response = $this->actingAs($admin)->get(route('settings.index'));

        $response->assertStatus(200);
        $response->assertInertia(fn ($page) => $page
            ->component('Admin/Settings/Index')
            ->has('stages')
        );
    }

    public function test_staff_cannot_access_workflow_stages_page(): void
    {
        $staff = User::where('role', 'staff')->first();

        $response = $this->actingAs($staff)->get(route('workflow-stages.index'));

        $response->assertStatus(403);
    }

    public function test_staff_cannot_access_settings_page(): void
    {
        $staff = User::where('role', 'staff')->first();

        $response = $this->actingAs($staff)->get(route('settings.index'));

        $response->assertStatus(403);
    }

    public function test_admin_can_create_new_workflow_stage(): void
    {
        $admin = User::where('role', 'admin')->first();

        $response = $this->actingAs($admin)->post(route('workflow-stages.store'), [
            'name' => 'Custom Client Approval',
            'color' => '#10B981',
            'description' => 'Waiting for special architect sign-off',
            'is_active' => true,
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('workflow_stages', [
            'name' => 'Custom Client Approval',
            'color' => '#10B981',
            'is_active' => true,
        ]);
    }

    public function test_admin_can_update_workflow_stage(): void
    {
        $admin = User::where('role', 'admin')->first();
        $stage = WorkflowStage::where('slug', 'in-design-desk')->first();

        $response = $this->actingAs($admin)->patch(route('workflow-stages.update', $stage->id), [
            'name' => 'Design Desk (In Progress)',
            'color' => '#6366F1',
            'description' => 'Graphic design underway',
            'is_active' => true,
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('workflow_stages', [
            'id' => $stage->id,
            'name' => 'Design Desk (In Progress)',
            'color' => '#6366F1',
        ]);
    }

    public function test_admin_can_reorder_workflow_stages(): void
    {
        $admin = User::where('role', 'admin')->first();
        $stages = WorkflowStage::orderBy('sort_order')->take(3)->get();
        $reversedIds = $stages->pluck('id')->reverse()->values()->all();

        $response = $this->actingAs($admin)->patch(route('workflow-stages.reorder'), [
            'stage_ids' => $reversedIds,
        ]);

        $response->assertRedirect();

        $firstStage = WorkflowStage::find($reversedIds[0]);
        $secondStage = WorkflowStage::find($reversedIds[1]);

        $this->assertTrue($firstStage->sort_order < $secondStage->sort_order);
    }

    public function test_admin_cannot_delete_default_initial_stage(): void
    {
        $admin = User::where('role', 'admin')->first();
        $defaultStage = WorkflowStage::where('is_default', true)->first();

        $response = $this->actingAs($admin)->delete(route('workflow-stages.destroy', $defaultStage->id));

        $response->assertRedirect();
        $response->assertSessionHas('error');
        $this->assertDatabaseHas('workflow_stages', ['id' => $defaultStage->id]);
    }

    public function test_admin_cannot_delete_stage_with_active_jobs(): void
    {
        $admin = User::where('role', 'admin')->first();
        $stage = WorkflowStage::where('slug', 'in-design-desk')->first();

        JobTicket::factory()->create([
            'current_stage_id' => $stage->id,
        ]);

        $response = $this->actingAs($admin)->delete(route('workflow-stages.destroy', $stage->id));

        $response->assertRedirect();
        $response->assertSessionHas('error');
        $this->assertDatabaseHas('workflow_stages', ['id' => $stage->id]);
    }

    public function test_admin_can_delete_unused_stage(): void
    {
        $admin = User::where('role', 'admin')->first();
        $unusedStage = WorkflowStage::create([
            'name' => 'Temporary Review',
            'slug' => 'temporary-review',
            'color' => '#64748B',
            'sort_order' => 999,
            'is_active' => true,
            'is_default' => false,
        ]);

        $response = $this->actingAs($admin)->delete(route('workflow-stages.destroy', $unusedStage->id));

        $response->assertRedirect();
        $this->assertDatabaseMissing('workflow_stages', ['id' => $unusedStage->id]);
    }

    public function test_user_cannot_update_workflow_stage_without_confirmation_tick(): void
    {
        $user = User::where('role', 'staff')->first();
        $job = JobTicket::factory()->create();
        $targetStage = WorkflowStage::where('slug', 'job-in-production')->first();

        $response = $this->actingAs($user)->patch(route('jobs.update-stage', $job->id), [
            'stage_id' => $targetStage->id,
            'notes' => 'Testing validation without tick.',
        ]);

        $response->assertSessionHasErrors(['confirmed', 'confirmed_by_name']);
    }

    public function test_user_can_flexibly_update_job_workflow_stage_with_authentication_tick(): void
    {
        $user = User::where('role', 'staff')->first();
        $job = JobTicket::factory()->create();

        $targetStage = WorkflowStage::where('slug', 'job-in-production')->first();

        $response = $this->actingAs($user)->patch(route('jobs.update-stage', $job->id), [
            'stage_id' => $targetStage->id,
            'notes' => 'Skipped design review, customer provided print-ready vector file.',
            'confirmed' => '1',
            'confirmed_by_name' => $user->name,
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('job_tickets', [
            'id' => $job->id,
            'current_stage_id' => $targetStage->id,
        ]);

        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $job->id,
            'type' => 'status_change',
        ]);

        $this->assertTrue(
            JobNote::where('job_ticket_id', $job->id)
                ->where('content', 'like', "%Authenticated & confirmed by {$user->name}%")
                ->exists()
        );
    }

    public function test_user_can_update_stage_and_send_notification_email_to_client_and_logs_sent_mail(): void
    {
        Mail::fake();

        $user = User::where('role', 'admin')->first();
        $job = JobTicket::factory()->create([
            'client_name' => 'Metro Retail',
            'client_email' => 'metro@client.com',
        ]);

        $targetStage = WorkflowStage::where('slug', 'quote-approved')->first()
            ?? WorkflowStage::create(['name' => 'Quote Approved', 'slug' => 'quote-approved', 'color' => '#10B981']);

        $response = $this->actingAs($user)->patch(route('jobs.update-stage', $job->id), [
            'stage_id' => $targetStage->id,
            'notes' => 'Client verified artwork and approved proceeding.',
            'confirmed' => '1',
            'confirmed_by_name' => $user->name,
            'send_email' => true,
            'recipient_email' => 'metro@client.com',
            'recipient_name' => 'Metro Retail',
            'email_subject' => 'Update on Job #'.$job->job_number.': Now at Quote Approved',
            'email_body' => 'Your job has moved to Quote Approved and entered production.',
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        // Email dispatched
        Mail::assertSent(JobStageUpdatedMail::class, function ($mail) {
            return $mail->hasTo('metro@client.com');
        });

        // Logged in job_stage_emails (sent mail)
        $this->assertDatabaseHas('job_stage_emails', [
            'job_ticket_id' => $job->id,
            'workflow_stage_id' => $targetStage->id,
            'recipient_email' => 'metro@client.com',
            'subject' => 'Update on Job #'.$job->job_number.': Now at Quote Approved',
            'status' => 'sent',
        ]);

        // Recorded in job_notes
        $this->assertTrue(
            JobNote::where('job_ticket_id', $job->id)
                ->where('content', 'like', '%Client notification email dispatched to metro@client.com%')
                ->exists()
        );
    }

    public function test_newly_created_job_defaults_to_initial_stage(): void
    {
        $defaultStage = WorkflowStage::where('is_default', true)->first();

        $job = JobTicket::factory()->create();

        $this->assertEquals($defaultStage->id, $job->current_stage_id);
    }
}
