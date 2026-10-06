<?php

namespace Tests\Feature;

use App\Models\AppNotification;
use App\Models\JobQuote;
use App\Models\JobTicket;
use App\Models\User;
use App\Services\NotificationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class NotificationCenterTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        Storage::fake('public');
    }

    public function test_guests_cannot_access_notifications_or_unread_api(): void
    {
        $response = $this->get(route('notifications.index'));
        $response->assertRedirect(route('login'));

        $apiResponse = $this->getJson(route('notifications.unread'));
        $apiResponse->assertStatus(401);
    }

    public function test_authenticated_user_can_view_notification_center_page(): void
    {
        $admin = User::where('role', 'admin')->first();

        // Create a sample notification
        AppNotification::create([
            'user_id' => $admin->id,
            'type' => 'general',
            'title' => 'System Alert',
            'message' => 'Welcome to the Notification Center',
            'action_url' => route('dashboard'),
        ]);

        $response = $this->actingAs($admin)->get(route('notifications.index'));
        $response->assertStatus(200);
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Notifications/Index')
            ->has('notifications.data', 1)
            ->where('unreadCount', 1)
        );
    }

    public function test_admin_receives_all_notifications_across_the_system(): void
    {
        $admin = User::where('role', 'admin')->first();
        $staff1 = User::where('role', 'staff')->first();
        $staff2 = User::where('role', 'staff')->where('id', '!=', $staff1->id)->first();

        // Job assigned to staff1, created by staff2
        $job = JobTicket::create([
            'job_number' => 'JOB-1010',
            'title' => 'Signage Fabrication',
            'client_name' => 'Acme Corp',
            'priority' => 'high',
            'status' => 'in_progress',
            'created_by' => $staff2->id,
            'assigned_to' => $staff1->id,
        ]);

        // Event triggered by staff2 (e.g. status change)
        NotificationService::notifyStatusChanged($job, $staff2, 'pending', 'in_progress');

        // Admin must have received the notification
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $admin->id,
            'job_ticket_id' => $job->id,
            'actor_id' => $staff2->id,
            'type' => 'status_changed',
        ]);
    }

    public function test_staff_only_receives_notifications_for_related_jobs(): void
    {
        $staff1 = User::where('role', 'staff')->first();
        $staff2 = User::where('role', 'staff')->where('id', '!=', $staff1->id)->first();

        // Job belonging ONLY to staff1 (assigned to staff1, created by admin)
        $admin = User::where('role', 'admin')->first();
        $job = JobTicket::create([
            'job_number' => 'JOB-2020',
            'title' => 'Vehicle Wrap',
            'client_name' => 'Swift Logistics',
            'priority' => 'medium',
            'status' => 'in_progress',
            'created_by' => $admin->id,
            'assigned_to' => $staff1->id,
        ]);

        // Event triggered by admin
        NotificationService::notifyJobEvent(
            job: $job,
            actor: $admin,
            type: 'note_added',
            title: 'New Note',
            message: 'Admin added notes',
            actionUrl: route('jobs.show', $job->id)
        );

        // staff1 (assigned) MUST receive notification
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $staff1->id,
            'job_ticket_id' => $job->id,
        ]);

        // staff2 (unrelated staff) MUST NOT receive notification
        $this->assertDatabaseMissing('app_notifications', [
            'user_id' => $staff2->id,
            'job_ticket_id' => $job->id,
        ]);
    }

    public function test_actor_is_excluded_from_receiving_their_own_notification(): void
    {
        $admin = User::where('role', 'admin')->first();
        $staff = User::where('role', 'staff')->first();

        $job = JobTicket::create([
            'job_number' => 'JOB-3030',
            'title' => 'Storefront 3D Letters',
            'client_name' => 'Metro Retail',
            'priority' => 'urgent',
            'status' => 'in_progress',
            'created_by' => $admin->id,
            'assigned_to' => $staff->id,
        ]);

        // Admin triggers the event
        NotificationService::notifyStatusChanged($job, $admin, 'in_progress', 'completed');

        // Admin who triggered the change should NOT receive a notification for themselves
        $this->assertDatabaseMissing('app_notifications', [
            'user_id' => $admin->id,
            'job_ticket_id' => $job->id,
            'type' => 'status_changed',
        ]);

        // Assigned staff DOES receive the notification
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $staff->id,
            'job_ticket_id' => $job->id,
            'type' => 'status_changed',
        ]);
    }

    public function test_unread_api_returns_notifications_and_count(): void
    {
        $user = User::where('role', 'admin')->first();

        AppNotification::create([
            'user_id' => $user->id,
            'type' => 'note_added',
            'title' => 'Note on JOB-100',
            'message' => 'Check the artwork dimensions',
            'action_url' => '/jobs/1#note-1',
        ]);

        $response = $this->actingAs($user)->getJson(route('notifications.unread'));
        $response->assertStatus(200);
        $response->assertJson([
            'unread_count' => 1,
        ]);
        $response->assertJsonPath('notifications.0.title', 'Note on JOB-100');
    }

    public function test_user_can_mark_notification_as_read(): void
    {
        $user = User::where('role', 'admin')->first();

        $notification = AppNotification::create([
            'user_id' => $user->id,
            'type' => 'stage_changed',
            'title' => 'Stage advanced',
            'message' => 'Advanced to Production',
            'action_url' => '/jobs/1',
        ]);

        $this->assertNull($notification->read_at);

        $response = $this->actingAs($user)->patch(route('notifications.mark-read', $notification->id));
        $response->assertRedirect();

        $notification->refresh();
        $this->assertNotNull($notification->read_at);
    }

    public function test_user_can_mark_all_notifications_as_read(): void
    {
        $user = User::where('role', 'admin')->first();

        AppNotification::create([
            'user_id' => $user->id,
            'type' => 'note_added',
            'title' => 'Note 1',
            'message' => 'First note',
            'action_url' => '/jobs/1',
        ]);

        AppNotification::create([
            'user_id' => $user->id,
            'type' => 'photo_uploaded',
            'title' => 'Photo 1',
            'message' => 'First photo',
            'action_url' => '/jobs/1',
        ]);

        $this->assertEquals(2, AppNotification::where('user_id', $user->id)->unread()->count());

        $response = $this->actingAs($user)->post(route('notifications.mark-all-read'));
        $response->assertRedirect();

        $this->assertEquals(0, AppNotification::where('user_id', $user->id)->unread()->count());
    }

    public function test_user_can_delete_their_notification(): void
    {
        $user = User::where('role', 'admin')->first();

        $notification = AppNotification::create([
            'user_id' => $user->id,
            'type' => 'general',
            'title' => 'To be deleted',
            'message' => 'Goodbye',
            'action_url' => '/dashboard',
        ]);

        $response = $this->actingAs($user)->delete(route('notifications.destroy', $notification->id));
        $response->assertRedirect();

        $this->assertDatabaseMissing('app_notifications', [
            'id' => $notification->id,
        ]);
    }

    public function test_adding_note_to_job_dispatches_notification(): void
    {
        $staff = User::where('role', 'staff')->first();
        $admin = User::where('role', 'admin')->first();

        $job = JobTicket::create([
            'job_number' => 'JOB-4040',
            'title' => 'Window Frosting',
            'client_name' => 'Downtown Cafe',
            'priority' => 'low',
            'status' => 'in_progress',
            'created_by' => $admin->id,
            'assigned_to' => $staff->id,
        ]);

        $response = $this->actingAs($staff)->post(route('jobs.add-note', $job->id), [
            'content' => 'Completed measurement on site.',
            'type' => 'note',
        ]);

        $response->assertRedirect();

        // Admin should have received the notification
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $admin->id,
            'job_ticket_id' => $job->id,
            'actor_id' => $staff->id,
            'type' => 'note_added',
        ]);
    }

    public function test_uploading_photo_to_job_dispatches_notification(): void
    {
        $staff = User::where('role', 'staff')->first();
        $admin = User::where('role', 'admin')->first();

        $job = JobTicket::create([
            'job_number' => 'JOB-5050',
            'title' => 'Wall Mural',
            'client_name' => 'Art Space',
            'priority' => 'medium',
            'status' => 'in_progress',
            'created_by' => $admin->id,
            'assigned_to' => $staff->id,
        ]);

        $photo = UploadedFile::fake()->create('test_mural.jpg', 120, 'image/jpeg');

        $response = $this->actingAs($staff)->post(route('jobs.upload-photo', $job->id), [
            'photos' => [$photo],
            'caption' => 'Initial wall priming done',
        ]);

        $response->assertRedirect();

        // Admin receives photo upload notification
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $admin->id,
            'job_ticket_id' => $job->id,
            'actor_id' => $staff->id,
            'type' => 'photo_uploaded',
        ]);
    }

    public function test_customer_quote_approval_and_change_request_dispatch_notifications(): void
    {
        $staff = User::where('role', 'staff')->first();
        $admin = User::where('role', 'admin')->first();

        $job = JobTicket::create([
            'job_number' => 'JOB-6060',
            'title' => 'Illuminated 3D Letters',
            'client_name' => 'Metro Retail',
            'priority' => 'high',
            'status' => 'in_progress',
            'created_by' => $admin->id,
            'assigned_to' => $staff->id,
        ]);

        $quote = JobQuote::create([
            'job_ticket_id' => $job->id,
            'quote_number' => 'Q-6060-01',
            'public_token' => 'sample-test-token-12345',
            'status' => 'sent',
            'created_by' => $admin->id,
            'subtotal' => 1000,
            'tax_rate' => 10,
            'tax_amount' => 100,
            'discount_amount' => 0,
            'grand_total' => 1100,
        ]);

        // Customer approves quote online
        $approveResponse = $this->post(route('quotes.public.approve', $quote->public_token), [
            'name' => 'Alice Client',
            'notes' => 'Please expedite delivery.',
            'accept_terms' => true,
        ]);

        $approveResponse->assertRedirect();

        // Both admin and assigned staff member must have received quote_approved notification
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $admin->id,
            'job_ticket_id' => $job->id,
            'type' => 'quote_approved',
        ]);

        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $staff->id,
            'job_ticket_id' => $job->id,
            'type' => 'quote_approved',
        ]);

        // Customer requests changes online
        $changesResponse = $this->post(route('quotes.public.changes', $quote->public_token), [
            'name' => 'Alice Client',
            'feedback' => 'Can we adjust the neon color from blue to warm white?',
        ]);

        $changesResponse->assertRedirect();

        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $admin->id,
            'job_ticket_id' => $job->id,
            'type' => 'quote_changes_requested',
        ]);

        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $staff->id,
            'job_ticket_id' => $job->id,
            'type' => 'quote_changes_requested',
        ]);
    }
}
