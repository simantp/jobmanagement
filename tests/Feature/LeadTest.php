<?php

namespace Tests\Feature;

use App\Mail\ClientInquiryAdminMail;
use App\Mail\JobTrackingClientMail;
use App\Models\JobNote;
use App\Models\JobTicket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class LeadTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_view_leads_index_page(): void
    {
        $staff = User::factory()->create(['role' => 'staff']);

        JobTicket::create([
            'title' => 'Custom Signage - Downtown Coffee',
            'client_name' => 'Downtown Coffee',
            'service_type' => 'Custom Signage',
            'status' => 'lead',
            'priority' => 'high',
            'created_by' => $staff->id,
            'assigned_to' => $staff->id,
        ]);

        $response = $this->actingAs($staff)->get(route('leads.index'));

        $response->assertStatus(200);
        $response->assertInertia(fn ($page) => $page
            ->component('Leads/Index')
            ->has('leads.data', 1)
            ->where('leadsCount', 1)
        );
    }

    public function test_lead_can_be_created_without_title_and_auto_generates_descriptive_title(): void
    {
        Storage::fake('public');

        $staff = User::factory()->create(['role' => 'staff', 'name' => 'Alex Field']);

        $response = $this->actingAs($staff)->post(route('jobs.store'), [
            'client_name' => 'Highland Roasters',
            'contact_person' => 'Elena Vance',
            'client_phone' => '+1 (555) 987-6543',
            'client_email' => 'elena@highland.com',
            'service_type' => 'Vehicle Wrap & Fleet Graphics',
            'description' => 'Full van wrap for delivery fleet. 2 Ford Transits.',
            'priority' => 'urgent',
            'status' => 'lead',
            'assign_to_self' => true,
        ]);

        $response->assertRedirect();

        $this->assertDatabaseHas('job_tickets', [
            'client_name' => 'Highland Roasters',
            'contact_person' => 'Elena Vance',
            'service_type' => 'Vehicle Wrap & Fleet Graphics',
            'title' => 'Vehicle Wrap & Fleet Graphics - Highland Roasters',
            'status' => 'lead',
            'priority' => 'urgent',
            'created_by' => $staff->id,
            'assigned_to' => $staff->id,
        ]);
    }

    public function test_lead_can_be_created_with_custom_service_type(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $response = $this->actingAs($admin)->post(route('jobs.store'), [
            'client_name' => 'Metro Arcade',
            'service_type' => 'Custom Neon Hologram Display',
            'priority' => 'medium',
            'status' => 'lead',
        ]);

        $response->assertRedirect();

        $this->assertDatabaseHas('job_tickets', [
            'client_name' => 'Metro Arcade',
            'service_type' => 'Custom Neon Hologram Display',
            'title' => 'Custom Neon Hologram Display - Metro Arcade',
            'status' => 'lead',
        ]);
    }

    public function test_lead_can_be_converted_to_confirmed_job_order(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $technician = User::factory()->create(['role' => 'staff', 'name' => 'Marcus Technician']);

        $lead = JobTicket::create([
            'title' => 'New Lead - Bistro Lumina',
            'client_name' => 'Bistro Lumina',
            'client_phone' => '+1 (555) 321-4567',
            'service_type' => 'Illuminated & LED Neon Sign',
            'status' => 'lead',
            'priority' => 'high',
            'created_by' => $admin->id,
        ]);

        $response = $this->actingAs($admin)->patch(route('leads.convert', $lead->id), [
            'confirmed_title' => 'Bistro Lumina Warm White Neon Sign Installation',
            'status' => 'in_progress',
            'assigned_to' => $technician->id,
            'estimated_hours' => 6.5,
            'due_date' => '2026-10-15',
            'notes' => 'Client approved quote #482. Materials ready for installation.',
        ]);

        $response->assertRedirect();

        $lead->refresh();
        $this->assertEquals('in_progress', $lead->status);
        $this->assertEquals('Bistro Lumina Warm White Neon Sign Installation', $lead->title);
        $this->assertEquals($technician->id, $lead->assigned_to);
        $this->assertEquals(6.5, $lead->estimated_hours);
        $this->assertEquals('2026-10-15', $lead->due_date?->toDateString());

        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $lead->id,
            'user_id' => $admin->id,
            'type' => 'status_change',
        ]);
    }

    public function test_user_can_view_lead_details_section_with_timeline(): void
    {
        $staff = User::factory()->create(['role' => 'staff']);

        $lead = JobTicket::create([
            'title' => 'Custom Signage - Apex Dental',
            'client_name' => 'Apex Dental',
            'client_phone' => '+1 (555) 444-2222',
            'service_type' => 'Window Frosting & Vinyl Graphics',
            'status' => 'lead',
            'priority' => 'medium',
            'created_by' => $staff->id,
        ]);

        $response = $this->actingAs($staff)->get(route('leads.show', $lead->id));

        $response->assertStatus(200);
        $response->assertInertia(fn ($page) => $page
            ->component('Leads/Show')
            ->has('lead')
            ->where('lead.client_name', 'Apex Dental')
            ->has('staffMembers')
        );
    }

    public function test_admin_can_archive_lead(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $lead = JobTicket::create([
            'title' => 'Custom Signage - Apex Dental',
            'client_name' => 'Apex Dental',
            'service_type' => 'Window Frosting',
            'status' => 'lead',
            'priority' => 'medium',
            'created_by' => $admin->id,
        ]);

        $response = $this->actingAs($admin)->delete(route('leads.destroy', $lead->id));

        $response->assertRedirect(route('leads.index'));
        $this->assertSoftDeleted('job_tickets', ['id' => $lead->id]);
        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $lead->id,
            'content' => "Lead {$lead->job_number} was archived by {$admin->name}.",
        ]);
    }

    public function test_admin_can_unarchive_lead(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $lead = JobTicket::create([
            'title' => 'Custom Signage - Apex Dental',
            'client_name' => 'Apex Dental',
            'service_type' => 'Window Frosting',
            'status' => 'lead',
            'priority' => 'medium',
            'created_by' => $admin->id,
        ]);
        $lead->delete();

        $response = $this->actingAs($admin)->patch(route('leads.restore', $lead->id));

        $response->assertRedirect();
        $this->assertNotSoftDeleted('job_tickets', ['id' => $lead->id]);
        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $lead->id,
            'content' => "Lead {$lead->job_number} was unarchived and restored by {$admin->name}.",
        ]);
    }

    public function test_user_can_update_assigned_staff_on_lead(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'name' => 'Admin Boss']);
        $staffA = User::factory()->create(['role' => 'staff', 'name' => 'Staff Alpha']);
        $staffB = User::factory()->create(['role' => 'staff', 'name' => 'Staff Beta']);

        $lead = JobTicket::create([
            'title' => 'Neon Sign - Neon Cafe',
            'client_name' => 'Neon Cafe',
            'status' => 'lead',
            'priority' => 'high',
            'created_by' => $admin->id,
            'assigned_to' => $staffA->id,
        ]);

        $response = $this->actingAs($admin)->patch(route('leads.assign', $lead->id), [
            'assigned_to' => $staffB->id,
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('job_tickets', [
            'id' => $lead->id,
            'assigned_to' => $staffB->id,
        ]);
        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $lead->id,
            'content' => "Assigned staff changed from 'Staff Alpha' to 'Staff Beta' by Admin Boss.",
            'type' => 'status_change',
        ]);
    }

    public function test_user_can_unassign_staff_on_lead(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'name' => 'Admin Boss']);
        $staffA = User::factory()->create(['role' => 'staff', 'name' => 'Staff Alpha']);

        $lead = JobTicket::create([
            'title' => 'Vehicle Wrap - Metro Delivery',
            'client_name' => 'Metro Delivery',
            'status' => 'lead',
            'priority' => 'medium',
            'created_by' => $admin->id,
            'assigned_to' => $staffA->id,
        ]);

        $response = $this->actingAs($admin)->patch(route('leads.assign', $lead->id), [
            'assigned_to' => '',
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('job_tickets', [
            'id' => $lead->id,
            'assigned_to' => null,
        ]);
        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $lead->id,
            'content' => "Assigned staff changed from 'Staff Alpha' to 'Unassigned' by Admin Boss.",
            'type' => 'status_change',
        ]);
    }

    public function test_accessing_job_show_for_lead_redirects_to_lead_show(): void
    {
        $staff = User::factory()->create(['role' => 'staff']);

        $lead = JobTicket::create([
            'title' => 'Window Decals - City Mart',
            'client_name' => 'City Mart',
            'status' => 'lead',
            'priority' => 'medium',
            'created_by' => $staff->id,
            'assigned_to' => $staff->id,
        ]);

        $response = $this->actingAs($staff)->get(route('jobs.show', $lead->id));

        $response->assertRedirect(route('leads.show', $lead->id));
    }

    public function test_lead_conversion_with_email_dispatches_tracking_email_and_generates_tracking_token(): void
    {
        Mail::fake();

        $admin = User::factory()->create(['role' => 'admin']);

        $lead = JobTicket::create([
            'title' => 'Fabricated 3D Letters - Apex Corp',
            'client_name' => 'Apex Corp',
            'status' => 'lead',
            'priority' => 'high',
            'created_by' => $admin->id,
        ]);

        $response = $this->actingAs($admin)->patch(route('leads.convert', $lead->id), [
            'confirmed_title' => 'Apex Corp - 3D Illuminated Lettering',
            'status' => 'in_progress',
            'send_email' => true,
            'client_email' => 'client@apexcorp.com.au',
            'email_custom_message' => 'Your custom sign has entered fabrication bay 2.',
        ]);

        $response->assertRedirect();

        $lead->refresh();
        $this->assertEquals('in_progress', $lead->status);
        $this->assertEquals('client@apexcorp.com.au', $lead->client_email);
        $this->assertNotEmpty($lead->tracking_token);

        Mail::assertSent(JobTrackingClientMail::class, function ($mail) use ($lead) {
            return $mail->hasTo('client@apexcorp.com.au')
                && $mail->job->id === $lead->id
                && str_contains($mail->trackingUrl, $lead->tracking_token);
        });

        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $lead->id,
            'type' => 'status_change',
        ]);

        $this->assertDatabaseHas('job_stage_emails', [
            'job_ticket_id' => $lead->id,
            'email_type' => 'order_confirmation',
            'recipient_email' => 'client@apexcorp.com.au',
            'status' => 'sent',
        ]);

        $showResponse = $this->actingAs($admin)->get(route('jobs.show', $lead->id));
        $showResponse->assertOk();
        $showResponse->assertInertia(fn ($page) => $page
            ->component('Jobs/Show')
            ->has('job.stage_emails', 1)
            ->where('job.stage_emails.0.email_type', 'order_confirmation')
            ->where('job.stage_emails.0.recipient_email', 'client@apexcorp.com.au')
        );
    }

    public function test_public_tracking_page_can_be_viewed_without_login(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $job = JobTicket::create([
            'title' => 'Vehicle Graphics - Quick Fleet',
            'client_name' => 'Quick Fleet',
            'status' => 'in_progress',
            'priority' => 'high',
            'created_by' => $admin->id,
            'tracking_token' => 'test-token-quick-fleet-12345',
        ]);

        $response = $this->get(route('jobs.public.tracking', 'test-token-quick-fleet-12345'));

        $response->assertOk();
        $response->assertInertia(fn ($page) => $page
            ->component('Jobs/PublicTracking')
            ->where('job.id', $job->id)
            ->where('isCompleted', false)
        );
    }

    public function test_public_tracking_page_shows_completed_deactivated_state_when_job_is_completed(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $job = JobTicket::create([
            'title' => 'Banner Sign - Ocean Bistro',
            'client_name' => 'Ocean Bistro',
            'status' => 'completed',
            'priority' => 'medium',
            'created_by' => $admin->id,
            'tracking_token' => 'test-token-ocean-bistro-completed',
        ]);

        $response = $this->get(route('jobs.public.tracking', 'test-token-ocean-bistro-completed'));

        $response->assertOk();
        $response->assertInertia(fn ($page) => $page
            ->component('Jobs/PublicTracking')
            ->where('job.id', $job->id)
            ->where('isCompleted', true)
        );
    }

    public function test_public_tracking_page_returns_404_for_invalid_token(): void
    {
        $response = $this->get(route('jobs.public.tracking', 'invalid-non-existent-token'));
        $response->assertNotFound();
    }

    public function test_customer_can_send_inquiry_from_public_tracking_portal(): void
    {
        Mail::fake();

        $admin = User::factory()->create(['role' => 'admin', 'email' => 'admin-test@hscreations.com.au']);

        $job = JobTicket::create([
            'title' => 'Illuminated Acrylic Sign',
            'client_name' => 'Sunrise Cafe',
            'client_email' => 'sunrise@example.com',
            'client_phone' => '0412999888',
            'status' => 'in_progress',
            'priority' => 'high',
            'created_by' => $admin->id,
            'tracking_token' => 'test-token-sunrise-cafe-inquiry',
        ]);

        $response = $this->post(route('jobs.public.inquiry', 'test-token-sunrise-cafe-inquiry'), [
            'name' => 'Alex Sunrise',
            'email' => 'alex@sunrisecafe.com.au',
            'phone' => '0412999888',
            'subject' => 'Installation Schedule Question',
            'message' => 'Hi team, could you please confirm what time the installers will arrive on site on Friday?',
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        // Check Job Note was created with customer author
        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $job->id,
            'type' => 'customer_inquiry',
            'author_name' => 'Alex Sunrise',
            'author_role' => 'Customer',
        ]);

        $note = JobNote::where('job_ticket_id', $job->id)->latest()->first();
        $this->assertStringContainsString('Alex Sunrise', $note->content);
        $this->assertStringContainsString('Installation Schedule Question', $note->content);
        $this->assertEquals('Alex Sunrise', $note->display_author_name);
        $this->assertEquals('Customer', $note->display_author_role);
        $this->assertTrue($note->is_customer);

        // Check Mail was sent to admin
        Mail::assertSent(ClientInquiryAdminMail::class, function ($mail) {
            return $mail->hasTo('admin-test@hscreations.com.au') &&
                $mail->clientName === 'Alex Sunrise' &&
                str_contains($mail->inquiryMessage, 'Friday');
        });
    }

    public function test_customer_inquiry_validation_fails_for_empty_fields(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $job = JobTicket::create([
            'title' => 'Test Job',
            'client_name' => 'Test Client',
            'status' => 'in_progress',
            'priority' => 'medium',
            'created_by' => $admin->id,
            'tracking_token' => 'test-token-validation',
        ]);

        $response = $this->post(route('jobs.public.inquiry', 'test-token-validation'), [
            'name' => '',
            'email' => 'not-an-email',
            'message' => '',
        ]);

        $response->assertSessionHasErrors(['name', 'email', 'message']);
    }

    public function test_lead_conversion_without_status_defaults_to_pending_and_accepts_estimated_hours(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $lead = JobTicket::create([
            'title' => 'Window Vinyl - Solar Panels NSW',
            'client_name' => 'Solar Panels NSW',
            'status' => 'lead',
            'priority' => 'high',
            'created_by' => $admin->id,
        ]);

        // Notice: no 'status' passed in request
        $response = $this->actingAs($admin)->patch(route('leads.convert', $lead->id), [
            'confirmed_title' => 'Solar Panels NSW - Main Office Window Vinyl',
            'estimated_hours' => 16.0, // e.g. 2 days converted to 16 hours
            'notes' => 'Confirmed order for front entrance.',
        ]);

        $response->assertRedirect();

        $lead->refresh();
        $this->assertEquals('pending', $lead->status);
        $this->assertEquals(16.0, $lead->estimated_hours);
        $this->assertEquals('Solar Panels NSW - Main Office Window Vinyl', $lead->title);
    }

    public function test_creating_lead_generates_unique_job_number_even_with_soft_deleted_conflicts(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        // Create a ticket with JOB-01015 and soft-delete it
        $existing = JobTicket::create([
            'job_number' => 'JOB-01015',
            'title' => 'Previous Lead',
            'client_name' => 'Previous Client',
            'status' => 'lead',
            'priority' => 'medium',
            'created_by' => $admin->id,
        ]);
        $existing->delete();
        $this->assertSoftDeleted($existing);

        // POST /jobs just like the user did
        $response = $this->actingAs($admin)->post(route('jobs.store'), [
            'client_name' => 'Simant Test Company',
            'contact_person' => 'Simant',
            'client_phone' => '9865365382',
            'client_email' => 'simantpaudyal42@gmail.com',
            'service_type' => 'Custom Signage',
            'title' => 'Custom Signage - Simant Test Company',
            'location' => 'Hurstville New South Wales 2220 Australia',
            'priority' => 'medium',
            'status' => 'lead',
        ]);

        $response->assertRedirect();

        $newTicket = JobTicket::where('client_name', 'Simant Test Company')->first();
        $this->assertNotNull($newTicket);
        $this->assertNotEquals('JOB-01015', $newTicket->job_number);
        $this->assertEquals('JOB-01016', $newTicket->job_number);
    }
}
