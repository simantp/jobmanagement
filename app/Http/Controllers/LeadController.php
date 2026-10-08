<?php

namespace App\Http\Controllers;

use App\Models\JobNote;
use App\Models\JobTicket;
use App\Models\User;
use App\Models\WorkflowStage;
use App\Services\NotificationService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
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
            'status' => 'required|in:pending,in_progress',
            'assigned_to' => 'nullable|exists:users,id',
            'estimated_hours' => 'nullable|numeric|min:0|max:999.99',
            'due_date' => 'nullable|date',
            'notes' => 'nullable|string|max:2000',
        ]);

        $updates = [
            'status' => $validated['status'],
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

        $job->update($updates);

        $noteContent = "Lead converted to confirmed job order by {$request->user()->name}. Status set to '{$validated['status']}'.";
        if (! empty($validated['notes'])) {
            $noteContent .= "\nConfirmation notes: ".$validated['notes'];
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

        return redirect()->back()->with('success', "Lead {$job->job_number} converted to confirmed job order!");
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
}
