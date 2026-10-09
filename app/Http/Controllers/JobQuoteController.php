<?php

namespace App\Http\Controllers;

use App\Mail\QuoteSentMail;
use App\Models\JobNote;
use App\Models\JobQuote;
use App\Models\JobQuoteEmail;
use App\Models\JobQuoteItem;
use App\Models\JobTicket;
use App\Models\WorkflowStage;
use App\Services\NotificationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

class JobQuoteController extends Controller
{
    /**
     * Store a newly created quote associated with the job.
     */
    public function store(Request $request, JobTicket $job): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->hasPermission('quotes.manage'), 403, 'You do not have permission to create quotes.');

        $validated = $request->validate([
            'title' => 'nullable|string|max:255',
            'valid_until' => 'nullable|date',
            'tax_rate' => 'nullable|numeric|min:0|max:100',
            'discount_amount' => 'nullable|numeric|min:0',
            'notes' => 'nullable|string',
            'items' => 'required|array|min:1',
            'items.*.description' => 'required|string|max:1000',
            'items.*.quantity' => 'required|numeric|min:0.01',
            'items.*.unit' => 'nullable|string|max:50',
            'items.*.unit_price' => 'required|numeric|min:0',
        ]);

        DB::transaction(function () use ($job, $user, $validated): void {
            $quote = JobQuote::create([
                'job_ticket_id' => $job->id,
                'title' => $validated['title'] ?? 'Quotation',
                'valid_until' => $validated['valid_until'] ?? now()->addDays(30),
                'tax_rate' => $validated['tax_rate'] ?? 10.00,
                'discount_amount' => $validated['discount_amount'] ?? 0.00,
                'notes' => $validated['notes'] ?? null,
                'status' => 'draft',
                'created_by' => $user->id,
            ]);

            foreach ($validated['items'] as $index => $itemData) {
                JobQuoteItem::create([
                    'job_quote_id' => $quote->id,
                    'description' => $itemData['description'],
                    'quantity' => $itemData['quantity'],
                    'unit' => $itemData['unit'] ?? 'item',
                    'unit_price' => $itemData['unit_price'],
                    'sort_order' => $index,
                ]);
            }

            $quote->recalculateTotals();

            // Record action in job history log
            JobNote::create([
                'job_ticket_id' => $job->id,
                'user_id' => $user->id,
                'content' => "Quote #{$quote->quote_number} ($".number_format($quote->grand_total, 2).") created by {$user->name}.",
                'type' => 'note',
            ]);
        });

        return redirect()->back()->with('success', 'Quote created successfully.');
    }

    /**
     * Update an existing quote.
     */
    public function update(Request $request, JobTicket $job, JobQuote $quote): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->hasPermission('quotes.manage'), 403, 'You do not have permission to edit quotes.');

        $validated = $request->validate([
            'title' => 'nullable|string|max:255',
            'valid_until' => 'nullable|date',
            'tax_rate' => 'nullable|numeric|min:0|max:100',
            'discount_amount' => 'nullable|numeric|min:0',
            'notes' => 'nullable|string',
            'status' => 'nullable|in:draft,sent,approved,changes_requested,rejected',
            'items' => 'required|array|min:1',
            'items.*.description' => 'required|string|max:1000',
            'items.*.quantity' => 'required|numeric|min:0.01',
            'items.*.unit' => 'nullable|string|max:50',
            'items.*.unit_price' => 'required|numeric|min:0',
        ]);

        DB::transaction(function () use ($job, $quote, $user, $validated): void {
            $quote->update([
                'title' => $validated['title'] ?? $quote->title,
                'valid_until' => $validated['valid_until'] ?? $quote->valid_until,
                'tax_rate' => $validated['tax_rate'] ?? $quote->tax_rate,
                'discount_amount' => $validated['discount_amount'] ?? $quote->discount_amount,
                'notes' => $validated['notes'] ?? $quote->notes,
                'status' => $validated['status'] ?? $quote->status,
            ]);

            // Replace line items
            $quote->items()->delete();
            foreach ($validated['items'] as $index => $itemData) {
                JobQuoteItem::create([
                    'job_quote_id' => $quote->id,
                    'description' => $itemData['description'],
                    'quantity' => $itemData['quantity'],
                    'unit' => $itemData['unit'] ?? 'item',
                    'unit_price' => $itemData['unit_price'],
                    'sort_order' => $index,
                ]);
            }

            $quote->recalculateTotals();

            // Record action in job history log
            JobNote::create([
                'job_ticket_id' => $job->id,
                'user_id' => $user->id,
                'content' => "Quote #{$quote->quote_number} ($".number_format($quote->grand_total, 2).") updated by {$user->name}.",
                'type' => 'note',
            ]);
        });

        return redirect()->back()->with('success', 'Quote updated successfully.');
    }

    /**
     * Send quote to customer via email with customizable body.
     */
    public function sendEmail(Request $request, JobTicket $job, JobQuote $quote): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->hasPermission('quotes.manage'), 403, 'You do not have permission to send quotes to customers.');

        $validated = $request->validate([
            'recipient_email' => 'required|email|max:255',
            'recipient_name' => 'nullable|string|max:255',
            'subject' => 'required|string|max:255',
            'message_body' => 'required|string',
        ]);

        $recipientEmail = $validated['recipient_email'];
        $recipientName = $validated['recipient_name'] ?? $job->client_name;
        $subject = $validated['subject'];
        $messageBody = $validated['message_body'];

        // Send email
        Mail::to($recipientEmail)->send(new QuoteSentMail($quote, $messageBody, $subject));

        // Create success sent email log
        JobQuoteEmail::create([
            'job_quote_id' => $quote->id,
            'sent_by' => $user->id,
            'recipient_email' => $recipientEmail,
            'recipient_name' => $recipientName,
            'subject' => $subject,
            'body_content' => $messageBody,
            'sent_at' => now(),
            'status' => 'sent',
        ]);

        // Update quote status
        $quote->update([
            'status' => 'sent',
            'sent_at' => now(),
            'sent_by' => $user->id,
        ]);

        // Advance job workflow stage to "Quote Sent" if available
        $quoteSentStage = WorkflowStage::where('slug', 'quote-sent')->first();
        if ($quoteSentStage && $job->current_stage_id !== $quoteSentStage->id) {
            $job->transitionToStage($quoteSentStage, $user->id, "Quote #{$quote->quote_number} sent via email to {$recipientEmail}.");
        }

        // Record in job history log
        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $user->id,
            'content' => "Quote #{$quote->quote_number} ($".number_format($quote->grand_total, 2).") sent via email to {$recipientEmail} by {$user->name}.",
            'type' => 'note',
        ]);

        return redirect()->back()->with('success', "Quote #{$quote->quote_number} successfully emailed to {$recipientEmail}.");
    }

    /**
     * Admin handles / manually approves the quote.
     */
    public function adminApprove(Request $request, JobTicket $job, JobQuote $quote): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user->hasPermission('quotes.approve'), 403, 'You do not have permission to approve quotes.');

        $validated = $request->validate([
            'approved_by_name' => 'nullable|string|max:255',
            'notes' => 'nullable|string|max:1000',
        ]);

        $approvedByName = $validated['approved_by_name'] ?? ($job->client_name ?: 'Customer Authorization');
        $approvalNote = $validated['notes'] ?? 'Approved via direct authorization / admin confirmation.';

        $quote->update([
            'status' => 'approved',
            'approved_at' => now(),
            'approved_by_name' => $approvedByName,
            'client_notes' => $approvalNote,
        ]);

        // Advance job workflow stage to "Quote Approved" if available
        $quoteApprovedStage = WorkflowStage::where('slug', 'quote-approved')->first();
        if ($quoteApprovedStage && $job->current_stage_id !== $quoteApprovedStage->id) {
            $job->transitionToStage($quoteApprovedStage, $user->id, "Quote #{$quote->quote_number} marked as APPROVED by {$user->name} on behalf of {$approvedByName}.");
        }

        // Record in job history log
        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $user->id,
            'content' => "Quote #{$quote->quote_number} marked as APPROVED by {$user->name} on behalf of {$approvedByName}.".(empty($validated['notes']) ? '' : " Note: {$validated['notes']}"),
            'type' => 'status_change',
        ]);

        // Dispatch real-time in-app notification to all admins and assigned staff (excluding acting admin)
        NotificationService::notifyQuoteApproved($job, $approvedByName, $user);

        return redirect()->back()->with('success', "Quote #{$quote->quote_number} is now marked as Approved.");
    }

    /**
     * Remove / soft-delete the quote.
     */
    public function destroy(JobTicket $job, JobQuote $quote): RedirectResponse
    {
        $user = request()->user();
        abort_unless($user->isAdmin() || $user->hasPermission('quotes.manage'), 403, 'You do not have permission to delete quotes.');

        $quoteNumber = $quote->quote_number;

        $quote->delete();

        // Record in job history log
        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $user->id,
            'content' => "Quote #{$quoteNumber} deleted by {$user->name}.",
            'type' => 'note',
        ]);

        return redirect()->back()->with('success', "Quote #{$quoteNumber} removed successfully.");
    }
}
