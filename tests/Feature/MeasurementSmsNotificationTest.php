<?php

namespace Tests\Feature;

use App\Models\JobNote;
use App\Models\JobSmsLog;
use App\Models\JobTicket;
use App\Models\User;
use App\Models\WorkflowStage;
use App\Services\SmsBroadcastService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class MeasurementSmsNotificationTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected User $technician;

    protected User $otherStaff;

    protected WorkflowStage $measurementStage;

    protected JobTicket $job;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::factory()->create([
            'role' => 'admin',
            'is_active' => true,
        ]);

        $this->technician = User::factory()->create([
            'role' => 'staff',
            'is_active' => true,
        ]);

        $this->otherStaff = User::factory()->create([
            'role' => 'staff',
            'is_active' => true,
        ]);

        $this->measurementStage = WorkflowStage::firstOrCreate(
            ['slug' => 'measurement-required'],
            ['name' => 'Measurement Required', 'color' => '#F59E0B', 'sort_order' => 2, 'is_active' => true]
        );

        $this->job = JobTicket::factory()->create([
            'current_stage_id' => $this->measurementStage->id,
            'client_name' => 'Acme Corporation',
            'contact_person' => 'John Doe',
            'client_phone' => '0412 345 678',
            'location' => '250 Pitt St, Sydney NSW 2000',
            'assigned_to' => $this->technician->id,
            'measurement_assigned_type' => 'staff',
            'measurement_staff_ids' => [$this->technician->id],
        ]);

        // Configure SMS Broadcast credentials in Cache
        Cache::forever('hs_smsbroadcast_settings', [
            'username' => 'test_user',
            'password' => 'test_pass',
            'from' => 'HSCreations',
        ]);
    }

    public function test_sms_service_normalizes_australian_phone_numbers(): void
    {
        $service = new SmsBroadcastService;

        $this->assertSame('0412345678', $service->normalizePhoneNumber('0412 345 678'));
        $this->assertSame('0412345678', $service->normalizePhoneNumber('+61 412 345 678'));
        $this->assertSame('0412345678', $service->normalizePhoneNumber('61412345678'));
        $this->assertSame('0412345678', $service->normalizePhoneNumber('(04) 1234-5678'));
        $this->assertNull($service->normalizePhoneNumber(''));
    }

    public function test_sms_service_parses_gateway_responses(): void
    {
        Http::fake([
            SmsBroadcastService::API_ENDPOINT => Http::response("OK:0412345678:JOB-9999\n", 200),
        ]);

        $service = new SmsBroadcastService;
        $result = $service->send('0412 345 678', 'We are on our way', 'JOB-9999');

        $this->assertTrue($result['success']);
        $this->assertSame('sent', $result['status']);
        $this->assertSame('JOB-9999', $result['reference']);
    }

    public function test_sms_service_handles_gateway_errors_gracefully(): void
    {
        Http::fake([
            SmsBroadcastService::API_ENDPOINT => Http::response("BAD:0412345678:Insufficient credit\n", 200),
        ]);

        $service = new SmsBroadcastService;
        $result = $service->send('0412 345 678', 'Test message', 'JOB-9999');

        $this->assertFalse($result['success']);
        $this->assertSame('rejected', $result['status']);
        $this->assertStringContainsString('Insufficient credit', (string) $result['error']);
    }

    public function test_measurement_sms_preview_endpoint_returns_eta_and_default_message(): void
    {
        $this->actingAs($this->admin);

        $response = $this->getJson(route('jobs.measurement-sms-preview', $this->job->id));

        $response->assertOk();
        $response->assertJsonStructure([
            'recipient_phone',
            'normalized_phone',
            'recipient_name',
            'site_address',
            'default_message',
            'is_sms_configured',
        ]);

        $this->assertSame('0412 345 678', $response->json('recipient_phone'));
        $this->assertSame('0412345678', $response->json('normalized_phone'));
        $this->assertSame('John Doe', $response->json('recipient_name'));
        $this->assertTrue($response->json('is_sms_configured'));
    }

    public function test_technician_can_send_measurement_sms_and_logs_audit_and_timeline(): void
    {
        $this->actingAs($this->technician);

        Http::fake([
            SmsBroadcastService::API_ENDPOINT => Http::response("OK:0412345678:{$this->job->job_number}\n", 200),
        ]);

        $response = $this->post(route('jobs.send-measurement-sms', $this->job->id), [
            'recipient_phone' => '0412 345 678',
            'recipient_name' => 'John Doe',
            'message' => 'Hi John, our technician is on the way for your site measurement. ETA approx. 25 mins.',
            'travel_duration_text' => '25 mins',
            'travel_distance_text' => '14.2 km',
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        // Check JobSmsLog
        $this->assertDatabaseHas('job_sms_logs', [
            'job_ticket_id' => $this->job->id,
            'user_id' => $this->technician->id,
            'recipient_phone' => '0412345678',
            'status' => 'sent',
            'travel_duration_text' => '25 mins',
        ]);

        // Check JobNote (Timeline entry)
        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $this->job->id,
            'user_id' => $this->technician->id,
            'type' => 'sms_notification',
        ]);

        $note = JobNote::where('job_ticket_id', $this->job->id)->where('type', 'sms_notification')->first();
        $this->assertNotNull($note);
        $this->assertStringContainsString('On Our Way for Measurement', $note->content);
        $this->assertStringContainsString('Driving ETA: 25 mins', $note->content);
    }

    public function test_unassigned_staff_without_permission_cannot_send_measurement_sms(): void
    {
        $restrictedStaff = User::factory()->create([
            'role' => 'staff',
            'is_active' => true,
            'permissions' => ['jobs.view_all'], // No jobs.edit or measurements.assign
        ]);

        $this->actingAs($restrictedStaff);

        $response = $this->post(route('jobs.send-measurement-sms', $this->job->id), [
            'recipient_phone' => '0412 345 678',
            'message' => 'Unauthorized attempt',
        ]);

        $response->assertForbidden();
    }

    public function test_admin_can_update_sms_broadcast_settings(): void
    {
        $this->actingAs($this->admin);

        $response = $this->patch(route('settings.sms.update'), [
            'username' => 'new_sms_account',
            'password' => 'secret_sms_token',
            'from' => 'HSCreations',
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        $service = new SmsBroadcastService;
        $credentials = $service->getCredentials();

        $this->assertSame('new_sms_account', $credentials['username']);
        $this->assertSame('secret_sms_token', $credentials['password']);
        $this->assertSame('HSCreations', $credentials['from']);
    }
}
