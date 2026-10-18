<?php

namespace App\Http\Controllers;

use App\Mail\ClientInquiryAdminMail;
use App\Models\JobNote;
use App\Models\JobTicket;
use App\Models\User;
use App\Services\NotificationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class PublicJobTrackingController extends Controller
{
    /**
     * Display live public job tracking dashboard for the client (no login required).
     */
    public function show(string $token): Response
    {
        $job = JobTicket::where('tracking_token', $token)
            ->with([
                'currentStage',
                'assignedUser:id,name,department',
                'team:id,name,color',
            ])
            ->firstOrFail();

        $isCompleted = in_array($job->status, ['completed', 'cancelled'], true);

        return Inertia::render('Jobs/PublicTracking', [
            'job' => $job,
            'isCompleted' => $isCompleted,
        ]);
    }

    /**
     * Process customer inquiry question from the tracking portal and notify administrators.
     */
    public function sendInquiry(Request $request, string $token): RedirectResponse
    {
        $job = JobTicket::where('tracking_token', $token)->firstOrFail();

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|email|max:255',
            'phone' => 'nullable|string|max:50',
            'subject' => 'nullable|string|max:255',
            'message' => 'required|string|min:3|max:3000',
        ]);

        $authorId = $job->assigned_to ?: ($job->created_by ?: User::where('role', 'admin')->value('id'));

        $phoneText = ! empty($validated['phone']) ? " [Phone: {$validated['phone']}]" : '';
        $subjectText = ! empty($validated['subject']) ? "Subject: {$validated['subject']}\n" : '';

        // Record customer inquiry in job activity timeline with customer identity
        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $authorId,
            'author_name' => $validated['name'],
            'author_role' => 'Customer',
            'type' => 'customer_inquiry',
            'content' => "Customer Inquiry from {$validated['name']} ({$validated['email']}){$phoneText}:\n{$subjectText}{$validated['message']}",
        ]);

        // Dispatch in-app notification to administrators and assigned personnel
        $snippet = Str::limit($validated['message'], 100);
        NotificationService::notifyJobEvent(
            job: $job,
            actor: null,
            type: 'client_inquiry',
            title: "Customer Question on Job #{$job->job_number}",
            message: "{$validated['name']} ({$validated['email']}) asked: \"{$snippet}\"",
            actionUrl: "/jobs/{$job->id}",
            data: [
                'job_number' => $job->job_number,
                'client_name' => $job->client_name,
                'customer_name' => $validated['name'],
                'customer_email' => $validated['email'],
                'subject' => $validated['subject'] ?? null,
            ]
        );

        // Dispatch notification email to administrators
        $adminEmails = User::where('role', 'admin')
            ->where('is_active', true)
            ->pluck('email')
            ->filter()
            ->all();

        if (empty($adminEmails)) {
            $adminEmails = [config('mail.from.address', 'admin@hscreations.com.au')];
        }

        try {
            Mail::to($adminEmails)->send(new ClientInquiryAdminMail(
                job: $job,
                clientName: $validated['name'],
                clientEmail: $validated['email'],
                clientPhone: $validated['phone'] ?? null,
                inquirySubject: $validated['subject'] ?? "Inquiry regarding Job #{$job->job_number}",
                inquiryMessage: $validated['message']
            ));
        } catch (\Throwable $e) {
            report($e);
        }

        return redirect()->back()->with('success', 'Your question has been sent! Our team will review your inquiry and get back to you shortly.');
    }
}
