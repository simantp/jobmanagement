<?php

namespace Tests\Feature;

use App\Models\Client;
use App\Models\JobTicket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ClientManagementTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $staff;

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
    }

    public function test_admin_can_view_clients_index(): void
    {
        Client::factory()->create([
            'name' => 'Acme Corporation',
            'email' => 'contact@acme.com',
        ]);

        $response = $this->actingAs($this->admin)->get(route('clients.index'));

        $response->assertOk();
        $response->assertInertia(fn ($page) => $page
            ->component('Clients/Index')
            ->has('clients.data', 1)
            ->where('clients.data.0.name', 'Acme Corporation')
        );
    }

    public function test_staff_cannot_access_clients_management(): void
    {
        $response = $this->actingAs($this->staff)->get(route('clients.index'));

        $response->assertForbidden();
    }

    public function test_admin_can_create_new_client(): void
    {
        $response = $this->actingAs($this->admin)->post(route('clients.store'), [
            'name' => 'Summit Bistro',
            'company_name' => 'Summit Hospitality Group',
            'contact_person' => 'Jason Bennett',
            'email' => 'jason@summitbistro.com',
            'phone' => '+1 (555) 019-2831',
            'address' => '420 North Michigan Ave',
            'notes' => 'Preferred client, priority invoicing.',
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        $this->assertDatabaseHas('clients', [
            'name' => 'Summit Bistro',
            'contact_person' => 'Jason Bennett',
            'email' => 'jason@summitbistro.com',
        ]);
    }

    public function test_admin_can_view_client_details_and_orders(): void
    {
        $client = Client::factory()->create([
            'name' => 'Metro Retail Co',
        ]);

        $job = JobTicket::factory()->create([
            'client_id' => $client->id,
            'client_name' => $client->name,
        ]);

        $response = $this->actingAs($this->admin)->get(route('clients.show', $client->id));

        $response->assertOk();
        $response->assertInertia(fn ($page) => $page
            ->component('Clients/Show')
            ->where('client.name', 'Metro Retail Co')
            ->has('jobs.data', 1)
        );
    }

    public function test_admin_can_update_client_profile(): void
    {
        $client = Client::factory()->create([
            'name' => 'Old Client Name',
        ]);

        $response = $this->actingAs($this->admin)->patch(route('clients.update', $client->id), [
            'name' => 'Updated Client Name',
            'email' => 'new-email@client.com',
            'phone' => '+1 (555) 000-1111',
            'is_active' => true,
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('clients', [
            'id' => $client->id,
            'name' => 'Updated Client Name',
            'email' => 'new-email@client.com',
        ]);
    }

    public function test_admin_can_safely_archive_and_restore_client(): void
    {
        $client = Client::factory()->create([
            'name' => 'Client To Archive',
        ]);

        // Archive / Soft delete
        $response = $this->actingAs($this->admin)->delete(route('clients.destroy', $client->id));
        $response->assertRedirect(route('clients.index'));

        $this->assertSoftDeleted('clients', ['id' => $client->id]);

        // Restore / Unarchive
        $restoreResponse = $this->actingAs($this->admin)->patch(route('clients.restore', $client->id));
        $restoreResponse->assertRedirect();

        $this->assertDatabaseHas('clients', [
            'id' => $client->id,
            'deleted_at' => null,
        ]);
    }

    public function test_authenticated_users_can_search_clients(): void
    {
        Client::factory()->create([
            'name' => 'Metro Cafe Sydney',
            'company_name' => 'Metro Hospitality Pty Ltd',
            'contact_person' => 'Alice Walker',
            'phone' => '0412345678',
            'is_active' => true,
        ]);

        Client::factory()->create([
            'name' => 'Apex Logistics',
            'company_name' => 'Apex Pty Ltd',
            'is_active' => true,
        ]);

        // Staff can search
        $response = $this->actingAs($this->staff)->getJson(route('clients.search', ['q' => 'Metro']));
        $response->assertOk();
        $response->assertJsonCount(1, 'clients');
        $response->assertJsonFragment(['name' => 'Metro Cafe Sydney']);

        // Admin can search
        $adminResponse = $this->actingAs($this->admin)->getJson(route('clients.search', ['q' => 'Apex']));
        $adminResponse->assertOk();
        $adminResponse->assertJsonCount(1, 'clients');
        $adminResponse->assertJsonFragment(['name' => 'Apex Logistics']);
    }

    public function test_job_creation_links_existing_client_id(): void
    {
        $client = Client::factory()->create([
            'name' => 'Grand Hotel',
            'company_name' => 'Grand Hotel Group',
            'phone' => null,
            'address' => null,
            'is_active' => true,
        ]);

        $payload = [
            'client_id' => $client->id,
            'client_name' => 'Grand Hotel',
            'client_phone' => '0499887766',
            'location' => '100 George St, Sydney',
            'service_type' => 'Reception Neon',
            'priority' => 'high',
            'status' => 'lead',
        ];

        $response = $this->actingAs($this->staff)->post(route('jobs.store'), $payload);
        $response->assertRedirect();

        $this->assertDatabaseHas('job_tickets', [
            'client_id' => $client->id,
            'client_name' => 'Grand Hotel',
            'client_phone' => '0499887766',
            'location' => '100 George St, Sydney',
        ]);

        // Verify missing phone/address were updated on the existing client
        $client->refresh();
        $this->assertEquals('0499887766', $client->phone);
        $this->assertEquals('100 George St, Sydney', $client->address);
    }
}
