<?php

namespace Tests\Feature;

use App\Models\JobTicket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class JobManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_view_admin_dashboard(): void
    {
        $admin = User::factory()->create([
            'role' => 'admin',
        ]);

        JobTicket::factory()->create(['status' => 'pending']);
        JobTicket::factory()->create(['status' => 'in_progress']);
        JobTicket::factory()->create(['status' => 'completed']);
        JobTicket::factory()->create(['status' => 'lead']);

        $response = $this->actingAs($admin)->get('/dashboard');

        $response->assertStatus(200);
        $response->assertInertia(fn ($page) => $page
            ->component('Dashboard/AdminDashboard')
            ->has('workflowStages')
            ->where('stats.active', 2)
            ->where('stats.leads', 1)
            ->where('stats.completed', 1)
        );
    }

    public function test_staff_can_view_staff_dashboard(): void
    {
        $staff = User::factory()->create([
            'role' => 'staff',
        ]);

        JobTicket::factory()->create(['assigned_to' => $staff->id, 'status' => 'in_progress']);
        JobTicket::factory()->create(['assigned_to' => $staff->id, 'status' => 'completed']);

        $response = $this->actingAs($staff)->get('/dashboard');

        $response->assertStatus(200);
        $response->assertInertia(fn ($page) => $page
            ->component('Dashboard/StaffDashboard')
            ->where('stats.active', 1)
            ->where('stats.completed', 1)
        );
    }

    public function test_admin_can_create_job_ticket(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $staff = User::factory()->create(['role' => 'staff']);

        $response = $this->actingAs($admin)->post('/jobs', [
            'title' => 'Server Maintenance',
            'client_name' => 'Acme Corporation',
            'contact_person' => 'Robert Vance',
            'client_phone' => '+1 (555) 019-2834',
            'priority' => 'high',
            'status' => 'pending',
            'assigned_to' => $staff->id,
            'estimated_hours' => 4.5,
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('job_tickets', [
            'title' => 'Server Maintenance',
            'client_name' => 'Acme Corporation',
            'contact_person' => 'Robert Vance',
            'priority' => 'high',
            'assigned_to' => $staff->id,
        ]);
    }

    public function test_staff_member_can_immediately_create_lead_with_photos(): void
    {
        Storage::fake('public');

        $staff = User::factory()->create(['role' => 'staff', 'name' => 'Field Technician']);

        $photo = UploadedFile::fake()->create('storefront_sign.jpg', 120, 'image/jpeg');

        $response = $this->actingAs($staff)->post('/jobs', [
            'client_name' => 'The Roasted Bean Cafe',
            'contact_person' => 'Sarah Connor',
            'client_phone' => '+1 (555) 019-3344',
            'client_email' => 'sarah@roastedbean.com',
            'location' => '742 Evergreen Terrace',
            'service_type' => 'Custom Signage',
            'title' => 'New Exterior Halo-Lit Acrylic Signboard',
            'description' => 'Customer wants warm backlighting with brushed metal 3D lettering.',
            'priority' => 'medium',
            'status' => 'lead',
            'assign_to_self' => true,
            'photos' => [$photo],
        ]);

        $response->assertRedirect();

        $this->assertDatabaseHas('job_tickets', [
            'client_name' => 'The Roasted Bean Cafe',
            'contact_person' => 'Sarah Connor',
            'client_phone' => '+1 (555) 019-3344',
            'service_type' => 'Custom Signage',
            'status' => 'lead',
            'created_by' => $staff->id,
            'assigned_to' => $staff->id,
        ]);

        $lead = JobTicket::where('client_name', 'The Roasted Bean Cafe')->first();
        $this->assertNotNull($lead);
        $this->assertCount(1, $lead->attachments);
        $this->assertDatabaseHas('job_attachments', [
            'job_ticket_id' => $lead->id,
            'user_id' => $staff->id,
            'file_name' => 'storefront_sign.jpg',
        ]);
    }

    public function test_staff_can_update_job_status_and_add_note_with_photo(): void
    {
        Storage::fake('public');

        $admin = User::factory()->create(['role' => 'admin']);
        $staff = User::factory()->create(['role' => 'staff']);

        $job = JobTicket::create([
            'title' => 'Cabling repair',
            'client_name' => 'Metro Station',
            'contact_person' => 'Officer Miller',
            'client_phone' => '+1 (555) 012-3456',
            'priority' => 'medium',
            'status' => 'pending',
            'assigned_to' => $staff->id,
            'created_by' => $admin->id,
        ]);

        // Quick status update
        $response = $this->actingAs($staff)->patch("/jobs/{$job->id}/status", [
            'status' => 'in_progress',
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('job_tickets', [
            'id' => $job->id,
            'status' => 'in_progress',
        ]);

        // Add note with on-site photo
        $photo = UploadedFile::fake()->create('wiring_inspection.png', 80, 'image/png');
        $noteResponse = $this->actingAs($staff)->post("/jobs/{$job->id}/notes", [
            'content' => 'On site now. Commencing line check with photo evidence.',
            'type' => 'note',
            'additional_hours' => 1.5,
            'photos' => [$photo],
        ]);

        $noteResponse->assertRedirect();
        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $job->id,
            'user_id' => $staff->id,
            'content' => 'On site now. Commencing line check with photo evidence.',
        ]);

        $this->assertDatabaseHas('job_attachments', [
            'job_ticket_id' => $job->id,
            'file_name' => 'wiring_inspection.png',
        ]);

        $this->assertDatabaseHas('job_tickets', [
            'id' => $job->id,
            'actual_hours' => 1.5,
        ]);
    }

    public function test_staff_can_post_update_with_photos_only_and_fallback_content(): void
    {
        Storage::fake('public');

        $staff = User::factory()->create(['role' => 'staff']);
        $job = JobTicket::create([
            'title' => 'Signboard Framing',
            'client_name' => 'Blue Ocean Cafe',
            'priority' => 'medium',
            'status' => 'pending',
            'created_by' => $staff->id,
        ]);

        $photo = UploadedFile::fake()->create('frame_alignment.jpg', 120, 'image/jpeg');

        // Post update with empty content and only photo
        $response = $this->actingAs($staff)->post("/jobs/{$job->id}/notes", [
            'content' => '',
            'type' => 'note',
            'photos' => [$photo],
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $job->id,
            'user_id' => $staff->id,
            'content' => 'Uploaded on-site photos.',
        ]);
        $this->assertDatabaseHas('job_attachments', [
            'job_ticket_id' => $job->id,
            'file_name' => 'frame_alignment.jpg',
        ]);
    }

    public function test_staff_can_post_update_with_hours_only_and_fallback_content(): void
    {
        $staff = User::factory()->create(['role' => 'staff']);
        $job = JobTicket::create([
            'title' => 'Neon Sign Retrofit',
            'client_name' => 'City Diner',
            'priority' => 'high',
            'status' => 'in_progress',
            'created_by' => $staff->id,
            'actual_hours' => 2.0,
        ]);

        // Post update with empty content and only additional hours
        $response = $this->actingAs($staff)->post("/jobs/{$job->id}/notes", [
            'content' => '',
            'type' => 'note',
            'additional_hours' => 3.5,
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $job->id,
            'user_id' => $staff->id,
            'content' => 'Logged 3.5 work hours.',
        ]);
        $this->assertDatabaseHas('job_tickets', [
            'id' => $job->id,
            'actual_hours' => 5.5,
        ]);
    }

    public function test_post_update_fails_validation_when_no_content_photos_or_hours(): void
    {
        $staff = User::factory()->create(['role' => 'staff']);
        $job = JobTicket::create([
            'title' => 'Banner Printing',
            'client_name' => 'Sports Club',
            'priority' => 'low',
            'status' => 'pending',
            'created_by' => $staff->id,
        ]);

        $response = $this->actingAs($staff)->post("/jobs/{$job->id}/notes", [
            'content' => '   ',
            'type' => 'note',
            'additional_hours' => '',
        ]);

        $response->assertSessionHasErrors('content');
    }

    public function test_staff_can_upload_photo_directly_from_camera(): void
    {
        Storage::fake('public');

        $admin = User::factory()->create(['role' => 'admin']);
        $staff = User::factory()->create(['role' => 'staff']);

        $job = JobTicket::create([
            'title' => 'Signboard Installation',
            'client_name' => 'Apex Health',
            'client_phone' => '+1 (555) 019-9988',
            'priority' => 'high',
            'status' => 'in_progress',
            'assigned_to' => $staff->id,
            'created_by' => $admin->id,
        ]);

        $photo = UploadedFile::fake()->create('mobile_camera_shot.jpg', 150, 'image/jpeg');

        $response = $this->actingAs($staff)->post("/jobs/{$job->id}/photos", [
            'photos' => [$photo],
            'caption' => 'Photo taken from mobile camera on site',
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('job_attachments', [
            'job_ticket_id' => $job->id,
            'file_name' => 'mobile_camera_shot.jpg',
            'caption' => 'Photo taken from mobile camera on site',
        ]);
    }

    public function test_staff_cannot_access_staff_management(): void
    {
        $staff = User::factory()->create(['role' => 'staff']);

        $response = $this->actingAs($staff)->get('/staff');

        $response->assertStatus(403);
    }

    public function test_admin_can_access_staff_management(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $response = $this->actingAs($admin)->get('/staff');

        $response->assertStatus(200);
        $response->assertInertia(fn ($page) => $page->component('Staff/Index'));
    }

    public function test_admin_can_archive_job_and_history_is_preserved(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $job = JobTicket::create([
            'title' => 'Signboard Installation',
            'client_name' => 'Metro Retail',
            'priority' => 'high',
            'status' => 'in_progress',
            'created_by' => $admin->id,
        ]);

        $response = $this->actingAs($admin)->delete("/jobs/{$job->id}");

        $response->assertRedirect('/jobs');
        // Job is soft deleted, not permanently deleted
        $this->assertSoftDeleted('job_tickets', ['id' => $job->id]);
        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $job->id,
            'content' => "Job {$job->job_number} was archived by {$admin->name}.",
        ]);
    }

    public function test_admin_can_unarchive_job(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $job = JobTicket::create([
            'title' => 'Signboard Installation',
            'client_name' => 'Metro Retail',
            'priority' => 'high',
            'status' => 'in_progress',
            'created_by' => $admin->id,
        ]);
        $job->delete();

        $this->assertTrue($job->trashed());

        $response = $this->actingAs($admin)->patch("/jobs/{$job->id}/restore");

        $response->assertRedirect();
        $this->assertNotSoftDeleted('job_tickets', ['id' => $job->id]);
        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $job->id,
            'content' => "Job {$job->job_number} was unarchived and restored by {$admin->name}.",
        ]);
    }

    public function test_staff_cannot_archive_or_unarchive_job(): void
    {
        $staff = User::factory()->create(['role' => 'staff']);
        $job = JobTicket::create([
            'title' => 'Signboard Installation',
            'client_name' => 'Metro Retail',
            'priority' => 'high',
            'status' => 'in_progress',
            'created_by' => $staff->id,
        ]);

        $this->actingAs($staff)->delete("/jobs/{$job->id}")->assertStatus(403);

        $job->delete();
        $this->actingAs($staff)->patch("/jobs/{$job->id}/restore")->assertStatus(403);
    }

    public function test_archived_job_can_be_viewed_on_show_page(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $job = JobTicket::create([
            'title' => 'Signboard Installation',
            'client_name' => 'Metro Retail',
            'priority' => 'high',
            'status' => 'in_progress',
            'created_by' => $admin->id,
        ]);
        $job->delete();

        $response = $this->actingAs($admin)->get("/jobs/{$job->id}");

        $response->assertStatus(200);
        $response->assertInertia(fn ($page) => $page
            ->component('Jobs/Show')
            ->where('job.id', $job->id)
            ->where('job.is_archived', true)
        );
    }

    public function test_jobs_index_filters_by_active_completed_and_archived_tabs_with_accurate_counts(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        // 1 Active Job
        JobTicket::factory()->create([
            'status' => 'in_progress',
            'created_by' => $admin->id,
        ]);

        // 1 Completed Job
        JobTicket::factory()->create([
            'status' => 'completed',
            'created_by' => $admin->id,
        ]);

        // 1 Archived Job
        $archived = JobTicket::factory()->create([
            'status' => 'in_progress',
            'created_by' => $admin->id,
        ]);
        $archived->delete();

        // Check active tab (default)
        $response = $this->actingAs($admin)->get('/jobs');
        $response->assertStatus(200);
        $response->assertInertia(fn ($page) => $page
            ->component('Jobs/Index')
            ->where('currentTab', 'active')
            ->where('activeJobsCount', 1)
            ->where('completedJobsCount', 1)
            ->where('archivedJobsCount', 1)
            ->has('jobs.data', 1)
        );

        // Check completed tab
        $responseCompleted = $this->actingAs($admin)->get('/jobs?tab=completed');
        $responseCompleted->assertStatus(200);
        $responseCompleted->assertInertia(fn ($page) => $page
            ->component('Jobs/Index')
            ->where('currentTab', 'completed')
            ->where('activeJobsCount', 1)
            ->where('completedJobsCount', 1)
            ->where('archivedJobsCount', 1)
            ->has('jobs.data', 1)
        );

        // Check archived tab
        $responseArchived = $this->actingAs($admin)->get('/jobs?tab=archived');
        $responseArchived->assertStatus(200);
        $responseArchived->assertInertia(fn ($page) => $page
            ->component('Jobs/Index')
            ->where('currentTab', 'archived')
            ->where('activeJobsCount', 1)
            ->where('completedJobsCount', 1)
            ->where('archivedJobsCount', 1)
            ->has('jobs.data', 1)
        );
    }
}
