<?php

namespace App\Http\Controllers;

use App\Mail\JobTrackingClientMail;
use App\Models\JobNote;
use App\Models\JobStageEmail;
use App\Models\JobTicket;
use App\Models\User;
use App\Models\WorkflowStage;
use App\Services\NotificationService;
use App\Services\TravelTimeService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Inertia\Inertia;
use Inertia\Response;

class LeadController extends Controller
{
    /**
     * Display a listing of inbound unconfirmed leads.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();
        $filters = $request->only(['search', 'priority', 'stage_id', 'days_filter', 'sort_by', 'sort_dir', 'scope', 'archived']);

        $query = JobTicket::query()
            ->where('status', 'lead')
            ->with(['assignedUser:id,name,email,department', 'creator:id,name', 'attachments', 'currentStage']);

        // Scope filtering
        if ($request->input('scope') === 'mine' || ($user->isStaff() && $request->input('scope') !== 'all')) {
            $query->where('assigned_to', $user->id);
        }

        if (isset($filters['archived']) && in_array($filters['archived'], ['1', 'true', 'archived'], true)) {
            $query->onlyTrashed();
        } elseif (isset($filters['archived']) && $filters['archived'] === 'all') {
            $query->withTrashed();
        }

        if (! empty($filters['search'])) {
            $search = '%'.$filters['search'].'%';
            $query->where(function ($q) use ($search): void {
                $q->where('client_name', 'like', $search)
                    ->orWhere('contact_person', 'like', $search)
                    ->orWhere('client_phone', 'like', $search)
                    ->orWhere('service_type', 'like', $search)
                    ->orWhere('location', 'like', $search)
                    ->orWhere('description', 'like', $search)
                    ->orWhere('job_number', 'like', $search);
            });
        }

        if (! empty($filters['priority']) && $filters['priority'] !== 'all') {
            $query->where('priority', $filters['priority']);
        }

        if (! empty($filters['stage_id']) && $filters['stage_id'] !== 'all') {
            $query->where('current_stage_id', $filters['stage_id']);
        }

        if (! empty($filters['days_filter']) && $filters['days_filter'] !== 'all') {
            if ($filters['days_filter'] === 'today') {
                $query->whereDate('job_tickets.created_at', '>=', now()->subDay());
            } elseif ($filters['days_filter'] === 'week') {
                $query->whereDate('job_tickets.created_at', '>=', now()->subDays(7));
            } elseif ($filters['days_filter'] === 'month') {
                $query->whereDate('job_tickets.created_at', '>=', now()->subDays(30));
            }
        }

        $sortBy = $filters['sort_by'] ?? 'created_at';
        $sortDir = strtolower($filters['sort_dir'] ?? 'desc') === 'asc' ? 'asc' : 'desc';

        if ($sortBy === 'priority') {
            $query->orderByRaw("CASE 
                WHEN priority = 'urgent' THEN 1 
                WHEN priority = 'high' THEN 2 
                WHEN priority = 'medium' THEN 3 
                WHEN priority = 'low' THEN 4 
                ELSE 5 END {$sortDir}");
        } elseif ($sortBy === 'client_name') {
            $query->orderBy('client_name', $sortDir);
        } elseif ($sortBy === 'title') {
            $query->orderBy('title', $sortDir);
        } elseif ($sortBy === 'stage') {
            $query->leftJoin('workflow_stages', 'job_tickets.current_stage_id', '=', 'workflow_stages.id')
                ->orderBy('workflow_stages.sort_order', $sortDir)
                ->select('job_tickets.*');
        } else {
            $query->orderBy('job_tickets.created_at', $sortDir);
        }

        $leads = $query->paginate(15)->withQueryString();

        $activeCountQuery = JobTicket::where('status', 'lead');
        $archivedCountQuery = JobTicket::onlyTrashed()->where('status', 'lead');

        if ($request->input('scope') === 'mine' || ($user->isStaff() && $request->input('scope') !== 'all')) {
            $activeCountQuery->where('assigned_to', $user->id);
            $archivedCountQuery->where('assigned_to', $user->id);
        }

        $activeLeadsCount = $activeCountQuery->count();
        $archivedLeadsCount = $archivedCountQuery->count();

        $staffMembers = User::where('is_active', true)
            ->select('id', 'name', 'email', 'role', 'department')
            ->orderBy('name')
            ->get();

        $workflowStages = WorkflowStage::active()->get();

        return Inertia::render('Leads/Index', [
            'leads' => $leads,
            'leadsCount' => $leads->total(),
            'activeLeadsCount' => $activeLeadsCount,
            'archivedLeadsCount' => $archivedLeadsCount,
            'filters' => $filters,
            'scope' => $request->input('scope', $user->isAdmin() ? 'all' : 'mine'),
            'staffMembers' => $staffMembers,
            'workflowStages' => $workflowStages,
        ]);
    }

    /**
     * Display the specified lead details section with timeline and side updates.
     */
    public function show(JobTicket $job): Response
    {
        $job->load([
            'assignedUser:id,name,email,department',
            'creator:id,name',
            'attachments',
            'currentStage',
            'notes' => function ($q): void {
                $q->with(['user:id,name,email,role,avatar', 'attachments'])->latest();
            },
        ]);

        $staffMembers = User::where('is_active', true)
            ->select('id', 'name', 'email', 'role', 'department')
            ->orderBy('name')
            ->get();

        $workflowStages = WorkflowStage::query()
            ->where('is_active', true)
            ->orderBy('sort_order', 'asc')
            ->get();

        return Inertia::render('Leads/Show', [
            'lead' => $job,
            'staffMembers' => $staffMembers,
            'workflowStages' => $workflowStages,
            'officeAddress' => TravelTimeService::getOfficeAddress(),
        ]);
    }

