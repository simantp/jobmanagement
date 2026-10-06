<?php

namespace Tests\Feature;

use App\Models\JobTicket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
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
}
