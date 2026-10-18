<?php

namespace Tests\Feature;

use App\Models\JobDesignProof;
use App\Models\JobDesignProofFile;
use App\Models\JobTicket;
use App\Models\Team;
use App\Models\User;
use App\Models\WorkflowStage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class DesignAssignmentTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected User $designerA;

    protected User $designerB;

    protected User $otherStaff;

    protected Team $designTeam;

    protected WorkflowStage $designStage;

    protected JobTicket $job;

    protected function setUp(): void
    {
        parent::setUp();

        $this->admin = User::factory()->create([
            'role' => 'admin',
            'is_active' => true,
        ]);

        $this->designerA = User::factory()->create([
            'name' => 'Designer Alice',
            'role' => 'staff',
            'is_active' => true,
        ]);

        $this->designerB = User::factory()->create([
            'name' => 'Designer Bob',
            'role' => 'staff',
            'is_active' => true,
        ]);

        $this->otherStaff = User::factory()->create([
            'name' => 'Other Staff',
            'role' => 'staff',
            'is_active' => true,
        ]);

        $this->designTeam = Team::create([
            'name' => 'Creative Graphics Team',
            'type' => 'task_specific',
            'leader_id' => $this->designerA->id,
            'is_active' => true,
        ]);
        $this->designTeam->members()->attach([$this->designerA->id, $this->designerB->id]);

        $this->designStage = WorkflowStage::firstOrCreate(
            ['slug' => 'in-design-desk'],
            [
                'name' => 'In Design Desk',
                'color' => '#8B5CF6',
                'sort_order' => 60,
                'is_active' => true,
            ]
        );

        $this->job = JobTicket::create([
            'title' => 'Custom 3D Acrylic Lettering',
            'service_type' => 'Acrylic Signage',
            'description' => 'Fabricate extruded illuminated sign',
            'client_name' => 'Design Studio Co',
            'client_email' => 'client@designstudio.test',
            'status' => 'in_progress',
            'created_by' => $this->admin->id,
            'job_number' => 'JOB-09991',
        ]);
    }

    public function test_can_assign_single_staff_during_in_design_desk_stage_change(): void
    {
        $response = $this->actingAs($this->admin)->patch(route('jobs.update-stage', $this->job), [
            'stage_id' => $this->designStage->id,
            'confirmed' => true,
            'confirmed_by_name' => $this->admin->name,
            'design_assigned_type' => 'staff',
            'design_staff_id' => $this->designerA->id,
            'design_instructions' => 'Please create 3 vector mockups with gold trim.',
        ]);

        $response->assertRedirect();
        $this->job->refresh();

        $this->assertEquals('staff', $this->job->design_assigned_type);
        $this->assertEquals($this->designerA->id, $this->job->design_claimed_by);
        $this->assertNotNull($this->job->design_claimed_at);
        $this->assertEquals('Please create 3 vector mockups with gold trim.', $this->job->design_instructions);
        $this->assertEquals($this->designerA->id, $this->job->designClaimedByUser->id);

        // Designer received notification
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $this->designerA->id,
            'type' => 'design_assigned',
        ]);
    }

    public function test_can_assign_group_of_designers_and_notify_members(): void
    {
        $response = $this->actingAs($this->admin)->patch(route('jobs.update-stage', $this->job), [
            'stage_id' => $this->designStage->id,
            'confirmed' => true,
            'confirmed_by_name' => $this->admin->name,
            'design_assigned_type' => 'group',
            'design_staff_ids' => [$this->designerA->id, $this->designerB->id],
            'design_instructions' => 'Group pool: first available designer claim this task.',
        ]);

        $response->assertRedirect();
        $this->job->refresh();

        $this->assertEquals('group', $this->job->design_assigned_type);
        $this->assertNull($this->job->design_claimed_by);
        $this->assertNull($this->job->design_claimed_at);
        $this->assertEquals([$this->designerA->id, $this->designerB->id], $this->job->design_staff_ids);

        // Both designers received pool notifications
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $this->designerA->id,
            'type' => 'design_assigned',
        ]);
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $this->designerB->id,
            'type' => 'design_assigned',
        ]);
        // Unselected staff did not
        $this->assertDatabaseMissing('app_notifications', [
            'user_id' => $this->otherStaff->id,
            'type' => 'design_assigned',
        ]);
    }

    public function test_staff_dashboard_shows_claimable_design_task(): void
    {
        $this->job->update([
            'current_stage_id' => $this->designStage->id,
            'design_assigned_type' => 'group',
            'design_staff_ids' => [$this->designerA->id, $this->designerB->id],
            'design_assigned_at' => now(),
            'design_assigned_by' => $this->admin->id,
        ]);

        // Designer A dashboard shows the claimable job
        $response = $this->actingAs($this->designerA)->get(route('dashboard'));
        $response->assertOk();
        $response->assertInertia(fn ($page) => $page
            ->component('Dashboard/StaffDashboard')
            ->where('stats.claimable_design', 1)
            ->has('claimableDesignJobs', 1)
        );

        // Other unassigned staff dashboard has 0 claimable jobs
        $responseOther = $this->actingAs($this->otherStaff)->get(route('dashboard'));
        $responseOther->assertOk();
        $responseOther->assertInertia(fn ($page) => $page
            ->component('Dashboard/StaffDashboard')
            ->where('stats.claimable_design', 0)
            ->has('claimableDesignJobs', 0)
        );
    }

    public function test_first_designer_claims_task_and_second_is_blocked_atomically(): void
    {
        $this->job->update([
            'current_stage_id' => $this->designStage->id,
            'design_assigned_type' => 'group',
            'design_staff_ids' => [$this->designerA->id, $this->designerB->id],
            'design_assigned_at' => now(),
            'design_assigned_by' => $this->admin->id,
        ]);

        // Designer A claims
        $claimResponseA = $this->actingAs($this->designerA)->post(route('jobs.claim-design', $this->job));
        $claimResponseA->assertRedirect();
        $claimResponseA->assertSessionHas('success');

        $this->job->refresh();
        $this->assertEquals($this->designerA->id, $this->job->design_claimed_by);
        $this->assertNotNull($this->job->design_claimed_at);

        // Designer B attempts to claim the same job - must be blocked with error and claimer's name
        $claimResponseB = $this->actingAs($this->designerB)->post(route('jobs.claim-design', $this->job));
        $claimResponseB->assertRedirect();
        $claimResponseB->assertSessionHas('error');
        $this->assertStringContainsString('Designer Alice', session('error'));

        // Admin received claim notification
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $this->admin->id,
            'type' => 'design_claimed',
        ]);
    }

    public function test_unauthorized_user_cannot_claim_design_task(): void
    {
        $this->job->update([
            'current_stage_id' => $this->designStage->id,
            'design_assigned_type' => 'group',
            'design_staff_ids' => [$this->designerA->id, $this->designerB->id],
            'design_assigned_at' => now(),
            'design_assigned_by' => $this->admin->id,
        ]);

        $response = $this->actingAs($this->otherStaff)->post(route('jobs.claim-design', $this->job));
        $response->assertRedirect();
        $response->assertSessionHas('error', 'You are not assigned or authorized to claim this design task.');

        $this->job->refresh();
        $this->assertNull($this->job->design_claimed_by);
    }

    public function test_assigned_designer_can_advance_to_design_completed_and_upload_files(): void
    {
        Storage::fake('public');

        $completedStage = WorkflowStage::firstOrCreate(
            ['slug' => 'design-completed'],
            [
                'name' => 'Design Completed',
                'color' => '#0D9488',
                'sort_order' => 65,
                'is_active' => true,
            ]
        );

        $this->job->update([
            'current_stage_id' => $this->designStage->id,
            'design_assigned_type' => 'staff',
            'design_claimed_by' => $this->designerA->id,
            'design_claimed_at' => now(),
        ]);

        $pdfFile = UploadedFile::fake()->create('signage-blueprint.pdf', 1500, 'application/pdf');
        $pngFile = UploadedFile::fake()->create('signage-preview.png', 800, 'image/png');
        $jpgFile = UploadedFile::fake()->create('material-render.jpg', 1024, 'image/jpeg');

        $response = $this->actingAs($this->designerA)->patch(route('jobs.update-stage', $this->job), [
            'stage_id' => $completedStage->id,
            'confirmed' => true,
            'confirmed_by_name' => $this->designerA->name,
            'design_title' => 'Final Approved Vectors & Specs - V1',
            'transition_notes' => 'Finished extruded vector blueprints and high-res mockups.',
            'design_files' => [$pdfFile, $pngFile, $jpgFile],
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        $this->job->refresh();
        $this->assertEquals($completedStage->id, $this->job->current_stage_id);

        // Verify stage history record in job_stage_histories
        $this->assertDatabaseHas('job_stage_histories', [
            'job_ticket_id' => $this->job->id,
            'workflow_stage_id' => $completedStage->id,
            'user_id' => $this->designerA->id,
        ]);

        // Verify design proof record
        $proof = JobDesignProof::where('job_ticket_id', $this->job->id)->first();
        $this->assertNotNull($proof);
        $this->assertEquals('Final Approved Vectors & Specs - V1', $proof->title);
        $this->assertEquals($this->designerA->id, $proof->created_by);

        // Verify proof files (1 PDF and 2 Images)
        $files = JobDesignProofFile::where('job_design_proof_id', $proof->id)->get();
        $this->assertCount(3, $files);

        $pdfProofFile = $files->firstWhere('file_name', 'signage-blueprint.pdf');
        $this->assertNotNull($pdfProofFile);
        $this->assertFalse((bool) $pdfProofFile->is_image);
        $this->assertTrue($pdfProofFile->is_pdf);

        $pngProofFile = $files->firstWhere('file_name', 'signage-preview.png');
        $this->assertNotNull($pngProofFile);
        $this->assertTrue((bool) $pngProofFile->is_image);

        // Verify attachments created for reference
        $this->assertDatabaseHas('job_attachments', [
            'job_ticket_id' => $this->job->id,
            'file_name' => 'signage-blueprint.pdf',
        ]);

        // Verify notification sent to admin
        $this->assertDatabaseHas('app_notifications', [
            'user_id' => $this->admin->id,
            'type' => 'design_completed',
        ]);
    }

    public function test_unauthorized_user_cannot_advance_design_completed_without_permission(): void
    {
        $completedStage = WorkflowStage::firstOrCreate(
            ['slug' => 'design-completed'],
            [
                'name' => 'Design Completed',
                'color' => '#0D9488',
                'sort_order' => 65,
                'is_active' => true,
            ]
        );

        $unauthorizedStaff = User::factory()->create([
            'role' => 'staff',
            'permissions' => [], // Has no workflow.change_stage permission
            'is_active' => true,
        ]);

        $this->job->update([
            'current_stage_id' => $this->designStage->id,
            'design_assigned_type' => 'staff',
            'design_claimed_by' => $this->designerA->id,
            'design_claimed_at' => now(),
        ]);

        // unauthorizedStaff is neither admin nor the assigned designer and lacks workflow.change_stage
        $response = $this->actingAs($unauthorizedStaff)->patch(route('jobs.update-stage', $this->job), [
            'stage_id' => $completedStage->id,
            'confirmed' => true,
            'confirmed_by_name' => $unauthorizedStaff->name,
        ]);

        $response->assertForbidden();
    }

    public function test_advancing_to_design_sent_for_approval_copies_existing_designer_files(): void
    {
        Storage::fake('public');

        $completedStage = WorkflowStage::firstOrCreate(
            ['slug' => 'design-completed'],
            [
                'name' => 'Design Completed',
                'color' => '#0D9488',
                'sort_order' => 65,
                'is_active' => true,
            ]
        );

        $sentStage = WorkflowStage::firstOrCreate(
            ['slug' => 'design-sent-for-approval'],
            [
                'name' => 'Design Sent For Approval',
                'color' => '#8B5CF6',
                'sort_order' => 70,
                'is_active' => true,
            ]
        );

        // Simulate existing design proof uploaded by designer
        $proof = JobDesignProof::create([
            'job_ticket_id' => $this->job->id,
            'proof_number' => 'DP-V1',
            'version' => 1,
            'title' => 'Initial Designer Artwork',
            'status' => 'pending',
            'public_token' => 'token-test-1234',
            'sent_at' => now(),
            'sent_by' => $this->designerA->id,
            'created_by' => $this->designerA->id,
        ]);

        $file1 = $proof->files()->create([
            'file_path' => 'design_proofs/test1.pdf',
            'file_name' => 'sign_drawing.pdf',
            'file_type' => 'application/pdf',
            'file_size' => 102400,
        ]);

        $file2 = $proof->files()->create([
            'file_path' => 'design_proofs/test2.png',
            'file_name' => 'fascia_render.png',
            'file_type' => 'image/png',
            'file_size' => 204800,
        ]);

        // Advance to design-sent-for-approval with existing_design_file_ids passed
        $response = $this->actingAs($this->admin)->patch(route('jobs.update-stage', $this->job), [
            'stage_id' => $sentStage->id,
            'confirmed' => true,
            'confirmed_by_name' => $this->admin->name,
            'existing_design_file_ids' => [$file1->id, $file2->id],
        ]);

        $response->assertRedirect();

        // A new proof should exist for the sent stage containing the copied files
        $latestProof = JobDesignProof::where('job_ticket_id', $this->job->id)->latest('id')->first();
        $this->assertNotNull($latestProof);
        $this->assertEquals(2, $latestProof->files()->count());
        $this->assertTrue($latestProof->files()->where('file_name', 'sign_drawing.pdf')->exists());
        $this->assertTrue($latestProof->files()->where('file_name', 'fascia_render.png')->exists());
    }
}
