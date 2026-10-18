<?php

namespace App\Http\Controllers;

use App\Mail\DesignProofStatusAdminMail;
use App\Models\JobDesignProof;
use App\Models\JobNote;
use App\Models\JobTicket;
use App\Models\User;
use App\Models\WorkflowStage;
use App\Services\NotificationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PublicDesignProofController extends Controller
{
    /**
     * Display public design proof portal for customer.
     */
    public function show(string $token): Response
    {
        $proof = JobDesignProof::where('public_token', $token)
            ->with(['jobTicket.currentStage', 'files', 'creator:id,name', 'sender:id,name'])
            ->firstOrFail();

        $job = $proof->jobTicket ?? new JobTicket([
            'title' => 'Design Proof',
            'job_number' => 'DP-REF',
            'client_name' => 'Valued Client',
        ]);

        return Inertia::render('DesignProofs/PublicView', [
            'proof' => $proof,
            'job' => $job,
        ]);
    }

    /**
     * Customer approves design proof online.
     */
    public function approve(Request $request, string $token): RedirectResponse
    {
        $proof = JobDesignProof::where('public_token', $token)
            ->with(['jobTicket', 'files'])
            ->firstOrFail();

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'nullable|email|max:255',
            'notes' => 'nullable|string|max:2000',
            'accept_terms' => 'required|accepted',
        ]);

        $job = $proof->jobTicket;
        $systemUser = User::where('role', 'admin')->first() ?? User::first();
        $userId = $proof->created_by ?? ($systemUser?->id ?? 1);

        $proof->update([
            'status' => 'approved',
            'approved_at' => now(),
            'approved_by_name' => $validated['name'],
            'approved_by_email' => $validated['email'] ?? $job->client_email,
            'client_notes' => $validated['notes'] ?? null,
        ]);

        // Advance job workflow stage to "Design Approved" if stage exists
        $designApprovedStage = WorkflowStage::where('slug', 'design-approved')->first();
        if ($designApprovedStage && $job->current_stage_id !== $designApprovedStage->id) {
            $job->transitionToStage($designApprovedStage, $userId, "Design Proof #{$proof->proof_number} was approved online by customer: {$validated['name']}.");
        }

        // Record in job history log
        $clientNoteText = ! empty($validated['notes']) ? " Note: '{$validated['notes']}'" : '';
        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $userId,
            'author_name' => $validated['name'],
            'author_role' => 'Customer',
            'content' => "Design Proof #{$proof->proof_number} was APPROVED online by customer: {$validated['name']}.{$clientNoteText}",
            'type' => 'status_change',
        ]);

        // Dispatch real-time in-app notification to admin and assigned staff
        NotificationService::notifyDesignApproved($job, $validated['name'], $proof->proof_number);

        // Send notification email to admins
        $adminEmails = User::where('role', 'admin')->pluck('email')->filter()->all();
        if (empty($adminEmails)) {
            $adminEmails = [config('mail.from.address', 'admin@hscreations.com.au')];
        }

        try {
            Mail::to($adminEmails)->send(new DesignProofStatusAdminMail(
                $proof,
                'approved',
                $validated['name'],
                $validated['notes'] ?? null
            ));
        } catch (\Throwable $e) {
            report($e);
        }

        return redirect()->back()->with('success', 'Design proof approved successfully! Our production and operations team has been notified.');
    }

    /**
     * Customer requests changes / revisions on the design proof.
     */
    public function requestChanges(Request $request, string $token): RedirectResponse
    {
        $proof = JobDesignProof::where('public_token', $token)
            ->with(['jobTicket', 'files'])
            ->firstOrFail();

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'nullable|email|max:255',
            'feedback' => 'required|string|max:3000',
        ]);

        $job = $proof->jobTicket;
        $systemUser = User::where('role', 'admin')->first() ?? User::first();
        $userId = $proof->created_by ?? ($systemUser?->id ?? 1);

        $proof->update([
            'status' => 'changes_requested',
            'client_notes' => $validated['feedback'],
        ]);

        // Advance job workflow stage to "Design Revision Required" if stage exists
        $revisionStage = WorkflowStage::where('slug', 'design-revision-required')->first();
        if ($revisionStage && $job->current_stage_id !== $revisionStage->id) {
            $job->transitionToStage($revisionStage, $userId, "Customer {$validated['name']} requested design revisions on Proof #{$proof->proof_number}.");
        }

        // Record in job history log
        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $userId,
            'author_name' => $validated['name'],
            'author_role' => 'Customer',
            'content' => "Customer {$validated['name']} requested changes on Design Proof #{$proof->proof_number}: '{$validated['feedback']}'.",
            'type' => 'note',
        ]);

        // Dispatch real-time in-app notification to admin and assigned staff
        NotificationService::notifyDesignChangesRequested($job, $validated['name'], $validated['feedback'], $proof->proof_number);

        // Send notification email to admin
        $adminEmails = User::where('role', 'admin')->pluck('email')->filter()->all();
        if (empty($adminEmails)) {
            $adminEmails = [config('mail.from.address', 'admin@hscreations.com.au')];
        }

        try {
            Mail::to($adminEmails)->send(new DesignProofStatusAdminMail(
                $proof,
                'changes_requested',
                $validated['name'],
                $validated['feedback']
            ));
        } catch (\Throwable $e) {
            report($e);
        }

        return redirect()->back()->with('success', 'Your feedback and revision requests have been sent to our design desk. We will review and prepare updated proofs.');
    }

    /**
     * Download a design proof file directly.
     */
    public function downloadFile(string $token, int $fileId): StreamedResponse
    {
        $proof = JobDesignProof::where('public_token', $token)->firstOrFail();
        $file = $proof->files()->findOrFail($fileId);

        abort_unless(Storage::disk('public')->exists($file->file_path), 404, 'File not found on server.');

        return Storage::disk('public')->download($file->file_path, $file->file_name);
    }

    /**
     * Admin or staff manually approves the design proof (phone or direct authorization).
     */
    public function adminApprove(Request $request, JobTicket $job, JobDesignProof $proof): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->isAdmin() || $user->hasPermission('workflow.change_stage'), 403, 'You do not have permission to approve designs.');

        $validated = $request->validate([
            'approved_by_name' => 'nullable|string|max:255',
            'notes' => 'nullable|string|max:1000',
        ]);

        $approvedByName = $validated['approved_by_name'] ?? ($job->client_name ?: 'Customer Authorization');
        $approvalNote = $validated['notes'] ?? 'Approved via direct client authorization.';

        $proof->update([
            'status' => 'approved',
            'approved_at' => now(),
            'approved_by_name' => $approvedByName,
            'client_notes' => $approvalNote,
        ]);

        // Advance job workflow stage to "Design Approved" if available
        $designApprovedStage = WorkflowStage::where('slug', 'design-approved')->first();
        if ($designApprovedStage && $job->current_stage_id !== $designApprovedStage->id) {
            $job->update(['current_stage_id' => $designApprovedStage->id]);
        }

        // Record in job history log
        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $user->id,
            'content' => "Design Proof #{$proof->proof_number} marked as APPROVED by {$user->name} on behalf of {$approvedByName}.".(empty($validated['notes']) ? '' : " Note: {$validated['notes']}"),
            'type' => 'status_change',
        ]);

        NotificationService::notifyDesignApproved($job, $approvedByName, $proof->proof_number, $user);

        return redirect()->back()->with('success', "Design Proof #{$proof->proof_number} is now marked as Approved.");
    }
}
