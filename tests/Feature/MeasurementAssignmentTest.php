<?php

namespace Tests\Feature;

use App\Mail\JobStageUpdatedMail;
use App\Models\AppNotification;
use App\Models\JobAttachment;
use App\Models\JobNote;
use App\Models\JobTicket;
use App\Models\Team;
use App\Models\User;
use App\Models\WorkflowStage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class MeasurementAssignmentTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected User $staffA;

    protected User $staffB;

    protected User $staffC;

    protected Team $team;

    protected WorkflowStage $stageRequired;

    protected WorkflowStage $stageOnSite;

    protected WorkflowStage $stageCompleted;

    protected WorkflowStage $stageDraft;

    protected JobTicket $job;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::factory()->create([
            'role' => 'admin',
            'is_active' => true,
        ]);

        $this->staffA = User::factory()->create([
            'name' => 'Alice Staff',
            'role' => 'staff',
            'is_active' => true,
        ]);

        $this->staffB = User::factory()->create([
            'name' => 'Bob Staff',
            'role' => 'staff',
            'is_active' => true,
        ]);

        $this->staffC = User::factory()->create([
            'name' => 'Charlie Staff',
            'role' => 'staff',
            'is_active' => true,
        ]);

        $this->team = Team::create([
            'name' => 'Survey Crew Alpha',
            'color' => '#22396F',
            'leader_id' => $this->staffA->id,
            'is_active' => true,
        ]);
        $this->team->members()->sync([$this->staffA->id, $this->staffB->id]);

        $this->stageDraft = WorkflowStage::firstOrCreate(
            ['slug' => 'draft'],
            ['name' => 'Draft', 'color' => '#94A3B8', 'sort_order' => 10, 'is_active' => true]
        );

        $this->stageRequired = WorkflowStage::firstOrCreate(
            ['slug' => 'measurement-required'],
            ['name' => 'Measurement Required', 'color' => '#F59E0B', 'sort_order' => 20, 'is_active' => true]
        );

        $this->stageOnSite = WorkflowStage::firstOrCreate(
            ['slug' => 'on-site'],
            ['name' => 'On Site', 'color' => '#0284C7', 'sort_order' => 25, 'is_active' => true]
        );

        $this->stageCompleted = WorkflowStage::firstOrCreate(
            ['slug' => 'measurement-completed'],
            ['name' => 'Measurement Completed', 'color' => '#10B981', 'sort_order' => 30, 'is_active' => true]
        );

        $this->job = JobTicket::create([
            'title' => 'Flagship Storefront Facade Measurement',
            'client_name' => 'Apex Retailers',
            'client_email' => 'contact@apexretailers.com.au',
            'client_phone' => '0498765432',
            'location' => '250 Pitt St, Sydney',
            'priority' => 'high',
            'status' => 'pending',
            'current_stage_id' => $this->stageRequired->id,
            'created_by' => $this->admin->id,
        ]);
    }

    public function test_assign_measurement_task_to_individual_staff(): void
    {
        $response = $this->actingAs($this->admin)->post(route('jobs.assign-measurement', $this->job), [
            'measurement_assigned_type' => 'staff',
            'measurement_staff_ids' => [$this->staffA->id],
            'instructions' => 'Bring laser distance meter and ladder for exterior awning check.',
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        $this->job->refresh();

        $this->assertEquals('staff', $this->job->measurement_assigned_type);
        $this->assertEquals([$this->staffA->id], $this->job->measurement_staff_ids);
        $this->assertNull($this->job->measurement_team_id);
        $this->assertEquals($this->admin->id, $this->job->measurement_assigned_by);
        $this->assertNotNull($this->job->measurement_assigned_at);
        $this->assertStringContainsString('Bring laser distance meter', $this->job->measurement_instructions);

        // Verify assigned staff member notification received on portal
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $this->staffA->id,
            'type' => 'measurement_assigned',
            'job_ticket_id' => $this->job->id,
        ]);

        $notification = AppNotification::where('user_id', $this->staffA->id)->first();
        $this->assertStringContainsString('Measurement Task Assigned', $notification->title);
        $this->assertStringContainsString('Apex Retailers', $notification->message);
        $this->assertStringContainsString('Bring laser distance meter', $notification->message);

        // Verify job timeline note logged
        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $this->job->id,
            'type' => 'status_change',
        ]);
        $note = JobNote::where('job_ticket_id', $this->job->id)->first();
        $this->assertStringContainsString('Site measurement task assigned to Alice Staff', $note->content);
    }

    public function test_assign_measurement_task_to_group_of_staff(): void
    {
        $response = $this->actingAs($this->admin)->post(route('jobs.assign-measurement', $this->job), [
            'measurement_assigned_type' => 'group',
            'measurement_staff_ids' => [$this->staffA->id, $this->staffB->id, $this->staffC->id],
            'instructions' => 'Large site requiring multi-angle survey and height measurements.',
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        $this->job->refresh();

        $this->assertEquals('group', $this->job->measurement_assigned_type);
        $this->assertEquals([$this->staffA->id, $this->staffB->id, $this->staffC->id], $this->job->measurement_staff_ids);

        // Every member in the group must receive an in-app portal notification
        foreach ([$this->staffA, $this->staffB, $this->staffC] as $member) {
            $this->assertDatabaseHas('app_notifications', [
                'user_id' => $member->id,
                'type' => 'measurement_assigned',
                'job_ticket_id' => $this->job->id,
            ]);
        }
    }

    public function test_assign_measurement_task_to_team_crew(): void
    {
        $response = $this->actingAs($this->admin)->post(route('jobs.assign-measurement', $this->job), [
            'measurement_assigned_type' => 'team',
            'measurement_team_id' => $this->team->id,
            'instructions' => 'Team Alpha full exterior audit.',
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        $this->job->refresh();

        $this->assertEquals('team', $this->job->measurement_assigned_type);
        $this->assertEquals($this->team->id, $this->job->measurement_team_id);
        $this->assertEquals([$this->staffA->id, $this->staffB->id], $this->job->measurement_staff_ids);

        // Team members and team leader receive portal notification
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $this->staffA->id,
            'type' => 'measurement_assigned',
            'job_ticket_id' => $this->job->id,
        ]);
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $this->staffB->id,
            'type' => 'measurement_assigned',
            'job_ticket_id' => $this->job->id,
        ]);

        $notif = AppNotification::where('user_id', $this->staffB->id)->first();
        $this->assertStringContainsString('Survey Crew Alpha', $notif->message);
    }

    public function test_assign_measurement_task_via_stage_update_transition(): void
    {
        // Start job in Draft stage
        $this->job->update(['current_stage_id' => $this->stageDraft->id]);

        $response = $this->actingAs($this->admin)->patch(route('jobs.update-stage', $this->job), [
            'stage_id' => $this->stageRequired->id,
            'confirmed' => true,
            'confirmed_by_name' => $this->admin->name,
            'assign_measurement_task' => true,
            'measurement_assigned_type' => 'staff',
            'measurement_staff_ids' => [$this->staffB->id],
            'measurement_instructions' => 'Verify window dimensions before ordering acrylic sheets.',
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        $this->job->refresh();

        $this->assertEquals($this->stageRequired->id, $this->job->current_stage_id);
        $this->assertEquals('staff', $this->job->measurement_assigned_type);
        $this->assertEquals([$this->staffB->id], $this->job->measurement_staff_ids);
        $this->assertEquals('Verify window dimensions before ordering acrylic sheets.', $this->job->measurement_instructions);

        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $this->staffB->id,
            'type' => 'measurement_assigned',
            'job_ticket_id' => $this->job->id,
        ]);
    }

    public function test_unauthorized_user_cannot_assign_measurement_task(): void
    {
        $unauthorizedStaff = User::factory()->create([
            'role' => 'staff',
            'is_active' => true,
            'permissions' => [], // explicitly empty permissions array
        ]);

        $response = $this->actingAs($unauthorizedStaff)->post(route('jobs.assign-measurement', $this->job), [
            'measurement_assigned_type' => 'staff',
            'measurement_staff_ids' => [$this->staffA->id],
        ]);

        $response->assertForbidden();
    }

    public function test_complete_on_site_uploads_photos_logs_note_and_moves_to_measurement_completed(): void
    {
        Storage::fake('public');

        // Set job to On Site stage
        $this->job->update(['current_stage_id' => $this->stageOnSite->id]);

        $photo1 = UploadedFile::fake()->create('front_facade.jpg', 150, 'image/jpeg');
        $photo2 = UploadedFile::fake()->create('side_bracket.png', 120, 'image/png');

        $response = $this->actingAs($this->staffA)->post(route('jobs.complete-on-site', $this->job), [
            'note' => 'Front facade surveyed. Dimensions: 4200mm W x 1150mm H. Power supply verified on left corner.',
            'photos' => [$photo1, $photo2],
            'measurement_hours' => 1.5,
            'measurement_staff_id' => $this->staffA->id,
            'measurement_date' => now()->toDateString(),
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        $this->job->refresh();

        // 1. Verify job advanced to Measurement Completed
        $this->assertEquals($this->stageCompleted->id, $this->job->current_stage_id);

        // 2. Verify photos stored and JobAttachments created
        $this->assertDatabaseCount('job_attachments', 2);
        $this->assertDatabaseHas('job_attachments', [
            'job_ticket_id' => $this->job->id,
            'file_name' => 'front_facade.jpg',
            'user_id' => $this->staffA->id,
        ]);

        // 3. Verify JobNote created on timeline
        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $this->job->id,
            'user_id' => $this->staffA->id,
            'type' => 'status_change',
        ]);
        $note = JobNote::where('job_ticket_id', $this->job->id)->first();
        $this->assertStringContainsString('Completed on-site measurement', $note->content);
        $this->assertStringContainsString('Uploaded 2 on-site photo(s)', $note->content);
        $this->assertStringContainsString('Front facade surveyed', $note->content);

        // 4. Verify measurement log created and actual_hours incremented
        $this->assertDatabaseHas('job_measurement_logs', [
            'job_ticket_id' => $this->job->id,
            'user_id' => $this->staffA->id,
            'hours_spent' => 1.5,
            'stage_to_id' => $this->stageCompleted->id,
        ]);
        $this->assertEquals(1.5, (float) $this->job->actual_hours);

        // 5. Verify stage changed notification dispatched
        $this->assertDatabaseHas('app_notifications', [
            'type' => 'stage_changed',
            'job_ticket_id' => $this->job->id,
        ]);
    }

    public function test_complete_on_site_sends_client_email_and_logs_record(): void
    {
        Mail::fake();
        Storage::fake('public');

        $this->job->update(['current_stage_id' => $this->stageOnSite->id]);

        $photo = UploadedFile::fake()->create('survey_elevation.jpg', 150, 'image/jpeg');

        $response = $this->actingAs($this->staffA)->post(route('jobs.complete-on-site', $this->job), [
            'note' => 'Full dimensions and site access clearances confirmed.',
            'confirmed' => true,
            'confirmed_by_name' => $this->staffA->name,
            'photos' => [$photo],
            'measurement_hours' => 2.0,
            'send_email' => true,
            'recipient_email' => 'client@acme.com',
            'recipient_name' => 'Acme Corporation',
            'email_subject' => "Site Survey & Measurement Completed: Job #{$this->job->job_number} - HS Creations",
            'email_body' => 'Dear Acme Corp, on-site survey and measurements have been finalized.',
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        $this->job->refresh();
        $this->assertEquals($this->stageCompleted->id, $this->job->current_stage_id);

        // Verify email dispatched
        Mail::assertSent(JobStageUpdatedMail::class, function ($mail) {
            return $mail->hasTo('client@acme.com') &&
                   $mail->job->id === $this->job->id;
        });

        // Verify stage email record in database
        $this->assertDatabaseHas('job_stage_emails', [
            'job_ticket_id' => $this->job->id,
            'recipient_email' => 'client@acme.com',
            'subject' => "Site Survey & Measurement Completed: Job #{$this->job->job_number} - HS Creations",
            'status' => 'sent',
        ]);
    }

    public function test_complete_on_site_fails_when_measurement_hours_is_missing(): void
    {
        Storage::fake('public');

        $this->job->update(['current_stage_id' => $this->stageOnSite->id]);
        $photo = UploadedFile::fake()->create('site_photo.jpg', 100, 'image/jpeg');

        $response = $this->actingAs($this->staffA)->post(route('jobs.complete-on-site', $this->job), [
            'note' => 'Notes without hours',
            'confirmed' => true,
            'confirmed_by_name' => $this->staffA->name,
            'photos' => [$photo],
            // measurement_hours intentionally missing
        ]);

        $response->assertSessionHasErrors(['measurement_hours']);
        $this->job->refresh();
        $this->assertEquals($this->stageOnSite->id, $this->job->current_stage_id);
    }

    public function test_complete_on_site_fails_when_photos_are_missing(): void
    {
        Storage::fake('public');

        $this->job->update(['current_stage_id' => $this->stageOnSite->id]);

        $response = $this->actingAs($this->staffA)->post(route('jobs.complete-on-site', $this->job), [
            'note' => 'Notes without photos',
            'confirmed' => true,
            'confirmed_by_name' => $this->staffA->name,
            'measurement_hours' => 1.5,
            // no photos staged and no existing confirmed photos on job
        ]);

        $response->assertSessionHasErrors(['photos']);
        $this->job->refresh();
        $this->assertEquals($this->stageOnSite->id, $this->job->current_stage_id);
    }

    public function test_admin_can_redo_site_survey_and_staff_cannot(): void
    {
        // Job is in Measurement Completed
        $this->job->update(['current_stage_id' => $this->stageCompleted->id]);

        // Staff attempts to redo -> 403 Forbidden
        $response = $this->actingAs($this->staffA)->post(route('jobs.redo-on-site', $this->job));
        $response->assertForbidden();

        // Admin redoes site survey -> redirects back with success and changes stage to On Site
        $adminResponse = $this->actingAs($this->admin)->post(route('jobs.redo-on-site', $this->job));
        $adminResponse->assertRedirect();
        $adminResponse->assertSessionHas('success');

        $this->job->refresh();
        $this->assertEquals($this->stageOnSite->id, $this->job->current_stage_id);

        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $this->job->id,
            'user_id' => $this->admin->id,
            'type' => 'status_change',
        ]);
    }

    public function test_admin_can_delete_site_attachment_and_staff_cannot(): void
    {
        Storage::fake('public');

        $attachment = JobAttachment::create([
            'job_ticket_id' => $this->job->id,
            'user_id' => $this->staffA->id,
            'file_path' => 'job_photos/test_photo.jpg',
            'file_name' => 'test_photo.jpg',
            'file_type' => 'photo',
            'file_size' => 1024,
        ]);

        // Staff attempts to delete confirmed photo -> 403 Forbidden
        $staffResponse = $this->actingAs($this->staffA)->delete(route('jobs.attachments.destroy', [$this->job, $attachment]));
        $staffResponse->assertForbidden();
        $this->assertDatabaseHas('job_attachments', ['id' => $attachment->id]);

        // Admin deletes photo -> 302 Redirect and deleted from database
        $adminResponse = $this->actingAs($this->admin)->delete(route('jobs.attachments.destroy', [$this->job, $attachment]));
        $adminResponse->assertRedirect();
        $adminResponse->assertSessionHas('success');
        $this->assertDatabaseMissing('job_attachments', ['id' => $attachment->id]);
    }

    public function test_complete_on_site_attributes_measurement_log_to_assigned_measurement_staff(): void
    {
        Storage::fake('public');

        // Set job to On Site stage, assign general job to admin, but measurement task specifically to staffA
        $this->job->update([
            'current_stage_id' => $this->stageOnSite->id,
            'assigned_to' => $this->admin->id,
            'measurement_assigned_type' => 'staff',
            'measurement_staff_ids' => [$this->staffA->id],
        ]);

        $photo = UploadedFile::fake()->create('facade_survey.jpg', 120, 'image/jpeg');

        // Admin completes the stage on behalf of the survey crew
        $response = $this->actingAs($this->admin)->post(route('jobs.complete-on-site', $this->job), [
            'note' => 'Admin verifying on-site completed by staff technician.',
            'confirmed' => true,
            'confirmed_by_name' => $this->admin->name,
            'photos' => [$photo],
            'measurement_hours' => 2.5,
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        // The field measurement log must be attributed to staffA (the assigned measurement technician), not admin
        $this->assertDatabaseHas('job_measurement_logs', [
            'job_ticket_id' => $this->job->id,
            'staff_id' => $this->staffA->id,
            'hours_spent' => 2.5,
            'stage_to_id' => $this->stageCompleted->id,
        ]);
    }
}
