<?php

namespace App\Http\Controllers;

use App\Mail\JobStageUpdatedMail;
use App\Models\Client;
use App\Models\JobAttachment;
use App\Models\JobDesignProof;
use App\Models\JobDesignProofFile;
use App\Models\JobMeasurementLog;
use App\Models\JobNote;
use App\Models\JobSmsLog;
use App\Models\JobStageEmail;
use App\Models\JobTicket;
use App\Models\Team;
use App\Models\User;
use App\Models\WorkflowStage;
use App\Services\MediaStorageService;
use App\Services\NotificationService;
use App\Services\SmsBroadcastService;
use App\Services\TravelTimeService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class JobTicketController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();
        $filters = $request->only(['search', 'status', 'priority', 'assigned_to', 'stage_id', 'team_id', 'days_filter', 'sort_by', 'sort_dir', 'view_mode', 'archived', 'tab']);

        $completedStage = WorkflowStage::where('slug', 'job-completed')->orWhere('name', 'Job Completed')->first();
        $completedStageId = $completedStage?->id;

        // Determine active tab: 'active', 'completed', or 'archived'
        $currentTab = 'active';
        if ($request->has('archived') && in_array($request->input('archived'), ['1', 'true', 'archived'], true)) {
            $currentTab = 'archived';
        } elseif ($request->input('tab') === 'archived') {
            $currentTab = 'archived';
        } elseif ($request->input('tab') === 'completed' || $request->input('status') === 'completed') {
            $currentTab = 'completed';
        } elseif (! $request->has('tab') && $request->filled('stage_id') && $completedStageId && (int) $request->input('stage_id') === (int) $completedStageId) {
            $currentTab = 'completed';
        }

        $query = JobTicket::query()
            ->with(['assignedUser:id,name,email,department', 'creator:id,name', 'attachments', 'currentStage', 'team:id,name,type,specialty,color']);

        // Exclude unconfirmed leads from the Jobs view
        $query->where('status', '!=', 'lead');

        // Scoping by tab
        if ($currentTab === 'archived') {
            $query->onlyTrashed();
        } elseif ($currentTab === 'completed') {
            $query->where(function ($q) use ($completedStageId): void {
                $q->where('status', 'completed');
                if ($completedStageId) {
                    $q->orWhere('current_stage_id', $completedStageId);
                }
            });
        } else {
            // Default: 'active' tab -> only active / non-completed jobs
            $query->where('status', '!=', 'completed')
                ->where('status', '!=', 'cancelled')
                ->where(function ($q) use ($completedStageId): void {
                    if ($completedStageId) {
                        $q->where('current_stage_id', '!=', $completedStageId)
                            ->orWhereNull('current_stage_id');
                    }
                });
        }

        // If staff and request specifies 'my_jobs', filter by current user
        if ($request->input('scope') === 'mine' || ($user->isStaff() && $request->input('scope') !== 'all')) {
            $query->where('assigned_to', $user->id);
        }

        $queryFilters = $filters;
        if ($currentTab !== 'archived') {
            unset($queryFilters['archived']);
        }
        if ($currentTab === 'completed') {
            unset($queryFilters['status']);
        }

        $query->filter($queryFilters);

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

        $jobs = $query->paginate(12)->withQueryString();

        // Base scope for counting
        $baseScope = function ($q) use ($user, $request): void {
            if ($request->input('scope') === 'mine' || ($user->isStaff() && $request->input('scope') !== 'all')) {
                $q->where('assigned_to', $user->id);
            }
        };

        // 1. Active jobs count (not lead, not completed, not archived)
        $activeCountQuery = JobTicket::where('status', '!=', 'lead')
            ->where('status', '!=', 'completed')
            ->where('status', '!=', 'cancelled')
            ->where(function ($q) use ($completedStageId): void {
                if ($completedStageId) {
                    $q->where('current_stage_id', '!=', $completedStageId)
                        ->orWhereNull('current_stage_id');
                }
            });
        $baseScope($activeCountQuery);
        $activeJobsCount = $activeCountQuery->count();

        // 2. Completed jobs count (not lead, completed, not archived)
        $completedCountQuery = JobTicket::where('status', '!=', 'lead')
            ->where(function ($q) use ($completedStageId): void {
                $q->where('status', 'completed');
                if ($completedStageId) {
                    $q->orWhere('current_stage_id', $completedStageId);
                }
            });
        $baseScope($completedCountQuery);
        $completedJobsCount = $completedCountQuery->count();

        // 3. Archived jobs count (onlyTrashed, not lead)
        $archivedCountQuery = JobTicket::onlyTrashed()->where('status', '!=', 'lead');
        $baseScope($archivedCountQuery);
        $archivedJobsCount = $archivedCountQuery->count();

        $staffMembers = User::where('is_active', true)
            ->select('id', 'name', 'email', 'role', 'department')
            ->orderBy('name')
            ->get();

        $workflowStages = WorkflowStage::query()
            ->where('is_active', true)
            ->orWhereHas('jobs', function ($q): void {
                $q->where('status', '!=', 'lead')
                    ->where('status', '!=', 'cancelled');
            })
            ->orderBy('sort_order', 'asc')
            ->get();
        $teams = Team::where('is_active', true)->with(['leader:id,name', 'members:id,name'])->get(['id', 'name', 'type', 'specialty', 'color', 'leader_id']);

        return Inertia::render('Jobs/Index', [
            'jobs' => $jobs,
            'filters' => array_merge($filters, ['tab' => $currentTab]),
            'currentTab' => $currentTab,
            'scope' => $request->input('scope', $user->isAdmin() ? 'all' : 'mine'),
            'activeJobsCount' => $activeJobsCount,
            'completedJobsCount' => $completedJobsCount,
            'archivedJobsCount' => $archivedJobsCount,
            'staffMembers' => $staffMembers,
            'workflowStages' => $workflowStages,
            'teams' => $teams,
        ]);
    }

    /**
     * Store a newly created lead/job in storage.
     * Both Admin and Staff can create leads/jobs.
     */
    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'client_id' => 'nullable|exists:clients,id',
            'title' => 'nullable|string|max:255',
            'service_type' => 'nullable|string|max:255',
            'description' => 'nullable|string',
            'client_name' => 'required|string|max:255',
            'contact_person' => 'nullable|string|max:255',
            'client_phone' => 'nullable|string|max:50',
            'client_email' => 'nullable|email|max:255',
            'location' => 'nullable|string|max:255',
            'priority' => 'required|in:low,medium,high,urgent',
            'status' => 'required|in:lead,pending,in_progress,completed,on_hold,cancelled',
            'assigned_to' => 'nullable|exists:users,id',
            'team_id' => 'nullable|exists:teams,id',
            'due_date' => 'nullable|date',
            'estimated_hours' => 'nullable|numeric|min:0|max:999.99',
            'initial_note' => 'nullable|string|max:2000',
            'photos.*' => 'nullable|image|max:12288', // Up to 12MB per photo
            'photo_captions' => 'nullable|array',
            'photo_captions.*' => 'nullable|string|max:255',
        ]);

        $isLead = ($validated['status'] === 'lead');
        if ($isLead) {
            abort_unless($user->hasPermission('leads.manage') || $user->hasPermission('jobs.create'), 403, 'You do not have permission to capture leads.');
        } else {
            abort_unless($user->hasPermission('jobs.create'), 403, 'You do not have permission to create jobs.');
        }

        $serviceName = ! empty($validated['service_type']) ? $validated['service_type'] : 'New Lead';
        $validated['title'] = ! empty($validated['title']) ? $validated['title'] : "{$serviceName} - {$validated['client_name']}";
        $validated['created_by'] = $user->id;
        $validated['estimated_hours'] = $validated['estimated_hours'] ?? 0;

        // If staff created it and didn't select an assignee, default to self or leave unassigned
        if ($user->isStaff() && empty($validated['assigned_to']) && $request->boolean('assign_to_self')) {
            $validated['assigned_to'] = $user->id;
        }

        // Auto-associate or create client record
        if (! empty($validated['client_id'])) {
            $client = Client::find($validated['client_id']);
            if ($client) {
                $validated['client_id'] = $client->id;
                // If existing client record is missing contact details, update from this lead/job
                $clientUpdates = [];
                if (empty($client->phone) && ! empty($validated['client_phone'])) {
                    $clientUpdates['phone'] = $validated['client_phone'];
                }
                if (empty($client->email) && ! empty($validated['client_email'])) {
                    $clientUpdates['email'] = $validated['client_email'];
                }
                if (empty($client->contact_person) && ! empty($validated['contact_person'])) {
                    $clientUpdates['contact_person'] = $validated['contact_person'];
                }
                if (empty($client->address) && ! empty($validated['location'])) {
                    $clientUpdates['address'] = $validated['location'];
                }
                if (! empty($clientUpdates)) {
                    $client->update($clientUpdates);
                }
            }
        } elseif (! empty($validated['client_name'])) {
            $client = Client::firstOrCreate(
                ['name' => $validated['client_name']],
                [
                    'company_name' => $validated['client_name'],
                    'contact_person' => $validated['contact_person'] ?? null,
                    'email' => $validated['client_email'] ?? null,
                    'phone' => $validated['client_phone'] ?? null,
                    'address' => $validated['location'] ?? null,
                    'is_active' => true,
                ]
            );
            $validated['client_id'] = $client->id;
        }

        $ticket = JobTicket::create($validated);

        // Initial system note
        $noteContent = ! empty($validated['initial_note'])
            ? $validated['initial_note']
            : ($ticket->status === 'lead' ? "Lead captured on site by {$user->name}." : "Job created by {$user->name}.");

        $initialNote = JobNote::create([
            'job_ticket_id' => $ticket->id,
            'user_id' => $user->id,
            'content' => $noteContent,
            'type' => 'note',
        ]);

        // Handle uploaded photos from mobile camera or gallery
        if ($request->hasFile('photos')) {
            $photoCaptions = $request->input('photo_captions', []);
            foreach ($request->file('photos') as $photoIndex => $photoFile) {
                if ($photoFile->isValid()) {
                    $customCaption = ! empty($photoCaptions[$photoIndex]) ? trim((string) $photoCaptions[$photoIndex]) : null;
                    $fallbackCaption = $isLead ? 'Initial lead photo / site snapshot' : 'Job photo / site snapshot';
                    $path = MediaStorageService::storePublicFile($photoFile, 'job_photos');
                    JobAttachment::create([
                        'job_ticket_id' => $ticket->id,
                        'job_note_id' => $initialNote->id,
                        'user_id' => $user->id,
                        'file_path' => $path,
                        'file_name' => $photoFile->getClientOriginalName(),
                        'file_type' => 'photo',
                        'file_size' => $photoFile->getSize(),
                        'caption' => $customCaption ?: $fallbackCaption,
                    ]);
                }
            }
        }

        if ($ticket->assigned_to && $ticket->assigned_to !== $user->id) {
            $assignedStaff = User::find($ticket->assigned_to);
            if ($assignedStaff) {
                NotificationService::notifyJobAssigned($ticket, $assignedStaff, $user);
            }
        }

        $typeLabel = $ticket->status === 'lead' ? 'Lead' : 'Job';

        return redirect()->back()->with('success', "{$typeLabel} {$ticket->job_number} created successfully!");
    }

    /**
     * Display the specified resource with full timeline, photos, and notes.
     */
    public function show(JobTicket $job): Response|RedirectResponse
    {
        if ($job->status === 'lead') {
            return redirect()->route('leads.show', $job);
        }

        $job->load([
            'assignedUser:id,name,email,department,phone,avatar',
            'team.leader:id,name,email,department,avatar',
            'team.members:id,name,email,department,avatar',
            'measurementTeam.leader:id,name,email,department,avatar',
            'measurementTeam.members:id,name,email,department,avatar',
            'measurementAssignedBy:id,name,email,avatar',
            'designTeam.leader:id,name,email,department,avatar',
            'designTeam.members:id,name,email,department,avatar',
            'designAssignedBy:id,name,email,avatar',
            'designClaimedBy:id,name,email,department,avatar',
            'designClaimedByUser:id,name,email,department,avatar',
            'installationTeam.leader:id,name,email,department,avatar',
            'installationTeam.members:id,name,email,department,avatar',
            'installationAssignedBy:id,name,email,avatar',
            'installationClaimedBy:id,name,email,department,avatar',
            'installationClaimedByUser:id,name,email,department,avatar',
            'installationCalledBy:id,name,email,department,avatar',
            'installationApprovedBy:id,name,email,department,avatar',
            'creator:id,name,email,role',
            'attachments.user:id,name',
            'currentStage',
            'materials.creator:id,name',
            'quotes' => function ($query): void {
                $query->with(['items', 'emails.sender:id,name,email', 'creator:id,name,email', 'sender:id,name,email'])->latest();
            },
            'designProofs' => function ($query): void {
                $query->with(['files', 'creator:id,name,email', 'sender:id,name,email'])->latest();
            },
            'measurementLogs' => function ($query): void {
                $query->with(['staff:id,name,email,avatar', 'user:id,name'])->latest();
            },
            'stageEmails' => function ($query): void {
                $query->with(['workflowStage', 'sender:id,name,email'])->latest();
            },
            'stageHistories' => function ($query): void {
                $query->with(['stage', 'user:id,name,email,role'])->orderBy('entered_at', 'asc');
            },
            'notes' => function ($query): void {
                $query->with(['user:id,name,email,role,avatar', 'attachments'])->latest();
            },
        ]);

        $staffMembers = User::where('is_active', true)
            ->select('id', 'name', 'email', 'role', 'department', 'avatar', 'phone')
            ->orderBy('name')
            ->get();

        $workflowStages = WorkflowStage::active()->get();
        $teams = Team::where('is_active', true)->with(['leader:id,name,avatar,department', 'members:id,name,avatar,department'])->get();

        return Inertia::render('Jobs/Show', [
            'job' => $job,
            'staffMembers' => $staffMembers,
            'workflowStages' => $workflowStages,
            'teams' => $teams,
            'officeAddress' => TravelTimeService::getOfficeAddress(),
        ]);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, JobTicket $job): RedirectResponse
    {
        $user = $request->user();

        // Staff validation
        if ($user->isStaff()) {
            abort_unless($user->hasPermission('jobs.edit'), 403, 'You do not have permission to edit jobs.');

            // Check if attempting to modify Assignment, Schedule, or Budget fields
            $scheduleFields = ['assigned_to', 'team_id', 'due_date', 'estimated_hours'];
            $attemptedScheduleChanges = false;
            foreach ($scheduleFields as $field) {
                if ($request->has($field) && $request->input($field) != $job->{$field}) {
                    $attemptedScheduleChanges = true;
                    break;
                }
            }

            if ($attemptedScheduleChanges && ! $user->hasPermission('jobs.edit_schedule')) {
                abort(403, 'You do not have permission to edit the Assignment, Schedule & Budget section.');
            }
        }

        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'service_type' => 'nullable|string|max:255',
            'description' => 'nullable|string',
            'client_name' => 'required|string|max:255',
            'contact_person' => 'nullable|string|max:255',
            'client_email' => 'nullable|email|max:255',
            'client_phone' => 'nullable|string|max:50',
            'location' => 'nullable|string|max:255',
            'priority' => 'required|in:low,medium,high,urgent',
            'status' => 'required|in:lead,pending,in_progress,completed,on_hold,cancelled',
            'assigned_to' => 'nullable|exists:users,id',
            'team_id' => 'nullable|exists:teams,id',
            'due_date' => 'nullable|date',
            'estimated_hours' => 'nullable|numeric|min:0|max:999.99',
            'actual_hours' => 'nullable|numeric|min:0|max:999.99',
        ]);

        // If user does not have jobs.edit_schedule, prevent altering schedule attributes
        if ($user->isStaff() && ! $user->hasPermission('jobs.edit_schedule')) {
            unset($validated['assigned_to'], $validated['team_id'], $validated['due_date'], $validated['estimated_hours']);
        }

        $statusChanged = $validated['status'] !== $job->status;
        $oldStatus = $job->status;

        $job->update($validated);

        if ($statusChanged) {
            JobNote::create([
                'job_ticket_id' => $job->id,
                'user_id' => $user->id,
                'content' => "Status updated to '{$validated['status']}'.",
                'type' => 'status_change',
            ]);
        }

        return redirect()->back()->with('success', 'Job details updated successfully.');
    }

    /**
     * Quick status update endpoint.
     */
    public function updateStatus(Request $request, JobTicket $job): RedirectResponse
    {
        if ($request->user()->isStaff()) {
            abort_unless($request->user()->hasPermission('jobs.edit') || $request->user()->hasPermission('workflow.change_stage'), 403, 'You do not have permission to change job status.');
        }

        $validated = $request->validate([
            'status' => 'required|in:lead,pending,in_progress,completed,on_hold,cancelled',
        ]);

        $oldStatus = $job->status;
        $job->update(['status' => $validated['status']]);

        // Sync workflow stage when status is marked completed
        if ($validated['status'] === 'completed') {
            $completedStage = WorkflowStage::where('slug', 'job-completed')->orWhere('name', 'Job Completed')->first();
            if ($completedStage && $job->current_stage_id !== $completedStage->id) {
                $job->transitionToStage($completedStage, $request->user()->id, 'Quick marked as completed.');
            }
        }

        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $request->user()->id,
            'content' => "Status changed from '{$oldStatus}' to '{$validated['status']}' by {$request->user()->name}.",
            'type' => 'status_change',
        ]);

        if ($oldStatus !== $validated['status']) {
            NotificationService::notifyStatusChanged($job, $request->user(), $oldStatus, $validated['status']);
        }

        return redirect()->back()->with('success', "Status changed to {$validated['status']}!");
    }

    /**
     * Update the workflow stage of a job or lead.
     */
    public function updateStage(Request $request, JobTicket $job): RedirectResponse
    {
        $user = $request->user();
        $isAssignedDesigner = ($job->design_claimed_by === $user->id);
        abort_unless($user->hasPermission('workflow.change_stage') || $isAssignedDesigner, 403, 'You do not have permission to advance workflow stages.');

        $validated = $request->validate([
            'stage_id' => 'required|exists:workflow_stages,id',
            'notes' => 'nullable|string|max:1000',
            'confirmed' => 'required|accepted',
            'confirmed_by_name' => 'required|string|max:255',
            'send_email' => 'nullable|boolean',
            'recipient_email' => 'nullable|required_if:send_email,true|email|max:255',
            'recipient_name' => 'nullable|string|max:255',
            'email_subject' => 'nullable|required_if:send_email,true|string|max:255',
            'email_body' => 'nullable|required_if:send_email,true|string',
            'design_title' => 'nullable|string|max:255',
            'design_files' => 'nullable|array',
            'design_files.*' => 'file|mimes:pdf,jpg,jpeg,png|max:35840',
            'existing_design_file_ids' => 'nullable|array',
            'existing_design_file_ids.*' => 'integer|exists:job_design_proof_files,id',
            'measurement_hours' => 'nullable|numeric|min:0.01|max:999.99',
            'measurement_staff_id' => 'nullable|exists:users,id',
            'measurement_date' => 'nullable|date',
            'measurement_notes' => 'nullable|string|max:1000',
            'measurement_assigned_type' => 'nullable|in:staff,group,team',
            'assign_measurement_staff_id' => 'nullable|exists:users,id',
            'assign_measurement_staff_ids' => 'nullable|array',
            'assign_measurement_staff_ids.*' => 'exists:users,id',
            'measurement_staff_ids' => 'nullable|array',
            'measurement_staff_ids.*' => 'exists:users,id',
            'assign_measurement_team_id' => 'nullable|exists:teams,id',
            'assign_measurement_instructions' => 'nullable|string|max:1000',
            'measurement_instructions' => 'nullable|string|max:1000',
            'design_assigned_type' => 'nullable|in:staff,group,team',
            'assign_design_staff_id' => 'nullable|exists:users,id',
            'design_staff_id' => 'nullable|exists:users,id',
            'assign_design_staff_ids' => 'nullable|array',
            'assign_design_staff_ids.*' => 'exists:users,id',
            'design_staff_ids' => 'nullable|array',
            'design_staff_ids.*' => 'exists:users,id',
            'assign_design_team_id' => 'nullable|exists:teams,id',
            'design_team_id' => 'nullable|exists:teams,id',
            'assign_design_instructions' => 'nullable|string|max:1000',
            'design_instructions' => 'nullable|string|max:1000',
            'installation_assigned_type' => 'nullable|in:staff,group,team',
            'assign_installation_staff_id' => 'nullable|exists:users,id',
            'installation_staff_id' => 'nullable|exists:users,id',
            'assign_installation_staff_ids' => 'nullable|array',
            'assign_installation_staff_ids.*' => 'exists:users,id',
            'installation_staff_ids' => 'nullable|array',
            'installation_staff_ids.*' => 'exists:users,id',
            'assign_installation_team_id' => 'nullable|exists:teams,id',
            'installation_team_id' => 'nullable|exists:teams,id',
            'assign_installation_instructions' => 'nullable|string|max:1000',
            'installation_instructions' => 'nullable|string|max:1000',
            'installation_scheduled_date' => 'nullable|date',
            'assigned_staff_id' => 'nullable|exists:users,id',
            'assign_staff_id' => 'nullable|exists:users,id',
        ]);

        $stage = WorkflowStage::findOrFail($validated['stage_id']);
        $oldStage = $job->currentStage;
        $stageChanged = $job->current_stage_id !== $stage->id;
        $oldStageName = $oldStage ? $oldStage->name : 'Initial';

        if ($stageChanged) {
            $job->transitionToStage($stage, $user->id, $validated['notes'] ?? null);
        }

        // Check if advancing to Design Sent for Approval, Design Completed, or if design files are uploaded
        $designProof = null;
        $hasDesignFiles = $request->hasFile('design_files');
        $hasExistingFiles = ! empty($validated['existing_design_file_ids']);
        $isDesignApprovalStage = $stage->slug === 'design-sent-for-approval' || str_contains($stage->slug, 'design-sent');
        $isDesignCompletedStage = $stage->slug === 'design-completed' || str_contains($stage->slug, 'design-completed');

        if ($isDesignApprovalStage || $isDesignCompletedStage || $hasDesignFiles || $hasExistingFiles) {
            $proofCount = JobDesignProof::where('job_ticket_id', $job->id)->count() + 1;
            $proofNumber = "DP-{$job->job_number}-V{$proofCount}";
            $designTitle = $validated['design_title'] ?? ($isDesignCompletedStage ? "Completed Design Artwork #V{$proofCount} - {$job->title}" : "Design Proof #V{$proofCount} - {$job->title}");

            $designProof = JobDesignProof::create([
                'job_ticket_id' => $job->id,
                'proof_number' => $proofNumber,
                'version' => $proofCount,
                'title' => $designTitle,
                'status' => 'pending',
                'notes' => $validated['notes'] ?? null,
                'public_token' => Str::random(40),
                'sent_at' => now(),
                'sent_by' => $user->id,
                'created_by' => $user->id,
            ]);

            // 1. Copy selected existing designer files if provided
            if ($hasExistingFiles) {
                $existingFiles = JobDesignProofFile::whereIn('id', $validated['existing_design_file_ids'])->get();
                $seenPaths = [];
                foreach ($existingFiles as $existingFile) {
                    $pathKey = $existingFile->file_path ?: $existingFile->file_name;
                    if (isset($seenPaths[$pathKey])) {
                        continue;
                    }
                    $seenPaths[$pathKey] = true;
                    $designProof->files()->create([
                        'file_path' => $existingFile->file_path,
                        'file_name' => $existingFile->file_name,
                        'file_type' => $existingFile->file_type,
                        'file_size' => $existingFile->file_size,
                        'caption' => $existingFile->caption,
                    ]);
                }
            } elseif ($isDesignApprovalStage && ! $hasDesignFiles) {
                // Fallback: If advancing to design-sent-for-approval without specific file IDs and without new files, auto-copy previous proof files
                $previousProof = JobDesignProof::where('job_ticket_id', $job->id)
                    ->where('id', '!=', $designProof->id)
                    ->latest()
                    ->first();
                if ($previousProof) {
                    $seenPaths = [];
                    foreach ($previousProof->files as $prevFile) {
                        $pathKey = $prevFile->file_path ?: $prevFile->file_name;
                        if (isset($seenPaths[$pathKey])) {
                            continue;
                        }
                        $seenPaths[$pathKey] = true;
                        $designProof->files()->create([
                            'file_path' => $prevFile->file_path,
                            'file_name' => $prevFile->file_name,
                            'file_type' => $prevFile->file_type,
                            'file_size' => $prevFile->file_size,
                            'caption' => $prevFile->caption,
                        ]);
                    }
                }
            }

            // 2. Attach newly uploaded design files
            if ($hasDesignFiles) {
                foreach ($request->file('design_files') as $file) {
                    $originalName = $file->getClientOriginalName();
                    $mimeType = $file->getClientMimeType();
                    $fileSize = $file->getSize();
                    $path = $file->store("design_proofs/{$job->id}", 'public');

                    $designProof->files()->create([
                        'file_path' => $path,
                        'file_name' => $originalName,
                        'file_type' => $mimeType,
                        'file_size' => $fileSize,
                    ]);

                    // Also register as job attachment for reference
                    $job->attachments()->create([
                        'user_id' => $user->id,
                        'file_path' => $path,
                        'file_name' => $originalName,
                        'file_type' => $mimeType,
                        'file_size' => $fileSize,
                    ]);
                }
            }

            if ($isDesignCompletedStage) {
                NotificationService::notifyDesignCompleted($job, $user, $hasDesignFiles ? count($request->file('design_files')) : 0);
            }
        }

        $emailSent = false;
        if (! empty($validated['send_email']) && ! empty($validated['recipient_email'])) {
            $recipientEmail = $validated['recipient_email'];
            $recipientName = $validated['recipient_name'] ?? $job->client_name;
            $subject = $validated['email_subject'] ?? "Job Update: {$job->job_number} is now {$stage->name} - HS Creations";
            $messageBody = $validated['email_body'] ?? "Your job {$job->job_number} has been updated to {$stage->name}.";

            if ($designProof && ! str_contains($messageBody, $designProof->public_url)) {
                $messageBody .= "\n\nReview & Approve Design Proof Online:\n".$designProof->public_url;
            }

            try {
                Mail::to($recipientEmail)->send(new JobStageUpdatedMail(
                    $job,
                    $stage,
                    $subject,
                    $messageBody,
                    $validated['confirmed_by_name'],
                    $designProof
                ));

                JobStageEmail::create([
                    'job_ticket_id' => $job->id,
                    'workflow_stage_id' => $stage->id,
                    'email_type' => $isDesignApprovalStage ? 'design_proof' : 'stage_update',
                    'sent_by' => $user->id,
                    'recipient_email' => $recipientEmail,
                    'recipient_name' => $recipientName,
                    'subject' => $subject,
                    'body_content' => $messageBody,
                    'sent_at' => now(),
                    'status' => 'sent',
                ]);

                $emailSent = true;

                if ($designProof) {
                    $designProof->update([
                        'status' => 'sent',
                        'sent_at' => now(),
                        'sent_by' => $user->id,
                    ]);
                }
            } catch (\Throwable $e) {
                report($e);
            }
        }

        // Record field measurement time if entered (especially from Measurement Required -> Measurement Completed)
        $measurementLog = null;
        $hoursSpent = ! empty($validated['measurement_hours']) && (float) $validated['measurement_hours'] > 0
            ? (float) $validated['measurement_hours']
            : null;

        if ($hoursSpent) {
            $assignedMeasurementStaffId = null;
            if (! empty($job->measurement_staff_ids) && is_array($job->measurement_staff_ids) && count($job->measurement_staff_ids) > 0) {
                $assignedMeasurementStaffId = (int) $job->measurement_staff_ids[0];
            } elseif ($job->measurementTeam?->leader_id) {
                $assignedMeasurementStaffId = (int) $job->measurementTeam->leader_id;
            } elseif ($job->measurementTeam && $job->measurementTeam->members()->exists()) {
                $assignedMeasurementStaffId = (int) $job->measurementTeam->members()->first()->id;
            }

            $staffId = $assignedMeasurementStaffId
                ?: (! empty($validated['measurement_staff_id'])
                    ? (int) $validated['measurement_staff_id']
                    : ($job->assigned_to ?: $user->id));

            $staffMember = User::find($staffId);
            $measurementDate = ! empty($validated['measurement_date'])
                ? $validated['measurement_date']
                : now()->toDateString();
            $measNotes = ! empty($validated['measurement_notes'])
                ? trim($validated['measurement_notes'])
                : null;

            $measurementLog = JobMeasurementLog::create([
                'job_ticket_id' => $job->id,
                'user_id' => $user->id,
                'staff_id' => $staffId,
                'hours_spent' => $hoursSpent,
                'measurement_date' => $measurementDate,
                'notes' => $measNotes,
                'stage_from_id' => $oldStage?->id,
                'stage_to_id' => $stage->id,
            ]);

            // Increment cumulative actual hours on job ticket
            $job->increment('actual_hours', $hoursSpent);

            // Create dedicated time log note in job history
            $staffName = $staffMember?->name ?: $user->name;
            JobNote::create([
                'job_ticket_id' => $job->id,
                'user_id' => $user->id,
                'content' => "Logged {$hoursSpent} hrs of on-site field measurement time by {$staffName} on {$measurementDate}.".($measNotes ? "\nSite Notes: {$measNotes}" : ''),
                'type' => 'time_log',
            ]);
        }

        $content = "Workflow stage changed from '{$oldStageName}' to '{$stage->name}'.";
        $content .= "\nAuthenticated & confirmed by {$validated['confirmed_by_name']}.";
        if ($designProof) {
            $fileCount = $designProof->files()->count();
            $content .= "\nCreated Design Proof #{$designProof->proof_number} ({$fileCount} file(s) attached).\nClient Review Portal: {$designProof->public_url}";
        }
        $measurementAssignmentDesc = null;
        $designAssignmentDesc = null;
        $canAssignTasks = $user->isAdmin() || $user->hasPermission('jobs.edit_schedule') || $user->hasPermission('measurements.assign');
        if (! empty($validated['measurement_assigned_type']) && $canAssignTasks) {
            $staffIds = $validated['assign_measurement_staff_ids'] ?? ($validated['measurement_staff_ids'] ?? null);
            $staffId = $validated['assign_measurement_staff_id'] ?? ($staffIds[0] ?? null);
            $measurementAssignmentDesc = $this->handleMeasurementAssignment($job, $user, [
                'assignment_type' => $validated['measurement_assigned_type'],
                'staff_id' => $staffId,
                'staff_ids' => $staffIds,
                'team_id' => $validated['assign_measurement_team_id'] ?? ($validated['measurement_team_id'] ?? null),
                'instructions' => $validated['assign_measurement_instructions'] ?? ($validated['measurement_instructions'] ?? null),
            ]);
        }

        if (! empty($validated['design_assigned_type']) && $canAssignTasks) {
            $designStaffIds = $validated['assign_design_staff_ids'] ?? ($validated['design_staff_ids'] ?? null);
            $designStaffId = $validated['assign_design_staff_id'] ?? ($validated['design_staff_id'] ?? ($designStaffIds[0] ?? null));
            $designAssignmentDesc = $this->handleDesignAssignment($job, $user, [
                'assignment_type' => $validated['design_assigned_type'],
                'staff_id' => $designStaffId,
                'staff_ids' => $designStaffIds,
                'team_id' => $validated['assign_design_team_id'] ?? ($validated['design_team_id'] ?? null),
                'instructions' => $validated['assign_design_instructions'] ?? ($validated['design_instructions'] ?? null),
            ]);
        }

        $installationAssignmentDesc = null;
        if (! empty($validated['installation_assigned_type']) && $canAssignTasks) {
            $installationStaffIds = $validated['assign_installation_staff_ids'] ?? ($validated['installation_staff_ids'] ?? null);
            $installationStaffId = $validated['assign_installation_staff_id'] ?? ($validated['installation_staff_id'] ?? ($installationStaffIds[0] ?? null));
            $installationAssignmentDesc = $this->handleInstallationAssignment($job, $user, [
                'assignment_type' => $validated['installation_assigned_type'],
                'staff_id' => $installationStaffId,
                'staff_ids' => $installationStaffIds,
                'team_id' => $validated['assign_installation_team_id'] ?? ($validated['installation_team_id'] ?? null),
                'instructions' => $validated['assign_installation_instructions'] ?? ($validated['installation_instructions'] ?? null),
                'scheduled_date' => $validated['installation_scheduled_date'] ?? null,
            ]);
        }

        $stageStaffAssignmentDesc = null;
        $targetStageStaffId = $validated['assigned_staff_id'] ?? ($validated['assign_staff_id'] ?? null);
        if ($targetStageStaffId && $canAssignTasks) {
            $assignedStaff = User::findOrFail($targetStageStaffId);
            $job->update(['assigned_to' => $assignedStaff->id]);
            $stageStaffAssignmentDesc = $assignedStaff->name;
            NotificationService::notifyJobAssigned($job, $assignedStaff, $user);
        }

        if ($measurementLog) {
            $staffName = $staffMember?->name ?: $user->name;
            $content .= "\nField measurement recorded: {$hoursSpent} hrs on site by {$staffName} on {$measurementDate}.";
            if ($measNotes) {
                $content .= "\nMeasurement Notes: {$measNotes}";
            }
        }
        if ($measurementAssignmentDesc) {
            $content .= "\nSite measurement task assigned to {$measurementAssignmentDesc}.";
        }
        if ($designAssignmentDesc) {
            $content .= "\nDesign task assigned to {$designAssignmentDesc}.";
        }
        if ($installationAssignmentDesc) {
            $content .= "\nInstallation task assigned to {$installationAssignmentDesc}.";
        }
        if ($stageStaffAssignmentDesc) {
            $content .= "\nAssigned staff for {$stage->name}: {$stageStaffAssignmentDesc}.";
        }
        if ($emailSent) {
            $content .= "\nClient notification email dispatched to {$validated['recipient_email']}.";
        }
        if (! empty($validated['notes'])) {
            $content .= "\n\nNote: ".$validated['notes'];
        }

        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $user->id,
            'content' => $content,
            'type' => 'status_change',
        ]);

        if ($stageChanged) {
            NotificationService::notifyStageChanged($job, $user, $oldStageName, $stage->name);
        }

        $successMsg = "Workflow stage updated to '{$stage->name}'.";
        if ($measurementLog) {
            $successMsg .= " Recorded {$hoursSpent} hrs of field measurement time.";
        }
        if ($measurementAssignmentDesc) {
            $successMsg .= " Site measurement assigned to {$measurementAssignmentDesc}.";
        }
        if ($installationAssignmentDesc) {
            $successMsg .= " Installation assigned to {$installationAssignmentDesc}.";
        }
        if ($emailSent) {
            $successMsg .= " Client notification email sent to {$validated['recipient_email']}.";
        }

        return redirect()->back()->with('success', $successMsg);
    }

    /**
     * Assign site measurement task to an individual staff, group of staff, or team crew.
     */
    public function assignMeasurement(Request $request, JobTicket $job): RedirectResponse
    {
        $user = $request->user();
        abort_unless(
            $user->isAdmin() || $user->hasPermission('jobs.edit_schedule') || $user->hasPermission('measurements.assign'),
            403,
            'You do not have permission to assign measurement tasks.'
        );

        // Normalize request payload if measurement_assigned_* naming convention is supplied
        if (! $request->has('assignment_type') && $request->has('measurement_assigned_type')) {
            $request->merge(['assignment_type' => $request->input('measurement_assigned_type')]);
        }
        if (! $request->has('staff_id') && $request->has('measurement_staff_id')) {
            $request->merge(['staff_id' => $request->input('measurement_staff_id')]);
        }
        if (! $request->has('staff_id') && $request->has('measurement_staff_ids') && is_array($request->input('measurement_staff_ids')) && count($request->input('measurement_staff_ids')) === 1) {
            $request->merge(['staff_id' => $request->input('measurement_staff_ids')[0]]);
        }
        if (! $request->has('staff_ids') && $request->has('measurement_staff_ids')) {
            $request->merge(['staff_ids' => $request->input('measurement_staff_ids')]);
        }
        if (! $request->has('team_id') && $request->has('measurement_team_id')) {
            $request->merge(['team_id' => $request->input('measurement_team_id')]);
        }

        $validated = $request->validate([
            'assignment_type' => 'required|in:staff,group,team',
            'staff_id' => 'nullable|required_if:assignment_type,staff|exists:users,id',
            'staff_ids' => 'nullable|required_if:assignment_type,group|array|min:1',
            'staff_ids.*' => 'exists:users,id',
            'team_id' => 'nullable|required_if:assignment_type,team|exists:teams,id',
            'instructions' => 'nullable|string|max:1000',
        ]);

        $targetDescription = $this->handleMeasurementAssignment($job, $user, $validated);

        return redirect()->back()->with('success', "Site measurement task successfully assigned to {$targetDescription}. Staff portal notifications dispatched.");
    }

    /**
     * Process measurement task assignment, log timeline entry, and dispatch portal notifications.
     *
     * @param  array<string, mixed>  $data
     */
    private function handleMeasurementAssignment(JobTicket $job, User $actor, array $data): string
    {
        $assignmentType = $data['assignment_type'];
        $instructions = ! empty($data['instructions']) ? trim($data['instructions']) : null;
        $team = null;
        $assignedStaffModels = [];
        $targetDescription = '';
        $teamId = null;

        if ($assignmentType === 'staff') {
            $staff = User::findOrFail($data['staff_id']);
            $staffIds = [$staff->id];
            $assignedStaffModels = [$staff];
            $targetDescription = $staff->name;
        } elseif ($assignmentType === 'group') {
            $staffIds = array_values(array_unique(array_map('intval', (array) ($data['staff_ids'] ?? []))));
            $assignedStaffModels = User::whereIn('id', $staffIds)->get()->all();
            $targetDescription = collect($assignedStaffModels)->pluck('name')->implode(', ');
        } elseif ($assignmentType === 'team') {
            $team = Team::with(['leader', 'members'])->findOrFail($data['team_id']);
            $teamId = $team->id;
            $memberIds = $team->members->pluck('id')->all();
            if ($team->leader_id && ! in_array($team->leader_id, $memberIds, true)) {
                $memberIds[] = $team->leader_id;
            }
            $staffIds = array_values(array_unique($memberIds));
            $assignedStaffModels = User::whereIn('id', $staffIds)->get()->all();
            $targetDescription = "team '{$team->name}'";
            if (! empty($assignedStaffModels)) {
                $targetDescription .= ' ('.collect($assignedStaffModels)->pluck('name')->implode(', ').')';
            }
        } else {
            $staffIds = [];
        }

        $job->update([
            'measurement_assigned_type' => $assignmentType,
            'measurement_staff_ids' => $staffIds,
            'measurement_team_id' => $teamId,
            'measurement_assigned_at' => now(),
            'measurement_assigned_by' => $actor->id,
            'measurement_instructions' => $instructions,
        ]);

        if (empty($job->assigned_to) && ! empty($staffIds)) {
            $job->update(['assigned_to' => $staffIds[0]]);
        }

        if ($teamId && empty($job->team_id)) {
            $job->update(['team_id' => $teamId]);
        }

        $noteContent = "Site measurement task assigned to {$targetDescription} by {$actor->name}.";
        if ($instructions) {
            $noteContent .= "\nSite Instructions: {$instructions}";
        }

        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $actor->id,
            'content' => $noteContent,
            'type' => 'status_change',
        ]);

        NotificationService::notifyMeasurementTaskAssigned(
            $job,
            $assignedStaffModels,
            $team,
            $actor,
            $instructions
        );

        return $targetDescription;
    }

    /**
     * Process design task assignment, log timeline entry, and dispatch portal notifications.
     *
     * @param  array<string, mixed>  $data
     */
    private function handleDesignAssignment(JobTicket $job, User $actor, array $data): string
    {
        $assignmentType = $data['assignment_type'];
        $instructions = ! empty($data['instructions']) ? trim($data['instructions']) : null;
        $team = null;
        $assignedStaffModels = [];
        $targetDescription = '';
        $teamId = null;

        if ($assignmentType === 'staff') {
            $staff = User::findOrFail($data['staff_id']);
            $staffIds = [$staff->id];
            $assignedStaffModels = [$staff];
            $targetDescription = $staff->name;
        } elseif ($assignmentType === 'group') {
            $staffIds = array_values(array_unique(array_map('intval', (array) ($data['staff_ids'] ?? []))));
            $assignedStaffModels = User::whereIn('id', $staffIds)->get()->all();
            $targetDescription = collect($assignedStaffModels)->pluck('name')->implode(', ');
        } elseif ($assignmentType === 'team') {
            $team = Team::with(['leader', 'members'])->findOrFail($data['team_id']);
            $teamId = $team->id;
            $memberIds = $team->members->pluck('id')->all();
            if ($team->leader_id && ! in_array($team->leader_id, $memberIds, true)) {
                $memberIds[] = $team->leader_id;
            }
            $staffIds = array_values(array_unique($memberIds));
            $assignedStaffModels = User::whereIn('id', $staffIds)->get()->all();
            $targetDescription = "team '{$team->name}'";
            if (! empty($assignedStaffModels)) {
                $targetDescription .= ' ('.collect($assignedStaffModels)->pluck('name')->implode(', ').')';
            }
        } else {
            $staffIds = [];
        }

        $job->update([
            'design_assigned_type' => $assignmentType,
            'design_staff_ids' => $staffIds,
            'design_team_id' => $teamId,
            'design_assigned_at' => now(),
            'design_assigned_by' => $actor->id,
            'design_instructions' => $instructions,
            'design_claimed_by' => null,
            'design_claimed_at' => null,
        ]);

        // If explicitly assigned to a single staff member, automatically designate them as the assigned user
        if ($assignmentType === 'staff' && ! empty($staffIds)) {
            $job->update([
                'assigned_to' => $staffIds[0],
                'design_claimed_by' => $staffIds[0],
                'design_claimed_at' => now(),
            ]);
        }

        if ($teamId && empty($job->team_id)) {
            $job->update(['team_id' => $teamId]);
        }

        $noteContent = "Design task assigned to {$targetDescription} by {$actor->name}.";
        if ($assignmentType !== 'staff') {
            $noteContent .= ' Eligible designers can claim this job in their dashboard.';
        }
        if ($instructions) {
            $noteContent .= "\nDesign Brief / Notes: {$instructions}";
        }

        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $actor->id,
            'content' => $noteContent,
            'type' => 'status_change',
        ]);

        NotificationService::notifyDesignTaskAssigned(
            $job,
            $assignedStaffModels,
            $team,
            $actor,
            $instructions
        );

        return $targetDescription;
    }

    /**
     * Dedicated standalone endpoint to assign design task to a staff member, group, or team.
     */
    public function assignDesign(Request $request, JobTicket $job): RedirectResponse
    {
        $user = $request->user();
        abort_unless(
            $user->isAdmin() || $user->hasPermission('jobs.edit_schedule') || $user->hasPermission('workflow.change_stage'),
            403,
            'You do not have permission to assign design tasks.'
        );

        // Normalize parameters
        if (! $request->has('assignment_type') && $request->has('design_assigned_type')) {
            $request->merge(['assignment_type' => $request->input('design_assigned_type')]);
        }
        if (! $request->has('staff_id') && $request->has('design_staff_id')) {
            $request->merge(['staff_id' => $request->input('design_staff_id')]);
        }
        if (! $request->has('staff_id') && $request->has('design_staff_ids') && is_array($request->input('design_staff_ids')) && count($request->input('design_staff_ids')) === 1) {
            $request->merge(['staff_id' => $request->input('design_staff_ids')[0]]);
        }
        if (! $request->has('staff_ids') && $request->has('design_staff_ids')) {
            $request->merge(['staff_ids' => $request->input('design_staff_ids')]);
        }
        if (! $request->has('team_id') && $request->has('design_team_id')) {
            $request->merge(['team_id' => $request->input('design_team_id')]);
        }

        $validated = $request->validate([
            'assignment_type' => 'required|in:staff,group,team',
            'staff_id' => 'nullable|required_if:assignment_type,staff|exists:users,id',
            'staff_ids' => 'nullable|required_if:assignment_type,group|array|min:1',
            'staff_ids.*' => 'exists:users,id',
            'team_id' => 'nullable|required_if:assignment_type,team|exists:teams,id',
            'instructions' => 'nullable|string|max:1000',
        ]);

        $targetDescription = $this->handleDesignAssignment($job, $user, $validated);

        return redirect()->back()->with('success', "Design task successfully assigned to {$targetDescription}! Staff notifications dispatched.");
    }

    /**
     * Atomic claim of a design task by an eligible staff member.
     * Prevents race conditions so the same job cannot be claimed by 2 staff.
     */
    public function claimDesign(Request $request, JobTicket $job): RedirectResponse
    {
        $user = $request->user();

        // Check if user is eligible to claim
        $eligible = false;
        if ($user->isAdmin()) {
            $eligible = true;
        } elseif (! empty($job->design_staff_ids) && is_array($job->design_staff_ids)) {
            $eligible = in_array($user->id, $job->design_staff_ids, true);
        } elseif ($job->design_team_id) {
            $eligible = $job->designTeam && (
                $job->designTeam->members()->where('users.id', $user->id)->exists() ||
                $job->designTeam->leader_id === $user->id
            );
        }

        if (! $eligible) {
            return redirect()->back()->with('error', 'You are not assigned or authorized to claim this design task.');
        }

        // Atomic lock check: only update if design_claimed_by IS NULL
        $affected = JobTicket::where('id', $job->id)
            ->whereNull('design_claimed_by')
            ->update([
                'design_claimed_by' => $user->id,
                'design_claimed_at' => now(),
                'assigned_to' => $user->id,
            ]);

        if ($affected === 0) {
            // Reload job to find out who claimed it
            $fresh = $job->fresh(['designClaimedBy']);
            $claimedByName = $fresh->designClaimedBy?->name ?? 'another designer';

            return redirect()->back()->with('error', "This design task has already been claimed in real time by {$claimedByName}.");
        }

        // Fresh instance for post-claim logging and notifications
        $job->refresh();

        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $user->id,
            'content' => "Design task officially claimed and taken up by {$user->name}.",
            'type' => 'status_change',
        ]);

        NotificationService::notifyDesignTaskClaimed($job, $user);

        return redirect()->back()->with('success', "You have successfully claimed the design task for Job #{$job->job_number}!");
    }

    /**
     * Process installation task assignment, log timeline entry, and dispatch portal notifications.
     *
     * @param  array<string, mixed>  $data
     */
    private function handleInstallationAssignment(JobTicket $job, User $actor, array $data): string
    {
        $assignmentType = $data['assignment_type'];
        $instructions = ! empty($data['instructions']) ? trim($data['instructions']) : null;
        $scheduledDate = ! empty($data['scheduled_date']) ? $data['scheduled_date'] : null;
        $team = null;
        $assignedStaffModels = [];
        $targetDescription = '';
        $teamId = null;

        if ($assignmentType === 'staff') {
            $staff = User::findOrFail($data['staff_id']);
            $staffIds = [$staff->id];
            $assignedStaffModels = [$staff];
            $targetDescription = $staff->name;
        } elseif ($assignmentType === 'group') {
            $staffIds = array_values(array_unique(array_map('intval', (array) ($data['staff_ids'] ?? []))));
            $assignedStaffModels = User::whereIn('id', $staffIds)->get()->all();
            $targetDescription = collect($assignedStaffModels)->pluck('name')->implode(', ');
        } elseif ($assignmentType === 'team') {
            $team = Team::with(['leader', 'members'])->findOrFail($data['team_id']);
            $teamId = $team->id;
            $memberIds = $team->members->pluck('id')->all();
            if ($team->leader_id && ! in_array($team->leader_id, $memberIds, true)) {
                $memberIds[] = $team->leader_id;
            }
            $staffIds = array_values(array_unique($memberIds));
            $assignedStaffModels = User::whereIn('id', $staffIds)->get()->all();
            $targetDescription = "team '{$team->name}'";
            if (! empty($assignedStaffModels)) {
                $targetDescription .= ' ('.collect($assignedStaffModels)->pluck('name')->implode(', ').')';
            }
        } else {
            $staffIds = [];
        }

        $job->update([
            'installation_assigned_type' => $assignmentType,
            'installation_staff_ids' => $staffIds,
            'installation_team_id' => $teamId,
            'installation_assigned_at' => now(),
            'installation_assigned_by' => $actor->id,
            'installation_instructions' => $instructions,
            'installation_scheduled_date' => $scheduledDate,
            'installation_claimed_by' => null,
            'installation_claimed_at' => null,
            'installation_team_status' => 'pending',
            'installation_approved_by' => null,
            'installation_approved_at' => null,
            'installation_reschedule_reason' => null,
        ]);

        // If explicitly assigned to a single staff member, automatically designate them as the assigned user and claimer
        if ($assignmentType === 'staff' && ! empty($staffIds)) {
            $job->update([
                'assigned_to' => $staffIds[0],
                'installation_claimed_by' => $staffIds[0],
                'installation_claimed_at' => now(),
            ]);
        }

        if ($teamId && empty($job->team_id)) {
            $job->update(['team_id' => $teamId]);
        }

        $noteContent = "Installation task assigned to {$targetDescription} by {$actor->name}.";
        if ($scheduledDate) {
            $noteContent .= " Target installation date: {$scheduledDate}.";
        }
        if ($assignmentType !== 'staff') {
            $noteContent .= ' Eligible crew members can claim this task in their dashboard.';
        }
        if ($instructions) {
            $noteContent .= "\nInstallation Instructions / Notes: {$instructions}";
        }

        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $actor->id,
            'content' => $noteContent,
            'type' => 'status_change',
        ]);

        NotificationService::notifyInstallationTaskAssigned(
            $job,
            $assignedStaffModels,
            $team,
            $actor,
            $instructions,
            $scheduledDate
        );

        return $targetDescription;
    }

    /**
     * Dedicated standalone endpoint to assign installation task to a staff member, group, or team.
     */
    public function assignInstallation(Request $request, JobTicket $job): RedirectResponse
    {
        $user = $request->user();
        abort_unless(
            $user->isAdmin() || $user->hasPermission('jobs.edit_schedule') || $user->hasPermission('workflow.change_stage'),
            403,
            'You do not have permission to assign installation tasks.'
        );

        // Normalize parameters
        if (! $request->has('assignment_type') && $request->has('installation_assigned_type')) {
            $request->merge(['assignment_type' => $request->input('installation_assigned_type')]);
        }
        if (! $request->has('staff_id') && $request->has('installation_staff_id')) {
            $request->merge(['staff_id' => $request->input('installation_staff_id')]);
        }
        if (! $request->has('staff_id') && $request->has('installation_staff_ids') && is_array($request->input('installation_staff_ids')) && count($request->input('installation_staff_ids')) === 1) {
            $request->merge(['staff_id' => $request->input('installation_staff_ids')[0]]);
        }
        if (! $request->has('staff_ids') && $request->has('installation_staff_ids')) {
            $request->merge(['staff_ids' => $request->input('installation_staff_ids')]);
        }
        if (! $request->has('team_id') && $request->has('installation_team_id')) {
            $request->merge(['team_id' => $request->input('installation_team_id')]);
        }

        $validated = $request->validate([
            'assignment_type' => 'required|in:staff,group,team',
            'staff_id' => 'nullable|required_if:assignment_type,staff|exists:users,id',
            'staff_ids' => 'nullable|required_if:assignment_type,group|array|min:1',
            'staff_ids.*' => 'exists:users,id',
            'team_id' => 'nullable|required_if:assignment_type,team|exists:teams,id',
            'instructions' => 'nullable|string|max:1000',
            'scheduled_date' => 'nullable|date',
        ]);

        $targetDescription = $this->handleInstallationAssignment($job, $user, $validated);

        return redirect()->back()->with('success', "Installation task successfully assigned to {$targetDescription}! Staff notifications dispatched.");
    }

    /**
     * Atomic claim of an installation task by an eligible staff member.
     * Prevents race conditions so the same installation task cannot be claimed by 2 staff simultaneously.
     */
    public function claimInstallation(Request $request, JobTicket $job): RedirectResponse
    {
        $user = $request->user();

        // Check if user is eligible to claim
        $eligible = false;
        if ($user->isAdmin()) {
            $eligible = true;
        } elseif (! empty($job->installation_staff_ids) && is_array($job->installation_staff_ids)) {
            $eligible = in_array($user->id, $job->installation_staff_ids, true);
        } elseif ($job->installation_team_id) {
            $eligible = $job->installationTeam && (
                $job->installationTeam->members()->where('users.id', $user->id)->exists() ||
                $job->installationTeam->leader_id === $user->id
            );
        }

        if (! $eligible) {
            return redirect()->back()->with('error', 'You are not assigned or authorized to claim this installation task.');
        }

        // Atomic lock check: only update if installation_claimed_by IS NULL
        $affected = JobTicket::where('id', $job->id)
            ->whereNull('installation_claimed_by')
            ->update([
                'installation_claimed_by' => $user->id,
                'installation_claimed_at' => now(),
                'assigned_to' => $user->id,
            ]);

        if ($affected === 0) {
            // Reload job to find out who claimed it
            $fresh = $job->fresh(['installationClaimedBy']);
            $claimedByName = $fresh->installationClaimedBy?->name ?? 'another crew member';

            return redirect()->back()->with('error', "This installation task has already been claimed in real time by {$claimedByName}.");
        }

        // Fresh instance for post-claim logging and notifications
        $job->refresh();

        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $user->id,
            'content' => "Installation task officially claimed and taken up by {$user->name}.",
            'type' => 'status_change',
        ]);

        NotificationService::notifyInstallationTaskClaimed($job, $user);

        return redirect()->back()->with('success', "You have successfully claimed the installation task for Job #{$job->job_number}!");
    }

    /**
     * Record client call confirmation and schedule target installation date.
     * Automatically assigns the installation team and notifies all crew members for approval.
     */
    public function recordInstallationCall(Request $request, JobTicket $job): RedirectResponse
    {
        $user = $request->user();
        abort_unless(
            $user->isAdmin() ||
            $user->id === $job->assigned_to ||
            $user->id === $job->installation_claimed_by ||
            ($job->installation_staff_ids && in_array($user->id, (array) $job->installation_staff_ids, true)) ||
            $user->hasPermission('workflow.change_stage'),
            403,
            'You are not authorized to update client call and installation scheduling for this job.'
        );

        $validated = $request->validate([
            'scheduled_date' => 'required|date',
            'call_date' => 'nullable|date',
            'call_time' => 'nullable|string|max:50',
            'client_confirmed' => 'required|string|in:confirmed,pending_reschedule,client_unreachable',
            'client_notes' => 'nullable|string|max:1000',
            'installation_team_id' => 'nullable|exists:teams,id',
        ]);

        $callDateTime = ! empty($validated['call_date']) ? Carbon::parse($validated['call_date']) : now();
        if (! empty($validated['call_time'])) {
            $parsedTime = date_parse($validated['call_time']);
            if (! empty($parsedTime['hour']) || ! empty($parsedTime['minute'])) {
                $callDateTime->setTime($parsedTime['hour'] ?? 0, $parsedTime['minute'] ?? 0);
            }
        }

        // Auto-detect or use selected installation team
        $targetTeamId = $validated['installation_team_id'] ?? $job->installation_team_id;
        if (! $targetTeamId) {
            $installTeam = Team::where('is_active', true)
                ->where(function ($q) {
                    $q->where('name', 'like', '%install%')
                        ->orWhere('specialty', 'like', '%install%');
                })
                ->first();

            if (! $installTeam) {
                $installTeam = Team::where('is_active', true)->first();
            }

            if ($installTeam) {
                $targetTeamId = $installTeam->id;
            }
        }

        $targetTeam = $targetTeamId ? Team::with(['leader', 'members'])->find($targetTeamId) : null;
        $crewMembers = [];
        $crewMemberIds = [];
        if ($targetTeam) {
            $crewMembers = $targetTeam->members;
            $crewMemberIds = $crewMembers->pluck('id')->all();
            if ($targetTeam->leader_id && ! in_array($targetTeam->leader_id, $crewMemberIds, true)) {
                $crewMemberIds[] = $targetTeam->leader_id;
            }
        }

        $job->update([
            'installation_scheduled_date' => $validated['scheduled_date'],
            'installation_call_date' => $callDateTime,
            'installation_called_by' => $user->id,
            'installation_client_confirmed' => $validated['client_confirmed'],
            'installation_client_notes' => $validated['client_notes'] ?? null,
            'installation_team_id' => $targetTeamId ?: $job->installation_team_id,
            'installation_assigned_type' => $targetTeamId ? 'team' : ($job->installation_assigned_type ?: 'group'),
            'installation_staff_ids' => ! empty($crewMemberIds) ? $crewMemberIds : $job->installation_staff_ids,
            'installation_team_status' => 'pending',
            'installation_approved_by' => null,
            'installation_approved_at' => null,
            'installation_reschedule_reason' => null,
        ]);

        $callDateFormatted = $callDateTime->format('d M Y, h:i A');
        $noteContent = "Client called by {$user->name} on {$callDateFormatted}.\nStatus: ".strtoupper($validated['client_confirmed']).".\nTarget Installation Date: {$validated['scheduled_date']}.";

        if ($targetTeam) {
            $noteContent .= "\nInstallation Crew '{$targetTeam->name}' automatically assigned. Notifications dispatched to review and approve.";
        }
        if (! empty($validated['client_notes'])) {
            $noteContent .= "\nClient Notes: {$validated['client_notes']}";
        }

        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $user->id,
            'content' => $noteContent,
            'type' => 'status_change',
        ]);

        NotificationService::notifyInstallationDateSet(
            $job->fresh(['installationTeam.members', 'installationTeam.leader']),
            $user,
            $validated['scheduled_date'],
            $validated['call_time'] ?? null,
            $validated['client_notes'] ?? null
        );

        return redirect()->back()->with('success', "Client call details saved! Installation date set to {$validated['scheduled_date']} and installation crew has been notified.");
    }

    /**
     * Respond to installation schedule: Approve or Request Reschedule.
     */
    public function respondInstallationSchedule(Request $request, JobTicket $job): RedirectResponse
    {
        $user = $request->user();

        // Check eligibility: user is admin or part of installation team / staff pool
        $isEligible = false;
        if ($user->isAdmin()) {
            $isEligible = true;
        } elseif ($job->installation_team_id && $job->installationTeam) {
            $isEligible = $job->installationTeam->members()->where('users.id', $user->id)->exists() ||
                $job->installationTeam->leader_id === $user->id;
        } elseif (! empty($job->installation_staff_ids) && is_array($job->installation_staff_ids)) {
            $isEligible = in_array($user->id, $job->installation_staff_ids, true);
        }

        abort_unless($isEligible, 403, 'You are not part of the assigned installation team or authorized to approve/reschedule this date.');

        $validated = $request->validate([
            'decision' => 'required|in:approved,reschedule_requested',
            'reason' => 'nullable|required_if:decision,reschedule_requested|string|max:1000',
        ]);

        $decision = $validated['decision'];
        $reason = $validated['reason'] ?? null;

        if ($decision === 'approved') {
            $job->update([
                'installation_team_status' => 'approved',
                'installation_approved_by' => $user->id,
                'installation_approved_at' => now(),
                'installation_reschedule_reason' => null,
            ]);

            JobNote::create([
                'job_ticket_id' => $job->id,
                'user_id' => $user->id,
                'content' => "Installation team member {$user->name} confirmed & APPROVED the scheduled installation date ({$job->installation_scheduled_date}).",
                'type' => 'status_change',
            ]);
        } else {
            $job->update([
                'installation_team_status' => 'reschedule_requested',
                'installation_reschedule_reason' => $reason,
                'installation_approved_by' => null,
                'installation_approved_at' => null,
            ]);

            JobNote::create([
                'job_ticket_id' => $job->id,
                'user_id' => $user->id,
                'content' => "Installation crew member {$user->name} is busy and requested to RESCHEDULE the install date ({$job->installation_scheduled_date}).\nReason: {$reason}",
                'type' => 'status_change',
            ]);
        }

        NotificationService::notifyInstallationTeamDecision($job, $user, $decision, $reason);

        $msg = $decision === 'approved'
            ? 'Installation schedule successfully approved!'
            : 'Reschedule request submitted. Staff and administrators have been alerted.';

        return redirect()->back()->with('success', $msg);
    }

    /**
     * Complete On-Site phase: upload site images, log note, record field measurement duration,
     * and transition the job to 'Measurement Completed'.
     */
    public function completeOnSite(Request $request, JobTicket $job): RedirectResponse
    {
        $user = $request->user();
        abort_unless(
            $user->isAdmin() || $user->hasPermission('measurements.complete_on_site') || $user->hasPermission('workflow.change_stage') || $user->hasPermission('notes.create'),
            403,
            'You do not have permission to complete the on-site measurement phase.'
        );

        $validated = $request->validate([
            'note' => 'nullable|string|max:3000',
            'photos' => 'nullable|array',
            'photos.*' => 'nullable|file|mimes:jpeg,jpg,png,webp,heic,heif,pdf|max:25600',
            'measurement_hours' => 'required|numeric|min:0.01|max:999.99',
            'measurement_staff_id' => 'nullable|exists:users,id',
            'measurement_date' => 'nullable|date',
            'confirmed' => 'nullable|boolean',
            'confirmed_by_name' => 'nullable|string|max:255',
            'send_email' => 'nullable|boolean',
            'recipient_email' => 'nullable|required_if:send_email,true|email|max:255',
            'recipient_name' => 'nullable|string|max:255',
            'email_subject' => 'nullable|required_if:send_email,true|string|max:255',
            'email_body' => 'nullable|required_if:send_email,true|string',
            'photo_captions' => 'nullable|array',
            'photo_captions.*' => 'nullable|string|max:255',
        ], [
            'measurement_hours.required' => 'On-site labor time is compulsory. Please record the hours spent on site.',
            'measurement_hours.min' => 'On-site labor time must be at least 0.01 hours.',
        ]);

        $hasPhotos = $request->hasFile('photos');
        $hasExistingPhotos = $job->attachments()->where(function ($q): void {
            $q->where('file_type', 'photo')
                ->orWhereNull('file_type');
        })->exists();

        if (! $hasPhotos && ! $hasExistingPhotos) {
            return redirect()->back()
                ->withErrors(['photos' => 'Site photos are compulsory. Please snap or upload at least one site photo before completing.'])
                ->withInput();
        }

        if ($hasPhotos) {
            abort_unless($user->hasPermission('photos.upload'), 403, 'You do not have permission to upload photos.');
        }

        $rawNote = isset($validated['note']) ? trim((string) $validated['note']) : '';

        // 1. Locate the target "Measurement Completed" stage
        $targetStage = WorkflowStage::where('slug', 'measurement-completed')
            ->orWhere('id', 3)
            ->orWhere('name', 'like', '%Measurement Completed%')
            ->first();

        abort_if(! $targetStage, 500, 'Measurement Completed workflow stage not found.');

        $oldStage = $job->currentStage;
        $oldStageName = $oldStage ? $oldStage->name : 'On Site';

        // 2. Upload photos and create JobAttachments
        $photoCount = 0;
        $firstAttachment = null;
        $photoAttachments = [];

        if ($hasPhotos) {
            $photoFiles = $request->file('photos');
            if (! is_array($photoFiles)) {
                $photoFiles = [$photoFiles];
            }
            $photoCount = count($photoFiles);
            $photoCaptions = $request->input('photo_captions', []);

            foreach ($photoFiles as $photoIndex => $photoFile) {
                if ($photoFile && $photoFile->isValid()) {
                    $customCaption = ! empty($photoCaptions[$photoIndex]) ? trim((string) $photoCaptions[$photoIndex]) : null;
                    $path = MediaStorageService::storePublicFile($photoFile, 'job_photos');
                    $attachment = JobAttachment::create([
                        'job_ticket_id' => $job->id,
                        'user_id' => $user->id,
                        'file_path' => $path,
                        'file_name' => $photoFile->getClientOriginalName(),
                        'file_type' => 'photo',
                        'file_size' => $photoFile->getSize(),
                        'caption' => $customCaption ?: 'On-site survey photo / site measurement snapshot',
                    ]);
                    $photoAttachments[] = $attachment;
                    if (! $firstAttachment) {
                        $firstAttachment = $attachment;
                    }
                }
            }
        }

        // 3. Optional client email dispatch
        $emailSent = false;
        if (! empty($validated['send_email']) && ! empty($validated['recipient_email'])) {
            $recipientEmail = $validated['recipient_email'];
            $recipientName = $validated['recipient_name'] ?? ($job->contact_person || $job->client_name);
            $subject = $validated['email_subject'] ?? "Site Survey & Measurement Completed: Job #{$job->job_number} - HS Creations";
            $messageBody = $validated['email_body'] ?? "We are pleased to inform you that our technicians have completed the on-site survey and measurements for your job #{$job->job_number} ({$job->title}).";
            $confirmedByName = $validated['confirmed_by_name'] ?? $user->name;

            try {
                Mail::to($recipientEmail)->send(new JobStageUpdatedMail(
                    $job,
                    $targetStage,
                    $subject,
                    $messageBody,
                    $confirmedByName,
                    null
                ));

                JobStageEmail::create([
                    'job_ticket_id' => $job->id,
                    'workflow_stage_id' => $targetStage->id,
                    'email_type' => 'stage_update',
                    'sent_by' => $user->id,
                    'recipient_email' => $recipientEmail,
                    'recipient_name' => $recipientName,
                    'subject' => $subject,
                    'body_content' => $messageBody,
                    'sent_at' => now(),
                    'status' => 'sent',
                ]);

                $emailSent = true;
            } catch (\Throwable $e) {
                report($e);
            }
        }

        // 3. Compose comprehensive timeline note
        $noteContent = "Completed on-site measurement and survey by {$user->name}.";
        if ($photoCount > 0) {
            $noteContent .= "\nUploaded {$photoCount} on-site photo(s).";
        }
        if (! empty($rawNote)) {
            $noteContent .= "\n\nOn-Site Notes:\n{$rawNote}";
        }

        // 4. Record field measurement duration if supplied
        $hoursSpent = null;
        if (! empty($validated['measurement_hours']) && (float) $validated['measurement_hours'] > 0) {
            $hoursSpent = (float) $validated['measurement_hours'];

            $assignedMeasurementStaffId = null;
            if (! empty($job->measurement_staff_ids) && is_array($job->measurement_staff_ids) && count($job->measurement_staff_ids) > 0) {
                $assignedMeasurementStaffId = (int) $job->measurement_staff_ids[0];
            } elseif ($job->measurementTeam?->leader_id) {
                $assignedMeasurementStaffId = (int) $job->measurementTeam->leader_id;
            } elseif ($job->measurementTeam && $job->measurementTeam->members()->exists()) {
                $assignedMeasurementStaffId = (int) $job->measurementTeam->members()->first()->id;
            }

            $staffId = $assignedMeasurementStaffId
                ?: (! empty($validated['measurement_staff_id'])
                    ? (int) $validated['measurement_staff_id']
                    : ($job->assigned_to ?: $user->id));

            $measDate = ! empty($validated['measurement_date']) ? $validated['measurement_date'] : now()->toDateString();

            JobMeasurementLog::create([
                'job_ticket_id' => $job->id,
                'user_id' => $user->id,
                'staff_id' => $staffId,
                'hours_spent' => $hoursSpent,
                'measurement_date' => $measDate,
                'notes' => $rawNote ?: 'On-site survey completed.',
                'stage_from_id' => $job->current_stage_id,
                'stage_to_id' => $targetStage->id,
            ]);

            $job->increment('actual_hours', $hoursSpent);

            $staffModel = User::find($staffId);
            $staffName = $staffModel?->name ?: $user->name;
            $noteContent .= "\nField time logged: {$hoursSpent} hrs on site by {$staffName}.";
        }

        // 5. Create timeline note and link attachments
        $timelineNote = JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $user->id,
            'content' => $noteContent,
            'type' => 'status_change',
        ]);

        foreach ($photoAttachments as $attachment) {
            $attachment->update(['job_note_id' => $timelineNote->id]);
        }

        // 6. Transition stage to "Measurement Completed"
        $job->transitionToStage($targetStage, $user->id, $rawNote ?: 'On-site visit completed.');

        // 7. Dispatch notifications
        if ($photoCount > 0) {
            NotificationService::notifyPhotoUploaded($job, $user, $photoCount, $firstAttachment);
        }
        NotificationService::notifyStageChanged($job, $user, $oldStageName, $targetStage->name);

        $successMessage = "On-site survey finished! {$photoCount} photo(s) saved, and job moved to '{$targetStage->name}'.";

        return redirect()->back()->with('success', $successMessage);
    }

    /**
     * Reopen or redo on-site survey (Admin only).
     * Transitions the job back to the 'On Site' workflow stage.
     */
    public function redoOnSite(Request $request, JobTicket $job): RedirectResponse
    {
        abort_unless($request->user()->isAdmin(), 403, 'Only administrators can reopen or redo the site survey.');

        $onSiteStage = WorkflowStage::where('slug', 'on-site')
            ->orWhere('name', 'like', '%On Site%')
            ->first();

        abort_if(! $onSiteStage, 500, 'On Site workflow stage not found.');

        $oldStage = $job->currentStage;
        $oldStageName = $oldStage ? $oldStage->name : 'Measurement Completed';

        $job->update([
            'current_stage_id' => $onSiteStage->id,
        ]);

        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $request->user()->id,
            'content' => "Site survey reopened / redo initiated by Admin {$request->user()->name}. Stage returned to '{$onSiteStage->name}'.",
            'type' => 'status_change',
        ]);

        NotificationService::notifyStageChanged($job, $request->user(), $oldStageName, $onSiteStage->name);

        return redirect()->back()->with('success', "Site survey reopened. Job returned to '{$onSiteStage->name}'.");
    }

    /**
     * Add a note / update with optional mobile photo uploads.
     */
    public function addNote(Request $request, JobTicket $job): RedirectResponse
    {
        abort_unless($request->user()->hasPermission('notes.create'), 403, 'You do not have permission to post notes.');

        $validated = $request->validate([
            'content' => 'nullable|string|max:3000',
            'type' => 'nullable|in:note,time_log,status_change',
            'additional_hours' => 'nullable|numeric|min:0|max:24',
            'photos' => 'nullable|array',
            'photos.*' => 'nullable|file|mimes:jpeg,jpg,png,webp,heic,heif,pdf|max:25600',
        ]);

        $hasPhotos = $request->hasFile('photos');
        if ($hasPhotos) {
            abort_unless($request->user()->hasPermission('photos.upload'), 403, 'You do not have permission to upload photos.');
        }

        $hours = ! empty($validated['additional_hours']) && (float) $validated['additional_hours'] > 0
            ? (float) $validated['additional_hours']
            : null;
        $rawContent = isset($validated['content']) ? trim((string) $validated['content']) : '';

        if ($rawContent === '' && ! $hasPhotos && ! $hours) {
            return redirect()->back()->withErrors([
                'content' => 'Please enter a note or upload a photo to post an update.',
            ]);
        }

        if ($rawContent === '') {
            if ($hasPhotos && $hours) {
                $content = "Uploaded on-site photos and logged {$hours} hrs.";
            } elseif ($hasPhotos) {
                $content = 'Uploaded on-site photos.';
            } else {
                $content = "Logged {$hours} work hours.";
            }
        } else {
            $content = $rawContent;
        }

        $note = JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $request->user()->id,
            'content' => $content,
            'type' => $validated['type'] ?? ($hours ? 'time_log' : 'note'),
        ]);

        if ($hours) {
            $job->increment('actual_hours', $hours);
        }

        $firstAttachment = null;
        // Attach photos if uploaded
        if ($hasPhotos) {
            $photoFiles = $request->file('photos');
            if (! is_array($photoFiles)) {
                $photoFiles = [$photoFiles];
            }
            foreach ($photoFiles as $photoFile) {
                if ($photoFile && $photoFile->isValid()) {
                    $path = MediaStorageService::storePublicFile($photoFile, 'job_photos');
                    $attachment = JobAttachment::create([
                        'job_ticket_id' => $job->id,
                        'job_note_id' => $note->id,
                        'user_id' => $request->user()->id,
                        'file_path' => $path,
                        'file_name' => $photoFile->getClientOriginalName(),
                        'file_type' => 'photo',
                        'file_size' => $photoFile->getSize(),
                    ]);
                    if (! $firstAttachment) {
                        $firstAttachment = $attachment;
                    }
                }
            }

            NotificationService::notifyPhotoUploaded($job, $request->user(), count($photoFiles), $firstAttachment);
        }

        // Detect tagged staff (from explicit array or parsed @[Name](id) or @Name from content)
        $explicitTaggedIds = $request->input('tagged_user_ids', []);
        $taggedUserIds = is_array($explicitTaggedIds) ? array_map('intval', $explicitTaggedIds) : [];

        // Also regex match any @[Name](id) or @id patterns from content if provided
        if (preg_match_all('/@\[([^\]]+)\]\((\d+)\)/', $rawContent, $matches)) {
            foreach ($matches[2] as $matchedId) {
                $taggedUserIds[] = (int) $matchedId;
            }
        }

        $taggedUserIds = array_unique(array_filter($taggedUserIds));
        $taggedUsers = [];
        if (! empty($taggedUserIds)) {
            $taggedUsers = User::whereIn('id', $taggedUserIds)->get()->all();
            if (! empty($taggedUsers)) {
                NotificationService::notifyStaffMentioned($job, $request->user(), $note, $taggedUsers);
            }
        }

        if (! empty($rawContent)) {
            NotificationService::notifyNoteAdded($job, $request->user(), $note);
        }

        $msg = 'Update & photos added to job timeline.';
        if (! empty($taggedUsers)) {
            $names = implode(', ', array_map(fn ($u) => $u->name, $taggedUsers));
            $msg = "Update posted and tagged staff ({$names}) notified.";
        }

        return redirect()->back()->with('success', $msg);
    }

    /**
     * Direct photo upload endpoint from mobile phone camera or gallery.
     */
    public function uploadPhoto(Request $request, JobTicket $job): RedirectResponse
    {
        abort_unless($request->user()->hasPermission('photos.upload'), 403, 'You do not have permission to upload photos.');

        $request->validate([
            'photos' => 'required|array|min:1',
            'photos.*' => 'required|image|max:12288',
            'caption' => 'nullable|string|max:255',
            'photo_captions' => 'nullable|array',
            'photo_captions.*' => 'nullable|string|max:255',
        ]);

        $note = JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $request->user()->id,
            'content' => $request->caption ?? 'Uploaded on-site photos via mobile camera.',
            'type' => 'note',
        ]);

        $firstAttachment = null;
        $photos = $request->file('photos');
        $photoCaptions = $request->input('photo_captions', []);
        foreach ($photos as $photoIndex => $photoFile) {
            if ($photoFile->isValid()) {
                $customCaption = ! empty($photoCaptions[$photoIndex]) ? trim((string) $photoCaptions[$photoIndex]) : $request->caption;
                $path = MediaStorageService::storePublicFile($photoFile, 'job_photos');
                $attachment = JobAttachment::create([
                    'job_ticket_id' => $job->id,
                    'job_note_id' => $note->id,
                    'user_id' => $request->user()->id,
                    'file_path' => $path,
                    'file_name' => $photoFile->getClientOriginalName(),
                    'file_type' => 'photo',
                    'file_size' => $photoFile->getSize(),
                    'caption' => $customCaption,
                ]);
                if (! $firstAttachment) {
                    $firstAttachment = $attachment;
                }
            }
        }

        NotificationService::notifyPhotoUploaded($job, $request->user(), count($photos), $firstAttachment);

        return redirect()->back()->with('success', 'Photos uploaded successfully!');
    }

    /**
     * Archive the specified job order in storage (soft delete).
     * All history, attachments, notes, and materials remain intact.
     */
    public function destroy(Request $request, JobTicket $job): RedirectResponse
    {
        abort_unless($request->user()->isAdmin() || $request->user()->hasPermission('jobs.archive'), 403, 'Only administrators and authorized personnel can archive jobs.');

        $jobNumber = $job->job_number;

        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $request->user()->id,
            'content' => "Job {$jobNumber} was archived by {$request->user()->name}.",
            'type' => 'status_change',
        ]);

        $job->delete();

        return redirect()->route('jobs.index')->with('success', "Job {$jobNumber} archived successfully.");
    }

    /**
     * Restore / unarchive a previously archived job order.
     */
    public function restore(Request $request, JobTicket $job): RedirectResponse
    {
        abort_unless($request->user()->isAdmin() || $request->user()->hasPermission('jobs.archive'), 403, 'Only administrators and authorized personnel can unarchive jobs.');

        $job->restore();

        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $request->user()->id,
            'content' => "Job {$job->job_number} was unarchived and restored by {$request->user()->name}.",
            'type' => 'status_change',
        ]);

        return redirect()->back()->with('success', "Job {$job->job_number} unarchived successfully.");
    }

    /**
     * Delete a specific note from a job ticket (Admin only).
     */
    public function deleteNote(Request $request, JobTicket $job, JobNote $note): RedirectResponse
    {
        if (! $request->user()->isAdmin()) {
            abort(403, 'Only administrators can delete notes.');
        }

        abort_if($note->job_ticket_id !== $job->id, 404);

        $note->delete();

        return redirect()->back()->with('success', 'Note deleted successfully.');
    }

    /**
     * Delete a specific photo attachment from a job ticket (Admin only).
     */
    public function deleteAttachment(Request $request, JobTicket $job, JobAttachment $attachment): RedirectResponse
    {
        if (! $request->user()->isAdmin()) {
            abort(403, 'Only administrators can delete attachments.');
        }

        abort_if($attachment->job_ticket_id !== $job->id, 404);

        MediaStorageService::deletePublicFile($attachment->file_path);

        $attachment->delete();

        return redirect()->back()->with('success', 'Attachment removed successfully.');
    }

    /**
     * Preview measurement SMS parameters, driving travel time, and recommended message.
     */
    public function measurementSmsPreview(JobTicket $job, TravelTimeService $travelTimeService, SmsBroadcastService $smsService): JsonResponse
    {
        $recipientPhone = $smsService->normalizePhoneNumber($job->phone_number ?: $job->client_phone);
        $recipientName = $job->contact_person ?: ($job->client_name ?: 'Customer');
        $siteAddress = $job->location ?: 'your site';

        $drivingDurationText = null;
        $drivingDistanceText = null;
        $estimatedArrival = null;

        if (! empty($job->location)) {
            try {
                $travelData = $travelTimeService->calculate($job->location);
                if (! empty($travelData['success']) && ! empty($travelData['driving'])) {
                    $drivingDurationText = $travelData['driving']['duration_text'] ?? null;
                    $drivingDistanceText = $travelData['driving']['distance_text'] ?? null;
                    $durationSec = (int) ($travelData['driving']['duration_seconds'] ?? 0);
                    if ($durationSec > 0) {
                        $estimatedArrival = now()->addSeconds($durationSec)->format('g:i A');
                    }
                }
            } catch (\Throwable $e) {
                // Non-blocking fallback
            }
        }

        $company = Cache::get('hs_company_settings', SettingsController::DEFAULT_COMPANY);
        $companyName = $company['name'] ?? 'HS Creations';
        $companyPhone = $company['phone'] ?? '+61 400 000 000';

        $etaPhrase = $drivingDurationText
            ? "approx. {$drivingDurationText}".($estimatedArrival ? " (ETA ~{$estimatedArrival})" : '')
            : 'shortly';

        $defaultMessage = "Hi {$recipientName}, this is {$companyName}. Our technician is on the way to {$siteAddress} for your site measurement. Estimated travel time is {$etaPhrase}. If you need to reach us, please call {$companyPhone}. Thank you!";

        return response()->json([
            'recipient_phone' => $job->phone_number ?: ($job->client_phone ?: ''),
            'normalized_phone' => $recipientPhone,
            'recipient_name' => $recipientName,
            'site_address' => $siteAddress,
            'driving_duration_text' => $drivingDurationText,
            'driving_distance_text' => $drivingDistanceText,
            'estimated_arrival' => $estimatedArrival,
            'default_message' => $defaultMessage,
            'is_sms_configured' => $smsService->isConfigured(),
        ]);
    }

    /**
     * Dispatch 'On Our Way for Measurement' SMS notification to customer.
     */
    public function sendMeasurementSms(Request $request, JobTicket $job, SmsBroadcastService $smsService): RedirectResponse|JsonResponse
    {
        $user = $request->user();

        // Authorization check
        $canSend = $user->isAdmin()
            || $job->assigned_to === $user->id
            || $job->measurement_claimed_by === $user->id
            || (is_array($job->measurement_staff_ids) && in_array($user->id, $job->measurement_staff_ids))
            || $user->hasPermission('jobs.edit')
            || $user->hasPermission('measurements.assign');

        if (! $canSend) {
            if ($request->wantsJson()) {
                return response()->json(['success' => false, 'message' => 'Unauthorized to send customer notifications for this job.'], 403);
            }
            abort(403, 'Unauthorized to send customer notifications for this job.');
        }

        $validated = $request->validate([
            'recipient_phone' => ['required', 'string', 'max:50'],
            'recipient_name' => ['nullable', 'string', 'max:150'],
            'message' => ['required', 'string', 'max:1000'],
            'travel_duration_text' => ['nullable', 'string', 'max:100'],
            'travel_distance_text' => ['nullable', 'string', 'max:100'],
        ]);

        $smsResult = $smsService->send(
            to: $validated['recipient_phone'],
            message: $validated['message'],
            ref: $job->job_number
        );

        $recipientDisplay = ! empty($validated['recipient_name'])
            ? "{$validated['recipient_name']} ({$validated['recipient_phone']})"
            : $validated['recipient_phone'];

        // Audit log in job_sms_logs
        JobSmsLog::create([
            'job_ticket_id' => $job->id,
            'user_id' => $user->id,
            'recipient_phone' => $smsResult['number'] ?? $validated['recipient_phone'],
            'recipient_name' => $validated['recipient_name'] ?? ($job->contact_person ?: $job->client_name),
            'message' => $validated['message'],
            'sms_type' => 'measurement_on_the_way',
            'travel_duration_text' => $validated['travel_duration_text'] ?? null,
            'travel_distance_text' => $validated['travel_distance_text'] ?? null,
            'status' => $smsResult['success'] ? 'sent' : ($smsResult['status'] ?? 'failed'),
            'gateway_ref' => $smsResult['reference'] ?? null,
            'gateway_response' => $smsResult['raw_response'] ?? null,
            'error_message' => $smsResult['error'] ?? null,
        ]);

        // Activity timeline note in job_notes
        if ($smsResult['success']) {
            $etaNote = ! empty($validated['travel_duration_text'])
                ? " (Driving ETA: {$validated['travel_duration_text']})"
                : '';

            JobNote::create([
                'job_ticket_id' => $job->id,
                'user_id' => $user->id,
                'author_name' => $user->name,
                'author_role' => $user->role,
                'content' => "📱 Sent 'On Our Way for Measurement' SMS to {$recipientDisplay}{$etaNote}:\n\"{$validated['message']}\"",
                'type' => 'sms_notification',
            ]);

            $successMsg = "SMS 'On Our Way' sent to {$validated['recipient_phone']} successfully!";

            if ($request->wantsJson()) {
                return response()->json([
                    'success' => true,
                    'message' => $successMsg,
                ]);
            }

            return redirect()->back()->with('success', $successMsg);
        }

        // Failure handling
        JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $user->id,
            'author_name' => $user->name,
            'author_role' => $user->role,
            'content' => "⚠️ Failed to send SMS to {$recipientDisplay}: {$smsResult['error']}",
            'type' => 'sms_notification',
        ]);

        $errorMsg = $smsResult['error'] ?? 'Failed to send SMS.';

        if ($request->wantsJson()) {
            return response()->json([
                'success' => false,
                'message' => $errorMsg,
            ], 422);
        }

        return redirect()->back()->with('error', $errorMsg);
    }
}
