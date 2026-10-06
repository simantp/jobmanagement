<?php

namespace Tests\Feature;

use App\Models\JobMaterial;
use App\Models\JobTicket;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class JobMaterialTest extends TestCase
{
    use RefreshDatabase;

    public function test_staff_can_add_material_to_job(): void
    {
        $staff = User::factory()->create(['role' => 'staff']);
        $job = JobTicket::create([
            'title' => 'Channel Letter Sign',
            'client_name' => 'Metro Diner',
            'priority' => 'high',
            'status' => 'in_progress',
            'created_by' => $staff->id,
        ]);

        $response = $this->actingAs($staff)->post("/jobs/{$job->id}/materials", [
            'name' => '3mm Opal White Acrylic Sheet',
            'category' => 'Acrylic & Substrates',
            'quantity' => 2,
            'unit' => 'sheet',
            'unit_cost' => 95.00,
            'supplier' => 'Mulford Plastics',
            'status' => 'allocated',
            'notes' => 'Router cut to 2400x1200mm',
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('job_materials', [
            'job_ticket_id' => $job->id,
            'created_by' => $staff->id,
            'name' => '3mm Opal White Acrylic Sheet',
            'quantity' => 2.0,
            'unit' => 'sheet',
            'unit_cost' => 95.00,
            'total_cost' => 190.00,
            'supplier' => 'Mulford Plastics',
            'status' => 'allocated',
        ]);

        // Verify audit note in timeline
        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $job->id,
            'user_id' => $staff->id,
        ]);
    }

    public function test_staff_can_update_job_material(): void
    {
        $staff = User::factory()->create(['role' => 'staff']);
        $job = JobTicket::create([
            'title' => 'Lightbox Sign',
            'client_name' => 'Cafe Aurora',
            'priority' => 'medium',
            'status' => 'pending',
            'created_by' => $staff->id,
        ]);

        $material = JobMaterial::create([
            'job_ticket_id' => $job->id,
            'created_by' => $staff->id,
            'name' => '12V IP67 LED Modules',
            'category' => 'LED & Electrical',
            'quantity' => 20,
            'unit' => 'pcs',
            'unit_cost' => 2.00,
            'total_cost' => 40.00,
            'status' => 'allocated',
        ]);

        $response = $this->actingAs($staff)->patch("/jobs/{$job->id}/materials/{$material->id}", [
            'name' => '12V IP67 LED Modules (High Output)',
            'category' => 'LED & Electrical',
            'quantity' => 30,
            'unit' => 'pcs',
            'unit_cost' => 2.50,
            'status' => 'used',
            'notes' => 'Installed inside lightbox body',
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('job_materials', [
            'id' => $material->id,
            'name' => '12V IP67 LED Modules (High Output)',
            'quantity' => 30.0,
            'unit_cost' => 2.50,
            'total_cost' => 75.00,
            'status' => 'used',
            'notes' => 'Installed inside lightbox body',
        ]);
    }

    public function test_staff_can_delete_job_material(): void
    {
        $staff = User::factory()->create(['role' => 'staff']);
        $job = JobTicket::create([
            'title' => 'Vinyl Lettering',
            'client_name' => 'Swift Auto',
            'priority' => 'low',
            'status' => 'pending',
            'created_by' => $staff->id,
        ]);

        $material = JobMaterial::create([
            'job_ticket_id' => $job->id,
            'created_by' => $staff->id,
            'name' => 'Gloss Black Vinyl',
            'category' => 'Vinyl & Films',
            'quantity' => 5,
            'unit' => 'meters',
            'status' => 'ordered',
        ]);

        $response = $this->actingAs($staff)->delete("/jobs/{$job->id}/materials/{$material->id}");

        $response->assertRedirect();
        $this->assertDatabaseMissing('job_materials', [
            'id' => $material->id,
        ]);
    }

    public function test_material_validation_rules(): void
    {
        $staff = User::factory()->create(['role' => 'staff']);
        $job = JobTicket::create([
            'title' => 'Wall Graphic',
            'client_name' => 'Apex Gym',
            'priority' => 'medium',
            'status' => 'pending',
            'created_by' => $staff->id,
        ]);

        $response = $this->actingAs($staff)->post("/jobs/{$job->id}/materials", [
            'name' => '',
            'quantity' => -5,
            'unit' => '',
            'status' => 'invalid_status',
        ]);

        $response->assertSessionHasErrors(['name', 'quantity', 'unit', 'status']);
    }

    public function test_staff_can_add_material_without_cost_category_or_status(): void
    {
        $staff = User::factory()->create(['role' => 'staff']);
        $job = JobTicket::create([
            'title' => 'Window Decal Installation',
            'client_name' => 'Metro Retail',
            'priority' => 'low',
            'status' => 'in_progress',
            'created_by' => $staff->id,
        ]);

        $response = $this->actingAs($staff)->post("/jobs/{$job->id}/materials", [
            'name' => 'Frosted Window Film',
            'quantity' => 4.5,
            'unit' => 'meters',
            'supplier' => 'Spandex Australia',
            'notes' => 'Applied to front entrance glass',
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('job_materials', [
            'job_ticket_id' => $job->id,
            'created_by' => $staff->id,
            'name' => 'Frosted Window Film',
            'category' => 'General',
            'quantity' => 4.5,
            'unit' => 'meters',
            'unit_cost' => 0.0,
            'total_cost' => 0.0,
            'supplier' => 'Spandex Australia',
            'status' => 'allocated',
            'notes' => 'Applied to front entrance glass',
        ]);
    }
}