    /**
     * Convert an unconfirmed lead into a confirmed job order.
     */
    public function convert(Request $request, JobTicket $job): RedirectResponse
    {
        abort_unless($request->user()->hasPermission('leads.manage') || $request->user()->hasPermission('jobs.create'), 403, 'You do not have permission to convert leads.');

        $validated = $request->validate([
            'confirmed_title' => 'nullable|string|max:255',
            'status' => 'nullable|in:pending,in_progress',
            'assigned_to' => 'nullable|exists:users,id',
            'estimated_hours' => 'nullable|numeric|min:0|max:999.99',
            'due_date' => 'nullable|date',
            'notes' => 'nullable|string|max:2000',
            'send_email' => 'nullable|boolean',
            'client_email' => 'nullable|required_if:send_email,true|email|max:255',
            'email_custom_message' => 'nullable|string|max:2000',
        ]);

        $status = $validated['status'] ?? 'pending';

        $updates = [
            'status' => $status,
        ];

        if (! empty($validated['confirmed_title'])) {
            $updates['title'] = $validated['confirmed_title'];
        }

        if (array_key_exists('assigned_to', $validated)) {
            $updates['assigned_to'] = $validated['assigned_to'];
        }

        if (! empty($validated['estimated_hours'])) {
            $updates['estimated_hours'] = $validated['estimated_hours'];
        }

        if (! empty($validated['due_date'])) {
            $updates['due_date'] = $validated['due_date'];
        }

        if (! empty($validated['client_email'])) {
            $updates['client_email'] = $validated['client_email'];
        }

        $job->update($updates);

        $trackingToken = $job->ensureTrackingToken();
        $trackingUrl = route('jobs.public.tracking', $trackingToken);

        $emailSent = false;
        $emailError = null;
        if (! empty($validated['send_email']) && ! empty($validated['client_email'])) {
            $clientEmail = $validated['client_email'];
            $clientName = $job->contact_person ?: $job->client_name;
            $emailSubject = "Your Job Order is Confirmed - {$job->job_number} | HS Creations";
            $customMsg = $validated['email_custom_message'] ?? null;

            $emailBody = "Dear {$clientName},\n\nYour job order #{$job->job_number} (\"{$job->title}\") has been confirmed and registered in our system.\n\nLive Customer Tracking:\n{$trackingUrl}\n\nYou can use this link to view live job status, production progress, and milestones. This link will be deactivated once the job has been completed.";
            if (! empty($customMsg)) {
                $emailBody .= "\n\nAdditional Message from our team:\n{$customMsg}";
            }
            $emailBody .= "\n\nBest regards,\n{$request->user()->name}\nHS Creations Team";

            try {
                Mail::to($clientEmail)->send(
                    new JobTrackingClientMail(
                        job: $job,
                        trackingUrl: $trackingUrl,
                        customMessage: $customMsg
                    )
                );
                $emailSent = true;

                JobStageEmail::create([
                    'job_ticket_id' => $job->id,
                    'workflow_stage_id' => $job->current_stage_id ?: WorkflowStage::defaultStage()?->id,
                    'email_type' => 'order_confirmation',
                    'sent_by' => $request->user()->id,
                    'recipient_email' => $clientEmail,
                    'recipient_name' => $clientName,
                    'subject' => $emailSubject,
                    'body_content' => $emailBody,
                    'sent_at' => now(),
                    'status' => 'sent',
                ]);
            } catch (\Throwable $e) {
                $emailError = $e->getMessage();
                Log::error("Failed to send job tracking email to {$clientEmail}: ".$e->getMessage());
            }
        }

        $noteContent = "Lead converted to confirmed job order by {$request->user()->name}. Status set to '{$status}'.";
        if (! empty($validated['notes'])) {
            $noteContent .= "\nConfirmation notes: ".$validated['notes'];
        }
        if ($emailSent) {
            $noteContent .= "\nLive tracking & order confirmation email sent to client ({$validated['client_email']}). Tracking link: {$trackingUrl}";
        }

        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $request->user()->id,
            'content' => $noteContent,
            'type' => 'status_change',
        ]);

        NotificationService::notifyLeadConverted($job, $request->user());

        if (! empty($validated['assigned_to']) && $validated['assigned_to'] !== $request->user()->id) {
            $assignee = User::find($validated['assigned_to']);
            if ($assignee) {
                NotificationService::notifyJobAssigned($job, $assignee, $request->user());
            }
        }

        $successMsg = "Lead {$job->job_number} converted to confirmed job order!";
        if ($emailSent) {
            $successMsg .= " Live tracking link emailed to client ({$validated['client_email']}).";

            return redirect()->back()->with('success', $successMsg);
        }

        if ($emailError) {
            return redirect()->back()
                ->with('success', $successMsg)
                ->with('warning', "Job order confirmed, but confirmation email could not be sent to {$validated['client_email']}: {$emailError}");
        }

        return redirect()->back()->with('success', $successMsg);
    }

    /**
     * Archive the specified lead in storage (soft delete).
     * All history, attachments, and notes remain intact.
     */
    public function archive(Request $request, JobTicket $job): RedirectResponse
    {
        abort_unless($request->user()->isAdmin() || $request->user()->hasPermission('jobs.archive'), 403, 'Only administrators and authorized personnel can archive leads.');

        $jobNumber = $job->job_number;

        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $request->user()->id,
            'content' => "Lead {$jobNumber} was archived by {$request->user()->name}.",
            'type' => 'status_change',
        ]);

        $job->delete();

        return redirect()->route('leads.index')->with('success', "Lead {$jobNumber} archived successfully.");
    }

    /**
     * Restore / unarchive a previously archived lead.
     */
    public function restore(Request $request, JobTicket $job): RedirectResponse
    {
        abort_unless($request->user()->isAdmin() || $request->user()->hasPermission('jobs.archive'), 403, 'Only administrators and authorized personnel can unarchive leads.');

        $job->restore();

        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $request->user()->id,
            'content' => "Lead {$job->job_number} was unarchived and restored by {$request->user()->name}.",
            'type' => 'status_change',
        ]);

        return redirect()->back()->with('success', "Lead {$job->job_number} unarchived successfully.");
    }

    /**
     * Update the assigned staff member for an unconfirmed lead.
     */
    public function assign(Request $request, JobTicket $job): RedirectResponse
    {
        abort_unless(
            $request->user()->isAdmin() || $request->user()->hasPermission('jobs.edit_schedule'),
            403,
            'You do not have permission to assign or change staff assignments.'
        );

        $validated = $request->validate([
            'assigned_to' => 'nullable|exists:users,id',
        ]);

        $oldAssignee = $job->assignedUser;
        $oldName = $oldAssignee ? $oldAssignee->name : 'Unassigned';

        $newAssigneeId = ! empty($validated['assigned_to']) ? (int) $validated['assigned_to'] : null;

        if ($job->assigned_to !== $newAssigneeId) {
            $job->assigned_to = $newAssigneeId;
            $job->save();

            $job->load('assignedUser');
            $newName = $job->assignedUser ? $job->assignedUser->name : 'Unassigned';

            JobNote::create([
                'job_ticket_id' => $job->id,
                'user_id' => $request->user()->id,
                'content' => "Assigned staff changed from '{$oldName}' to '{$newName}' by {$request->user()->name}.",
                'type' => 'status_change',
            ]);

            if ($newAssigneeId && $newAssigneeId !== $request->user()->id) {
                if ($job->assignedUser) {
                    NotificationService::notifyJobAssigned($job, $job->assignedUser, $request->user());
                }
            }

            return redirect()->back()->with('success', "Assigned staff updated to '{$newName}'.");
        }

        return redirect()->back()->with('info', 'Assigned staff remained unchanged.');
    }

    /**
     * Update lead details (e.g. assigned staff, client info, scope, priority).
     */
    public function update(Request $request, JobTicket $job): RedirectResponse
    {
        abort_unless($request->user()->isAdmin() || $request->user()->hasPermission('leads.manage') || $request->user()->hasPermission('jobs.edit'), 403, 'You do not have permission to edit leads.');

        $validated = $request->validate([
            'assigned_to' => 'nullable|exists:users,id',
            'title' => 'nullable|string|max:255',
            'client_name' => 'nullable|string|max:255',
            'contact_person' => 'nullable|string|max:255',
            'client_phone' => 'nullable|string|max:50',
            'client_email' => 'nullable|email|max:255',
            'location' => 'nullable|string|max:255',
            'service_type' => 'nullable|string|max:255',
            'priority' => 'nullable|in:low,medium,high,urgent',
            'description' => 'nullable|string',
        ]);

        $oldAssigneeId = $job->assigned_to;
        $oldAssignee = $job->assignedUser;
        $oldName = $oldAssignee ? $oldAssignee->name : 'Unassigned';

        $job->update(array_filter($validated, fn ($val) => $val !== null));

        if (array_key_exists('assigned_to', $validated) && $validated['assigned_to'] != $oldAssigneeId) {
            $job->load('assignedUser');
            $newName = $job->assignedUser ? $job->assignedUser->name : 'Unassigned';

            JobNote::create([
                'job_ticket_id' => $job->id,
                'user_id' => $request->user()->id,
                'content' => "Assigned staff updated to '{$newName}' by {$request->user()->name}.",
                'type' => 'status_change',
            ]);

            if (! empty($validated['assigned_to']) && $validated['assigned_to'] != $request->user()->id) {
                if ($job->assignedUser) {
                    NotificationService::notifyJobAssigned($job, $job->assignedUser, $request->user());
                }
            }
        }

        return redirect()->back()->with('success', 'Lead details updated successfully.');
    }
}
