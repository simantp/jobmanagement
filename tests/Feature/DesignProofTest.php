<?php

namespace Tests\Feature;

use App\Mail\DesignProofStatusAdminMail;
use App\Mail\JobStageUpdatedMail;
use App\Models\JobDesignProof;
use App\Models\JobDesignProofFile;
use App\Models\JobNote;
use App\Models\JobTicket;
use App\Models\User;
use App\Models\WorkflowStage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class DesignProofTest extends TestCase
{
    use RefreshDatabase;

    protected User $admin;

    protected User $staff;

    protected JobTicket $job;

    protected WorkflowStage $stageSent;

    protected WorkflowStage $stageRevision;

    protected WorkflowStage $stageApproved;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('public');
        Mail::fake();

        $this->admin = User::factory()->create([
            'role' => 'admin',
            'is_active' => true,
        ]);

        $this->staff = User::factory()->create([
            'role' => 'staff',
            'is_active' => true,
        ]);

        $this->job = JobTicket::create([
            'title' => 'Neon Sign Fabrication',
            'client_name' => 'Metro Diner',
            'client_email' => 'contact@metrodiner.com.au',
            'client_phone' => '0412345678',
            'location' => '42 Pitt St, Sydney',
            'priority' => 'high',
            'status' => 'pending',
            'created_by' => $this->admin->id,
        ]);

        $this->stageSent = WorkflowStage::firstOrCreate(
            ['slug' => 'design-sent-for-approval'],
            ['name' => 'Design Sent for Approval', 'color' => '#8B5CF6', 'sort_order' => 70, 'is_active' => true]
        );

        $this->stageRevision = WorkflowStage::firstOrCreate(
            ['slug' => 'design-revision-required'],
            ['name' => 'Design Revision Required', 'color' => '#F59E0B', 'sort_order' => 80, 'is_active' => true]
        );

        $this->stageApproved = WorkflowStage::firstOrCreate(
            ['slug' => 'design-approved'],
            ['name' => 'Design Approved', 'color' => '#10B981', 'sort_order' => 90, 'is_active' => true]
        );
    }

    public function test_updating_stage_to_design_sent_with_files_creates_proof_and_files(): void
    {
        $mockup1 = UploadedFile::fake()->create('diner_neon_front.png', 500, 'image/png');
        $specPdf = UploadedFile::fake()->create('dimensions_specs.pdf', 500, 'application/pdf');

        $response = $this->actingAs($this->admin)->patch(route('jobs.update-stage', $this->job), [
            'stage_id' => $this->stageSent->id,
            'confirmed' => true,
            'confirmed_by_name' => 'Admin User',
            'send_email' => true,
            'recipient_email' => 'contact@metrodiner.com.au',
            'email_subject' => 'Design Proof Ready for Approval',
            'email_body' => 'Please find attached the design mockups for your approval.',
            'design_title' => 'Initial Neon Front Mockups & Dimensions',
            'design_files' => [$mockup1, $specPdf],
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        $this->assertDatabaseHas('job_design_proofs', [
            'job_ticket_id' => $this->job->id,
            'title' => 'Initial Neon Front Mockups & Dimensions',
            'status' => 'sent',
            'created_by' => $this->admin->id,
        ]);

        $proof = JobDesignProof::where('job_ticket_id', $this->job->id)->first();
        $this->assertNotNull($proof);
        $this->assertCount(2, $proof->files);

        $this->assertDatabaseHas('job_design_proof_files', [
            'job_design_proof_id' => $proof->id,
            'file_name' => 'diner_neon_front.png',
        ]);

        $this->assertDatabaseHas('job_design_proof_files', [
            'job_design_proof_id' => $proof->id,
            'file_name' => 'dimensions_specs.pdf',
        ]);

        // Email was queued/sent
        Mail::assertSent(JobStageUpdatedMail::class, function ($mail) use ($proof) {
            return $mail->hasTo('contact@metrodiner.com.au')
                && $mail->designProof !== null
                && $mail->designProof->id === $proof->id;
        });

        // Stage email log logged as design_proof
        $this->assertDatabaseHas('job_stage_emails', [
            'job_ticket_id' => $this->job->id,
            'email_type' => 'design_proof',
            'recipient_email' => 'contact@metrodiner.com.au',
        ]);
    }

    public function test_customer_can_view_public_design_proof_portal(): void
    {
        $proof = JobDesignProof::create([
            'job_ticket_id' => $this->job->id,
            'title' => 'V1 Concept',
            'version' => 1,
            'status' => 'sent',
            'notes' => 'Please review colors carefully.',
            'created_by' => $this->admin->id,
        ]);

        $file = JobDesignProofFile::create([
            'job_design_proof_id' => $proof->id,
            'file_name' => 'concept.png',
            'file_path' => 'design_proofs/'.$this->job->id.'/concept.png',
            'file_size' => 102400,
            'mime_type' => 'image/png',
        ]);

        $response = $this->get(route('design-proofs.public.show', $proof->public_token));

        $response->assertOk();
        $response->assertInertia(fn ($page) => $page->component('DesignProofs/PublicView')
            ->has('proof')
            ->where('proof.id', $proof->id)
            ->where('proof.title', 'V1 Concept')
        );
    }

    public function test_customer_can_approve_design_proof_and_advances_stage(): void
    {
        $proof = JobDesignProof::create([
            'job_ticket_id' => $this->job->id,
            'title' => 'Final Layout',
            'version' => 1,
            'status' => 'sent',
            'created_by' => $this->admin->id,
        ]);

        $response = $this->post(route('design-proofs.public.approve', $proof->public_token), [
            'name' => 'John Doe (Owner)',
            'notes' => 'Colors and layout look fantastic! Approved to proceed with fabrication.',
            'accept_terms' => true,
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        $proof->refresh();
        $this->assertEquals('approved', $proof->status);
        $this->assertNotNull($proof->approved_at);
        $this->assertEquals('John Doe (Owner)', $proof->approved_by_name);

        // Job stage advanced to design-approved
        $this->job->refresh();
        $this->assertEquals($this->stageApproved->id, $this->job->current_stage_id);

        // JobNote logged
        $this->assertDatabaseHas('job_notes', [
            'job_ticket_id' => $this->job->id,
            'type' => 'status_change',
        ]);

        // Admin notification email sent
        Mail::assertSent(DesignProofStatusAdminMail::class, function ($mail) use ($proof) {
            return $mail->proof->id === $proof->id && $mail->actionType === 'approved';
        });
    }

    public function test_customer_can_request_changes_and_advances_stage(): void
    {
        $proof = JobDesignProof::create([
            'job_ticket_id' => $this->job->id,
            'title' => 'Initial Concept',
            'version' => 1,
            'status' => 'sent',
            'created_by' => $this->admin->id,
        ]);

        $response = $this->post(route('design-proofs.public.changes', $proof->public_token), [
            'name' => 'Jane Smith',
            'feedback' => 'Please adjust the acrylic edge color to deep navy and increase letter height by 5cm.',
        ]);

        $response->assertRedirect();
        $response->assertSessionHas('success');

        $proof->refresh();
        $this->assertEquals('changes_requested', $proof->status);
        $this->assertStringContainsString('increase letter height by 5cm', $proof->client_notes);

        // Job stage advanced to design-revision-required
        $this->job->refresh();
        $this->assertEquals($this->stageRevision->id, $this->job->current_stage_id);

        // Admin notification email sent
        Mail::assertSent(DesignProofStatusAdminMail::class, function ($mail) use ($proof) {
            return $mail->proof->id === $proof->id && $mail->actionType === 'changes_requested';
        });
    }

    public function test_admin_can_manually_approve_proof_via_admin_action(): void
    {
        $proof = JobDesignProof::create([
            'job_ticket_id' => $this->job->id,
            'title' => 'Phone Verbal Approval Proof',
            'version' => 1,
            'status' => 'sent',
            'created_by' => $this->staff->id,
        ]);

        $response = $this->actingAs($this->admin)->patch(
            route('jobs.design-proofs.admin-approve', [$this->job, $proof]),
            [
                'approved_by_name' => 'Client approved via telephone call with manager',
                'notes' => 'Customer confirmed 100% dimensions match on-site measurements.',
            ]
        );

        $response->assertRedirect();
        $response->assertSessionHas('success');

        $proof->refresh();
        $this->assertEquals('approved', $proof->status);
        $this->assertNotNull($proof->approved_at);

        $this->job->refresh();
        $this->assertEquals($this->stageApproved->id, $this->job->current_stage_id);
    }

    public function test_customer_can_download_design_file_from_proof(): void
    {
        $proof = JobDesignProof::create([
            'job_ticket_id' => $this->job->id,
            'title' => 'Downloadable Proof',
            'version' => 1,
            'status' => 'sent',
            'created_by' => $this->admin->id,
        ]);

        Storage::disk('public')->put("design_proofs/{$this->job->id}/sample_proof.pdf", 'fake-pdf-content');

        $file = JobDesignProofFile::create([
            'job_design_proof_id' => $proof->id,
            'file_name' => 'sample_proof.pdf',
            'file_path' => "design_proofs/{$this->job->id}/sample_proof.pdf",
            'file_size' => 16,
            'mime_type' => 'application/pdf',
        ]);

        $response = $this->get(route('design-proofs.public.download', [
            'token' => $proof->public_token,
            'fileId' => $file->id,
        ]));

        $response->assertOk();
    }
}
