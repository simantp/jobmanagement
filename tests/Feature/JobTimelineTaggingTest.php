<?php

namespace Tests\Feature;

use App\Models\AppNotification;
use App\Models\JobTicket;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class JobTimelineTaggingTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_tag_staff_in_job_note_and_tagged_staff_receives_notification(): void
    {
        $admin = User::factory()->create([
            'name' => 'Alice Admin',
            'role' => 'admin',
        ]);

        $staff = User::factory()->create([
            'name' => 'Bob Specialist',
            'role' => 'staff',
            'department' => 'Signage & Fabrication',
        ]);

        $job = JobTicket::factory()->create([
            'created_by' => $admin->id,
            'client_name' => 'Apex Signage',
        ]);

        $response = $this->actingAs($admin)->post("/jobs/{$job->id}/notes", [
            'content' => "Hey @{$staff->name}, please review the dimensional measurements on site.",
            'type' => 'note',
            'tagged_user_ids' => [$staff->id],
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        // Note is recorded in database
        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $job->id,
            'user_id' => $admin->id,
            'content' => "Hey @{$staff->name}, please review the dimensional measurements on site.",
        ]);

        // Tagged staff receives targeted 'staff_mentioned' notification
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $staff->id,
            'actor_id' => $admin->id,
            'job_ticket_id' => $job->id,
            'type' => 'staff_mentioned',
        ]);

        $notification = AppNotification::where('user_id', $staff->id)
            ->where('type', 'staff_mentioned')
            ->first();

        $this->assertNotNull($notification);
        $this->assertStringContainsString('You were tagged in', $notification->title);
        $this->assertStringContainsString($admin->name, $notification->message);
    }

    public function test_staff_can_tag_team_member_or_department_head_and_they_receive_notification(): void
    {
        $staffA = User::factory()->create([
            'name' => 'Charlie Installer',
            'role' => 'staff',
            'department' => 'Site Installation',
        ]);

        $staffB = User::factory()->create([
            'name' => 'Diana Welder',
            'role' => 'staff',
            'department' => 'Site Installation',
        ]);

        $adminLead = User::factory()->create([
            'name' => 'Edward Lead',
            'role' => 'admin',
            'department' => 'Management & Administration',
        ]);

        $team = Team::factory()->create([
            'name' => 'Installation Squad Alpha',
            'leader_id' => $adminLead->id,
        ]);
        $team->members()->attach([$staffA->id, $staffB->id]);

        $job = JobTicket::factory()->create([
            'team_id' => $team->id,
            'assigned_to' => $staffA->id,
        ]);

        // StaffA posts a note tagging Diana and Edward
        $response = $this->actingAs($staffA)->post("/jobs/{$job->id}/notes", [
            'content' => 'Update: @Diana Welder brackets are welded. @Edward Lead please sign off installation.',
            'type' => 'note',
            'tagged_user_ids' => [$staffB->id, $adminLead->id],
        ]);

        $response->assertRedirect();

        // Both tagged recipients receive 'staff_mentioned' notifications
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $staffB->id,
            'actor_id' => $staffA->id,
            'job_ticket_id' => $job->id,
            'type' => 'staff_mentioned',
        ]);

        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $adminLead->id,
            'actor_id' => $staffA->id,
            'job_ticket_id' => $job->id,
            'type' => 'staff_mentioned',
        ]);

        // StaffA should NOT receive a notification for tagging themselves
        $this->assertDatabaseMissing('app_notifications', [
            'user_id' => $staffA->id,
            'type' => 'staff_mentioned',
        ]);
    }
}
