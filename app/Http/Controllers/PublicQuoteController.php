<?php

namespace App\Http\Controllers;

use App\Mail\QuoteApprovedAdminMail;
use App\Models\JobNote;
use App\Models\JobQuote;
use App\Models\User;
use App\Models\WorkflowStage;
use App\Services\NotificationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Inertia\Inertia;
use Inertia\Response;

class PublicQuoteController extends Controller
{
    /**
     * Display public quote preview for customer.
     */
    public function show(string $token): Response
    {
        $quote = JobQuote::where('public_token', $token)
            ->with(['jobTicket.currentStage', 'items'])
            ->firstOrFail();

        return Inertia::render('Quotes/PublicView', [
            'quote' => $quote,
            'job' => $quote->jobTicket,
        ]);
    }

    /**
     * Customer approves quote online.
     */
    public function approve(Request $request, string $token): RedirectResponse
    {
        $quote = JobQuote::where('public_token', $token)
            ->with(['jobTicket', 'items'])
            ->firstOrFail();

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'nullable|email|max:255',
            'notes' => 'nullable|string|max:2000',
            'accept_terms' => 'required|accepted',
        ]);

        $job = $quote->jobTicket;
        $systemUser = User::where('role', 'admin')->first() ?? User::first();
        $userId = $quote->created_by ?? ($systemUser?->id ?? 1);

        $quote->update([
            'status' => 'approved',
            'approved_at' => now(),
            'approved_by_name' => $validated['name'],
            'approved_by_email' => $validated['email'] ?? $job->client_email,
            'client_notes' => $validated['notes'] ?? null,
        ]);

        // Advance job workflow stage to "Quote Approved" if stage exists
        $quoteApprovedStage = WorkflowStage::where('slug', 'quote-approved')->first();
        if ($quoteApprovedStage && $job->current_stage_id !== $quoteApprovedStage->id) {
            $job->transitionToStage($quoteApprovedStage, $userId, "Quote #{$quote->quote_number} was APPROVED online by customer: {$validated['name']}.");
        }

        // Record in job history log
        $clientNoteText = ! empty($validated['notes']) ? " Note: '{$validated['notes']}'" : '';
        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $userId,
            'author_name' => $validated['name'],
            'author_role' => 'Customer',
            'content' => "Quote #{$quote->quote_number} ($".number_format($quote->grand_total, 2).") was APPROVED online by customer: {$validated['name']}.{$clientNoteText}",
            'type' => 'status_change',
        ]);

        // Dispatch real-time in-app notification to admin and assigned staff
        NotificationService::notifyQuoteApproved($job, $validated['name']);

        // Send Quote Approval notification email to admin
        $adminEmails = User::where('role', 'admin')->pluck('email')->filter()->all();
        if (empty($adminEmails)) {
            $adminEmails = [config('mail.from.address', 'admin@hscreations.com.au')];
        }

        try {
            Mail::to($adminEmails)->send(new QuoteApprovedAdminMail(
                $quote,
                'approved',
                $validated['name'],
                $validated['notes'] ?? null
            ));
        } catch (\Throwable $e) {
            report($e);
        }

        return redirect()->back()->with('success', 'Quotation approved successfully! Our operations team has been notified and will proceed with your order.');
    }

    /**
     * Customer asks for changes or adds comments/questions.
     */
    public function requestChanges(Request $request, string $token): RedirectResponse
    {
        $quote = JobQuote::where('public_token', $token)
            ->with(['jobTicket', 'items'])
            ->firstOrFail();

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'nullable|email|max:255',
            'feedback' => 'required|string|max:2000',
        ]);

        $job = $quote->jobTicket;
        $systemUser = User::where('role', 'admin')->first() ?? User::first();
        $userId = $quote->created_by ?? ($systemUser?->id ?? 1);

        $quote->update([
            'status' => 'changes_requested',
            'client_notes' => $validated['feedback'],
        ]);

        // Record in job history log
        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $userId,
            'author_name' => $validated['name'],
            'author_role' => 'Customer',
            'content' => "Customer {$validated['name']} requested changes / sent feedback on Quote #{$quote->quote_number}: '{$validated['feedback']}'.",
            'type' => 'note',
        ]);

        // Dispatch real-time in-app notification to admin and assigned staff
        NotificationService::notifyQuoteChangesRequested($job, $validated['name'], $validated['feedback']);

        // Send notification email to admin
        $adminEmails = User::where('role', 'admin')->pluck('email')->filter()->all();
        if (empty($adminEmails)) {
            $adminEmails = [config('mail.from.address', 'admin@hscreations.com.au')];
        }

        try {
            Mail::to($adminEmails)->send(new QuoteApprovedAdminMail(
                $quote,
                'changes_requested',
                $validated['name'],
                $validated['feedback']
            ));
        } catch (\Throwable $e) {
            report($e);
        }

        return redirect()->back()->with('success', 'Your feedback and request have been sent to our team. We will review and contact you shortly.');
    }
}
