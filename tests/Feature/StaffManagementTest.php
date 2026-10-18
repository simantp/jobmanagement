<?php

namespace Tests\Feature;

use App\Models\JobAttachment;
use App\Models\JobNote;
use App\Models\JobTicket;
use App\Models\User;
use App\Models\WorkflowStage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class StaffManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_can_view_all_team_members_and_filter_by_role(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        User::factory()->create(['role' => 'staff']);

        $response = $this->actingAs($admin)->get('/staff?role=admin');
        $response->assertStatus(200);
        $response->assertInertia(fn ($page) => $page
            ->component('Staff/Index')
            ->has('staffMembers.data')
            ->has('counts')
        );
    }

    public function test_admin_can_view_staff_member_detail_management_page(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $staff = User::factory()->create([
            'role' => 'staff',
            'department' => 'Signage & Fabrication',
        ]);

        $stage = WorkflowStage::create([
            'name' => 'Fabrication Desk',
            'slug' => 'fabrication-desk',
            'color' => '#EA580C',
            'sort_order' => 1,
            'is_active' => true,
            'is_default' => true,
        ]);

        $job = JobTicket::create([
            'title' => 'Pylon Sign Build',
            'client_name' => 'Sydney City Council',
            'priority' => 'high',
            'status' => 'in_progress',
            'assigned_to' => $staff->id,
            'created_by' => $admin->id,
            'current_stage_id' => $stage->id,
        ]);

        $response = $this->actingAs($admin)->get("/staff/{$staff->id}");
        $response->assertStatus(200);
        $response->assertInertia(fn ($page) => $page
            ->component('Staff/Show')
            ->where('staffMember.id', $staff->id)
            ->where('staffMember.department', 'Signage & Fabrication')
            ->has('assignedJobs', 1)
            ->where('assignedJobs.0.current_stage.name', 'Fabrication Desk')
            ->has('availablePermissions')
            ->has('defaultPermissions')
            ->has('departmentPresets')
        );

        // Staff cannot view management page
        $otherStaff = User::factory()->create(['role' => 'staff']);
        $this->actingAs($otherStaff)->get("/staff/{$staff->id}")->assertStatus(403);
    }

    public function test_admin_can_create_new_administrator_or_staff(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $response = $this->actingAs($admin)->post('/staff', [
            'name' => 'Co Admin',
            'email' => 'coadmin@hscreations.com.au',
            'phone' => '0412 888 999',
            'password' => 'password123',
            'role' => 'admin',
            'department' => 'Executive Office',
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('users', [
            'email' => 'coadmin@hscreations.com.au',
            'phone' => '0412 888 999',
            'role' => 'admin',
            'department' => 'Executive Office',
        ]);
    }

    public function test_creating_staff_member_requires_phone_number(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $response = $this->actingAs($admin)->post('/staff', [
            'name' => 'Staff Without Phone',
            'email' => 'nophone@hscreations.com.au',
            'password' => 'password123',
            'role' => 'staff',
        ]);

        $response->assertSessionHasErrors(['phone']);
        $this->assertDatabaseMissing('users', [
            'email' => 'nophone@hscreations.com.au',
        ]);
    }

    public function test_admin_can_create_staff_member_with_phone_and_custom_permissions(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $response = $this->actingAs($admin)->post('/staff', [
            'name' => 'Field Technician',
            'email' => 'tech@hscreations.com.au',
            'phone' => '0412 345 678',
            'password' => 'secret123',
            'role' => 'staff',
            'department' => 'Signage Production',
            'permissions' => ['jobs.view_all', 'materials.manage'],
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('users', [
            'email' => 'tech@hscreations.com.au',
            'role' => 'staff',
            'phone' => '0412 345 678',
            'department' => 'Signage Production',
        ]);

        $created = User::where('email', 'tech@hscreations.com.au')->first();
        $this->assertEquals(['jobs.view_all', 'materials.manage'], $created->permissions);
    }

    public function test_admin_can_update_user_details_and_role(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $staff = User::factory()->create([
            'role' => 'staff',
            'name' => 'Old Name',
            'email' => 'old@hscreations.com.au',
        ]);

        $response = $this->actingAs($admin)->patch("/staff/{$staff->id}", [
            'name' => 'New Promoted Admin',
            'email' => 'promoted@hscreations.com.au',
            'role' => 'admin',
            'department' => 'Technical Director',
            'phone' => '+61 400 999 888',
        ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('users', [
            'id' => $staff->id,
            'name' => 'New Promoted Admin',
            'email' => 'promoted@hscreations.com.au',
            'role' => 'admin',
            'department' => 'Technical Director',
        ]);
    }

    public function test_staff_can_login_using_password_set_or_updated_by_admin(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        // Admin creates new staff with a password
        $this->actingAs($admin)->post('/staff', [
            'name' => 'New Staff Tech',
            'email' => 'newtech@hscreations.com.au',
            'phone' => '0412 333 444',
            'password' => 'InitialStaffPassword123!',
            'role' => 'staff',
            'department' => 'Field Operations',
        ])->assertRedirect();

        // Logout admin
        $this->post('/logout');
        $this->assertGuest();

        // Staff logs in with created password
        $loginResponse = $this->post('/login', [
            'email' => 'newtech@hscreations.com.au',
            'password' => 'InitialStaffPassword123!',
        ]);
        $this->assertAuthenticated();
        $createdStaff = User::where('email', 'newtech@hscreations.com.au')->first();
        $this->assertAuthenticatedAs($createdStaff);

        // Staff logs out
        $this->post('/logout');
        $this->assertGuest();

        // Admin logs back in and updates the staff password
        $this->actingAs($admin)->patch("/staff/{$createdStaff->id}", [
            'name' => 'New Staff Tech',
            'email' => 'newtech@hscreations.com.au',
            'phone' => '0412 333 444',
            'role' => 'staff',
            'password' => 'UpdatedStaffPassword456!',
        ])->assertRedirect();

        // Logout admin
        $this->post('/logout');
        $this->assertGuest();

        // Old password fails
        $this->post('/login', [
            'email' => 'newtech@hscreations.com.au',
            'password' => 'InitialStaffPassword123!',
        ]);
        $this->assertGuest();

        // New password succeeds
        $this->post('/login', [
            'email' => 'newtech@hscreations.com.au',
            'password' => 'UpdatedStaffPassword456!',
        ]);
        $this->assertAuthenticatedAs($createdStaff);
    }

    public function test_admin_can_archive_other_users_but_not_themselves(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $otherUser = User::factory()->create(['role' => 'staff']);

        // Self-archive prevented
        $this->actingAs($admin)->delete("/staff/{$admin->id}")->assertRedirect();
        $this->assertNotSoftDeleted('users', ['id' => $admin->id]);

        // Archive other user safely (soft deletes, preserves data)
        $this->actingAs($admin)->delete("/staff/{$otherUser->id}")->assertRedirect();
        $this->assertSoftDeleted('users', ['id' => $otherUser->id]);
    }

    public function test_admin_can_unarchive_and_restore_user_with_all_details_and_history(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $staff = User::factory()->create([
            'role' => 'staff',
            'department' => 'Signage & Fabrication',
            'permissions' => ['jobs.view_all', 'photos.upload'],
        ]);

        $job = JobTicket::create([
            'title' => 'Neon Sign Retrofit',
            'client_name' => 'City Cafe',
            'priority' => 'urgent',
            'status' => 'in_progress',
            'assigned_to' => $staff->id,
            'created_by' => $admin->id,
        ]);

        $note = JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $staff->id,
            'content' => 'Completed initial wiring test',
            'type' => 'note',
        ]);

        // 1. Archive the staff member
        $this->actingAs($admin)->delete("/staff/{$staff->id}")->assertRedirect();
        $this->assertSoftDeleted('users', ['id' => $staff->id]);
        $this->assertTrue($staff->fresh()->trashed());

        // Past jobs and notes retain association even while archived
        $this->assertEquals($staff->id, $job->fresh()->assignedUser->id);
        $this->assertEquals($staff->id, $note->fresh()->user->id);

        // 2. Unarchive / Restore the staff member
        $response = $this->actingAs($admin)->patch("/staff/{$staff->id}/restore");
        $response->assertRedirect();

        $restoredStaff = $staff->fresh();
        $this->assertNotSoftDeleted('users', ['id' => $staff->id]);
        $this->assertFalse($restoredStaff->trashed());
        $this->assertEquals('Signage & Fabrication', $restoredStaff->department);
        $this->assertEquals(['jobs.view_all', 'photos.upload'], $restoredStaff->permissions);
        $this->assertEquals(1, $restoredStaff->assignedJobs()->count());
    }

    public function test_admin_can_filter_archived_staff_members(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $activeStaff = User::factory()->create(['role' => 'staff', 'name' => 'Active Bob']);
        $archivedStaff = User::factory()->create(['role' => 'staff', 'name' => 'Archived Alice']);
        $archivedStaff->delete();

        // Active directory listing
        $activeResponse = $this->actingAs($admin)->get('/staff');
        $activeResponse->assertStatus(200);
        $activeResponse->assertInertia(fn ($page) => $page
            ->component('Staff/Index')
            ->where('filters.archived', false)
            ->where('counts.archived', 1)
        );

        // Archived directory listing
        $archivedResponse = $this->actingAs($admin)->get('/staff?archived=true');
        $archivedResponse->assertStatus(200);
        $archivedResponse->assertInertia(fn ($page) => $page
            ->component('Staff/Index')
            ->where('filters.archived', true)
            ->has('staffMembers.data', 1)
            ->where('staffMembers.data.0.name', 'Archived Alice')
        );
    }

    public function test_admin_cannot_deactivate_themselves(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'is_active' => true]);

        $this->actingAs($admin)->patch("/staff/{$admin->id}/toggle")->assertRedirect();
        $this->assertTrue($admin->fresh()->is_active);
    }

    public function test_admin_can_delete_note_on_job(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $job = JobTicket::create([
            'title' => 'Sign Installation',
            'client_name' => 'ABC Store',
            'priority' => 'medium',
            'status' => 'pending',
            'created_by' => $admin->id,
        ]);
        $note = JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $admin->id,
            'content' => 'Note to be deleted',
            'type' => 'note',
        ]);

        $response = $this->actingAs($admin)->delete("/jobs/{$job->id}/notes/{$note->id}");
        $response->assertRedirect();
        $this->assertDatabaseMissing('job_notes', ['id' => $note->id]);
    }

    public function test_admin_can_delete_attachment_on_job(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $job = JobTicket::create([
            'title' => 'Sign Installation',
            'client_name' => 'ABC Store',
            'priority' => 'medium',
            'status' => 'pending',
            'created_by' => $admin->id,
        ]);
        $attachment = JobAttachment::create([
            'job_ticket_id' => $job->id,
            'user_id' => $admin->id,
            'file_path' => 'photos/test.jpg',
            'file_name' => 'test.jpg',
            'file_type' => 'photo',
            'file_size' => 1024,
        ]);

        $response = $this->actingAs($admin)->delete("/jobs/{$job->id}/attachments/{$attachment->id}");
        $response->assertRedirect();
        $this->assertDatabaseMissing('job_attachments', ['id' => $attachment->id]);
    }

    public function test_admin_can_update_company_operations_settings(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $response = $this->actingAs($admin)->patch('/admin/settings/company', [
            'name' => 'HS Creations Global',
            'tagline' => 'Premium Signage & Architecture',
            'email' => 'hq@hscreations.com.au',
            'phone' => '+61 2 9999 8888',
            'address' => '100 George St, Sydney NSW',
            'currency' => 'AUD ($)',
            'timezone' => 'Australia/Sydney',
        ]);

        $response->assertRedirect();
        $this->assertEquals('HS Creations Global', cache()->get('hs_company_settings')['name']);
    }

    public function test_staff_cannot_perform_admin_management_actions(): void
    {
        $staff = User::factory()->create(['role' => 'staff']);
        $otherStaff = User::factory()->create(['role' => 'staff']);

        $this->actingAs($staff)->get('/staff')->assertStatus(403);
        $this->actingAs($staff)->post('/staff', ['name' => 'Hacker'])->assertStatus(403);
        $this->actingAs($staff)->patch("/staff/{$otherStaff->id}", ['name' => 'Hacker'])->assertStatus(403);
        $this->actingAs($staff)->delete("/staff/{$otherStaff->id}")->assertStatus(403);
        $this->actingAs($staff)->patch('/admin/settings/company', ['name' => 'Hacked'])->assertStatus(403);
    }

    public function test_admin_can_allocate_department_and_tick_permissions_to_staff(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $allocatedPermissions = ['jobs.view', 'jobs.update_status', 'photos.upload', 'quotes.view'];

        $response = $this->actingAs($admin)->post('/staff', [
            'name' => 'Print Specialist',
            'email' => 'print@hscreations.com.au',
            'password' => 'StrongPassword!2026',
            'role' => 'staff',
            'department' => 'Print & Production',
            'phone' => '+61 400 123 456',
            'permissions' => $allocatedPermissions,
        ]);

        $response->assertRedirect();

        $createdUser = User::where('email', 'print@hscreations.com.au')->first();
        $this->assertNotNull($createdUser);
        $this->assertEquals('staff', $createdUser->role);
        $this->assertEquals('Print & Production', $createdUser->department);
        $this->assertEquals($allocatedPermissions, $createdUser->permissions);
        $this->assertTrue(Hash::check('StrongPassword!2026', $createdUser->password));
        $this->assertTrue($createdUser->hasPermission('photos.upload'));
        $this->assertFalse($createdUser->hasPermission('jobs.delete'));

        // Admin updates user permissions to grant additional duties
        $updatedPermissions = array_merge($allocatedPermissions, ['jobs.delete']);
        $updateResponse = $this->actingAs($admin)->patch("/staff/{$createdUser->id}", [
            'name' => 'Print Lead',
            'email' => 'print@hscreations.com.au',
            'phone' => '+61 400 123 456',
            'role' => 'staff',
            'department' => 'Print & Production',
            'permissions' => $updatedPermissions,
        ]);

        $updateResponse->assertRedirect();
        $freshUser = $createdUser->fresh();
        $this->assertEquals('Print Lead', $freshUser->name);
        $this->assertTrue($freshUser->hasPermission('jobs.delete'));
    }

    public function test_admin_always_has_all_permissions_unconditionally(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'permissions' => []]);

        $this->assertTrue($admin->hasPermission('jobs.delete'));
        $this->assertTrue($admin->hasPermission('quotes.create'));
        $this->assertTrue($admin->hasPermission('non_existent_permission_test'));
    }

    public function test_admin_can_manage_company_departments(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $newDepartments = [
            'Design & Artwork',
            'Print & Production',
            'CNC Routing & Metalwork',
            'Site Installation',
        ];

        $response = $this->actingAs($admin)->patch('/admin/settings/departments', [
            'departments' => $newDepartments,
        ]);

        $response->assertRedirect();
        $this->assertEquals($newDepartments, cache()->get('hs_company_departments'));

        // Staff cannot update departments
        $staff = User::factory()->create(['role' => 'staff']);
        $this->actingAs($staff)->patch('/admin/settings/departments', [
            'departments' => ['Hacked Dept'],
        ])->assertStatus(403);
    }
}
