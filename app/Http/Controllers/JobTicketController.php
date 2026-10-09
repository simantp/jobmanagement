<?php

namespace App\Http\Controllers;

use App\Mail\JobStageUpdatedMail;
use App\Models\Client;
use App\Models\JobAttachment;
use App\Models\JobDesignProof;
use App\Models\JobMeasurementLog;
use App\Models\JobNote;
use App\Models\JobStageEmail;
use App\Models\JobTicket;
use App\Models\Team;
use App\Models\User;
use App\Models\WorkflowStage;
use App\Services\MediaStorageService;
use App\Services\NotificationService;
use App\Services\TravelTimeService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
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
        $filters = $request->only(['search', 'status', 'priority', 'assigned_to', 'stage_id', 'team_id', 'days_filter', 'sort_by', 'sort_dir', 'view_mode', 'archived']);

        $query = JobTicket::query()
            ->with(['assignedUser:id,name,email,department', 'creator:id,name', 'attachments', 'currentStage', 'team:id,name,type,specialty,color']);

        // Exclude unconfirmed leads from the Jobs view
        $query->where('status', '!=', 'lead');

        // If staff and request specifies 'my_jobs', filter by current user
        if ($request->input('scope') === 'mine' || ($user->isStaff() && $request->input('scope') !== 'all')) {
            $query->where('assigned_to', $user->id);
        }

        $query->filter($filters);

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

        $activeCountQuery = JobTicket::where('status', '!=', 'lead');
        $archivedCountQuery = JobTicket::onlyTrashed()->where('status', '!=', 'lead');

        if ($request->input('scope') === 'mine' || ($user->isStaff() && $request->input('scope') !== 'all')) {
            $activeCountQuery->where('assigned_to', $user->id);
            $archivedCountQuery->where('assigned_to', $user->id);
        }

        $activeJobsCount = $activeCountQuery->count();
        $archivedJobsCount = $archivedCountQuery->count();

        $staffMembers = User::where('is_active', true)
            ->select('id', 'name', 'email', 'role', 'department')
            ->orderBy('name')
            ->get();

        $workflowStages = WorkflowStage::active()->get();
        $teams = Team::where('is_active', true)->with(['leader:id,name', 'members:id,name'])->get(['id', 'name', 'type', 'specialty', 'color', 'leader_id']);

        return Inertia::render('Jobs/Index', [
            'jobs' => $jobs,
            'filters' => $filters,
            'scope' => $request->input('scope', $user->isAdmin() ? 'all' : 'mine'),
            'activeJobsCount' => $activeJobsCount,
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
            foreach ($request->file('photos') as $photoFile) {
                if ($photoFile->isValid()) {
                    $path = MediaStorageService::storePublicFile($photoFile, 'job_photos');
                    JobAttachment::create([
                        'job_ticket_id' => $ticket->id,
                        'job_note_id' => $initialNote->id,
                        'user_id' => $user->id,
                        'file_path' => $path,
                        'file_name' => $photoFile->getClientOriginalName(),
                        'file_type' => 'photo',
                        'file_size' => $photoFile->getSize(),
                        'caption' => 'Initial lead photo / site snapshot',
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
            'assignedUser:id,name,email,department,phone',
            'team.leader:id,name,email,department',
            'team.members:id,name,email,department',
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
            ->select('id', 'name', 'email', 'role', 'department')
            ->orderBy('name')
            ->get();

        $workflowStages = WorkflowStage::active()->get();
        $teams = Team::where('is_active', true)->with(['leader:id,name', 'members:id,name'])->get();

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

        // Staff can update status, actual hours, notes
        if ($user->isStaff()) {
            abort_unless($user->hasPermission('jobs.edit'), 403, 'You do not have permission to edit jobs.');

            $validated = $request->validate([
                'status' => 'nullable|in:lead,pending,in_progress,completed,on_hold,cancelled',
                'actual_hours' => 'nullable|numeric|min:0|max:999.99',
            ]);

            $statusChanged = isset($validated['status']) && $validated['status'] !== $job->status;
            $oldStatus = $job->status;

            $job->update(array_filter($validated, fn ($val) => $val !== null));

            if ($statusChanged) {
                JobNote::create([
                    'job_ticket_id' => $job->id,
                    'user_id' => $user->id,
                    'content' => "Status changed from '{$oldStatus}' to '{$validated['status']}' by {$user->name}.",
                    'type' => 'status_change',
                ]);
            }

            return redirect()->back()->with('success', 'Job progress updated successfully.');
        }

        // Admin can update everything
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
        abort_unless($user->hasPermission('workflow.change_stage'), 403, 'You do not have permission to advance workflow stages.');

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
            'design_files.*' => 'file|max:35840',
            'measurement_hours' => 'nullable|numeric|min:0.01|max:999.99',
            'measurement_staff_id' => 'nullable|exists:users,id',
            'measurement_date' => 'nullable|date',
            'measurement_notes' => 'nullable|string|max:1000',
        ]);

        $stage = WorkflowStage::findOrFail($validated['stage_id']);
        $oldStage = $job->currentStage;
        $stageChanged = $job->current_stage_id !== $stage->id;
        $oldStageName = $oldStage ? $oldStage->name : 'Initial';

        if ($stageChanged) {
            $job->transitionToStage($stage, $user->id, $validated['notes'] ?? null);
        }

        // Check if advancing to Design Sent for Approval or if design files are uploaded
        $designProof = null;
        $hasDesignFiles = $request->hasFile('design_files');
        $isDesignApprovalStage = $stage->slug === 'design-sent-for-approval' || str_contains($stage->slug, 'design-sent');

        if ($isDesignApprovalStage || $hasDesignFiles) {
            $proofCount = JobDesignProof::where('job_ticket_id', $job->id)->count() + 1;
            $proofNumber = "DP-{$job->job_number}-V{$proofCount}";
            $designTitle = $validated['design_title'] ?? "Design Proof #V{$proofCount} - {$job->title}";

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
            $staffId = ! empty($validated['measurement_staff_id'])
                ? (int) $validated['measurement_staff_id']
                : ($job->assigned_to ?: $user->id);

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
        if ($measurementLog) {
            $staffName = $staffMember?->name ?: $user->name;
            $content .= "\nField measurement recorded: {$hoursSpent} hrs on site by {$staffName} on {$measurementDate}.";
            if ($measNotes) {
                $content .= "\nMeasurement Notes: {$measNotes}";
            }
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
        if ($emailSent) {
            $successMsg .= " Client notification email sent to {$validated['recipient_email']}.";
        }

        return redirect()->back()->with('success', $successMsg);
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
        ]);

        $note = JobNote::create([
            'job_ticket_id' => $job->id,
            'user_id' => $request->user()->id,
            'content' => $request->caption ?? 'Uploaded on-site photos via mobile camera.',
            'type' => 'note',
        ]);

        $firstAttachment = null;
        $photos = $request->file('photos');
        foreach ($photos as $photoFile) {
            if ($photoFile->isValid()) {
                $path = MediaStorageService::storePublicFile($photoFile, 'job_photos');
                $attachment = JobAttachment::create([
                    'job_ticket_id' => $job->id,
                    'job_note_id' => $note->id,
                    'user_id' => $request->user()->id,
                    'file_path' => $path,
                    'file_name' => $photoFile->getClientOriginalName(),
                    'file_type' => 'photo',
                    'file_size' => $photoFile->getSize(),
                    'caption' => $request->caption,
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
}
