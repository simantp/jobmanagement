<?php

namespace App\Services;

use App\Models\AppNotification;
use App\Models\ChatChannel;
use App\Models\ChatMessage;
use App\Models\JobAttachment;
use App\Models\JobNote;
use App\Models\JobTicket;
use App\Models\Team;
use App\Models\User;
use Illuminate\Support\Str;

class NotificationService
{
    /**
     * Dispatch an in-app notification to appropriate recipients.
     * Rule: Admin receives ALL notifications.
     * Related Staff/User receives ONLY related job or lead notifications.
     * Actor is excluded from receiving their own notification.
     *
     * @param  array<string, mixed>  $data
     */
    public static function notifyJobEvent(
        JobTicket $job,
        ?User $actor,
        string $type,
        string $title,
        string $message,
        string $actionUrl,
        array $data = []
    ): void {
        // 1. All active Administrators
        $adminIds = User::where('role', 'admin')
            ->where('is_active', true)
            ->pluck('id')
            ->all();

        // 2. Related Staff / Users for this specific job/lead
        $relatedUserIds = [];
        if ($job->assigned_to) {
            $relatedUserIds[] = $job->assigned_to;
        }
        if ($job->created_by) {
            $relatedUserIds[] = $job->created_by;
        }

        // Combine all eligible recipient user IDs
        $recipientIds = array_unique(array_merge($adminIds, $relatedUserIds));

        // Exclude the acting user who triggered the event
        if ($actor) {
            $recipientIds = array_diff($recipientIds, [$actor->id]);
        }

        // Create notification record for each recipient
        foreach ($recipientIds as $recipientId) {
            AppNotification::create([
                'user_id' => $recipientId,
                'job_ticket_id' => $job->id,
                'actor_id' => $actor?->id,
                'type' => $type,
                'title' => $title,
                'message' => $message,
                'action_url' => $actionUrl,
                'data' => $data,
            ]);
        }
    }

    /**
     * Notify when a staff member, team member, or department head is tagged/mentioned via @ in a job note.
     *
     * @param  list<User>  $taggedUsers
     */
    public static function notifyStaffMentioned(JobTicket $job, User $actor, JobNote $note, array $taggedUsers): void
    {
        $jobType = $job->status === 'lead' ? 'Lead' : 'Job';
        $route = $job->status === 'lead' ? 'leads.show' : 'jobs.show';
        $actionUrl = route($route, $job->id).'#note-'.$note->id;
        $snippet = Str::limit($note->content, 90, '...');

        foreach ($taggedUsers as $taggedUser) {
            if ($taggedUser->id === $actor->id) {
                continue;
            }

            AppNotification::create([
                'user_id' => $taggedUser->id,
                'job_ticket_id' => $job->id,
                'actor_id' => $actor->id,
                'type' => 'staff_mentioned',
                'title' => "You were tagged in {$jobType} #{$job->job_number}",
                'message' => "{$actor->name} mentioned you in an update: \"{$snippet}\"",
                'action_url' => $actionUrl,
                'data' => [
                    'note_id' => $note->id,
                    'job_number' => $job->job_number,
                    'client_name' => $job->client_name,
                    'tagged_user_id' => $taggedUser->id,
                    'actor_name' => $actor->name,
                ],
            ]);
        }
    }

    /**
     * Notify when a note/comment is added.
     */
    public static function notifyNoteAdded(JobTicket $job, User $actor, JobNote $note): void
    {
        $jobType = $job->status === 'lead' ? 'Lead' : 'Job';
        $route = $job->status === 'lead' ? 'leads.show' : 'jobs.show';
        $actionUrl = route($route, $job->id).'#note-'.$note->id;

        $snippet = Str::limit($note->content, 80, '...');

        self::notifyJobEvent(
            job: $job,
            actor: $actor,
            type: 'note_added',
            title: "New Note on {$jobType} #{$job->job_number}",
            message: "{$actor->name} posted: \"{$snippet}\"",
            actionUrl: $actionUrl,
            data: [
                'note_id' => $note->id,
                'job_number' => $job->job_number,
                'client_name' => $job->client_name,
            ]
        );
    }

    /**
     * Notify when on-site photos are uploaded.
     */
    public static function notifyPhotoUploaded(JobTicket $job, User $actor, int $photoCount, ?JobAttachment $firstPhoto = null): void
    {
        $jobType = $job->status === 'lead' ? 'Lead' : 'Job';
        $route = $job->status === 'lead' ? 'leads.show' : 'jobs.show';
        $focusParam = $firstPhoto ? "?focus_photo={$firstPhoto->id}#photo-{$firstPhoto->id}" : '';
        $actionUrl = route($route, $job->id).$focusParam;

        $photoPlural = $photoCount === 1 ? '1 new photo' : "{$photoCount} new photos";
        $photoIdText = $firstPhoto?->photo_number ? " (#{$firstPhoto->photo_number})" : '';

        self::notifyJobEvent(
            job: $job,
            actor: $actor,
            type: 'photo_uploaded',
            title: "Photos Uploaded to {$jobType} #{$job->job_number}",
            message: "{$actor->name} uploaded {$photoPlural}{$photoIdText} for {$job->client_name}.",
            actionUrl: $actionUrl,
            data: [
                'photo_count' => $photoCount,
                'photo_number' => $firstPhoto?->photo_number,
                'job_number' => $job->job_number,
            ]
        );
    }

    /**
     * Notify when workflow stage changes.
     */
    public static function notifyStageChanged(JobTicket $job, User $actor, string $oldStageName, string $newStageName): void
    {
        $jobType = $job->status === 'lead' ? 'Lead' : 'Job';
        $route = $job->status === 'lead' ? 'leads.show' : 'jobs.show';
        $actionUrl = route($route, $job->id);

        self::notifyJobEvent(
            job: $job,
            actor: $actor,
            type: 'stage_changed',
            title: "Workflow Stage Updated: {$newStageName}",
            message: "{$actor->name} transitioned {$jobType} #{$job->job_number} ({$job->client_name}) to {$newStageName}.",
            actionUrl: $actionUrl,
            data: [
                'old_stage' => $oldStageName,
                'new_stage' => $newStageName,
                'job_number' => $job->job_number,
            ]
        );
    }

    /**
     * Notify when status changes (e.g. pending -> in_progress -> completed).
     */
    public static function notifyStatusChanged(JobTicket $job, User $actor, string $oldStatus, string $newStatus): void
    {
        $jobType = $job->status === 'lead' ? 'Lead' : 'Job';
        $route = $job->status === 'lead' ? 'leads.show' : 'jobs.show';
        $actionUrl = route($route, $job->id);

        $readableStatus = ucwords(str_replace('_', ' ', $newStatus));

        self::notifyJobEvent(
            job: $job,
            actor: $actor,
            type: 'status_changed',
            title: "Status Changed: {$readableStatus}",
            message: "{$actor->name} marked {$jobType} #{$job->job_number} as {$readableStatus}.",
            actionUrl: $actionUrl,
            data: [
                'old_status' => $oldStatus,
                'new_status' => $newStatus,
                'job_number' => $job->job_number,
            ]
        );
    }

    /**
     * Notify when client approves a quote online.
     */
    public static function notifyQuoteApproved(JobTicket $job, string $clientName, ?User $actor = null): void
    {
        $actionUrl = route('jobs.show', $job->id);
        $approver = $actor ? $actor->name : $clientName;

        self::notifyJobEvent(
            job: $job,
            actor: $actor,
            type: 'quote_approved',
            title: "Quote Approved for Job #{$job->job_number}",
            message: "{$approver} officially approved the quote for {$job->client_name}.",
            actionUrl: $actionUrl,
            data: [
                'job_number' => $job->job_number,
                'client_name' => $job->client_name,
            ]
        );
    }

    /**
     * Notify when client requests changes or posts a comment on a quote.
     */
    public static function notifyQuoteChangesRequested(JobTicket $job, string $clientName, string $comment): void
    {
        $actionUrl = route('jobs.show', $job->id);
        $snippet = Str::limit($comment, 80, '...');

        self::notifyJobEvent(
            job: $job,
            actor: null,
            type: 'quote_changes_requested',
            title: "Quote Changes Requested: #{$job->job_number}",
            message: "Client {$clientName} commented: \"{$snippet}\"",
            actionUrl: $actionUrl,
            data: [
                'job_number' => $job->job_number,
                'client_name' => $job->client_name,
                'comment' => $comment,
            ]
        );
    }

    /**
     * Notify when client approves a design proof online.
     */
    public static function notifyDesignApproved(JobTicket $job, string $clientName, ?string $proofNumber = null, ?User $actor = null): void
    {
        $actionUrl = route('jobs.show', $job->id);
        $approver = $actor ? $actor->name : $clientName;
        $proofText = $proofNumber ? "Design Proof #{$proofNumber}" : 'Design proof';

        self::notifyJobEvent(
            job: $job,
            actor: $actor,
            type: 'design_approved',
            title: "Design Approved for Job #{$job->job_number}",
            message: "{$approver} officially approved the {$proofText} for {$job->client_name}.",
            actionUrl: $actionUrl,
            data: [
                'job_number' => $job->job_number,
                'client_name' => $job->client_name,
                'proof_number' => $proofNumber,
            ]
        );
    }

    /**
     * Notify when client requests changes or asks for review on a design proof.
     */
    public static function notifyDesignChangesRequested(JobTicket $job, string $clientName, string $feedback, ?string $proofNumber = null): void
    {
        $actionUrl = route('jobs.show', $job->id);
        $snippet = Str::limit($feedback, 80, '...');
        $proofText = $proofNumber ? "Proof #{$proofNumber}" : 'Design Proof';

        self::notifyJobEvent(
            job: $job,
            actor: null,
            type: 'design_changes_requested',
            title: "Design Changes Requested: #{$job->job_number}",
            message: "Client {$clientName} requested changes on {$proofText}: \"{$snippet}\"",
            actionUrl: $actionUrl,
            data: [
                'job_number' => $job->job_number,
                'client_name' => $job->client_name,
                'proof_number' => $proofNumber,
                'feedback' => $feedback,
            ]
        );
    }

    /**
     * Notify when a lead is converted into a confirmed job.
     */
    public static function notifyLeadConverted(JobTicket $job, User $actor): void
    {
        $actionUrl = route('jobs.show', $job->id);

        self::notifyJobEvent(
            job: $job,
            actor: $actor,
            type: 'lead_converted',
            title: "Lead Converted to Job #{$job->job_number}",
            message: "{$actor->name} converted lead for {$job->client_name} into an active work order.",
            actionUrl: $actionUrl,
            data: [
                'job_number' => $job->job_number,
                'client_name' => $job->client_name,
            ]
        );
    }

    /**
     * Notify when a staff specialist is assigned to a job.
     */
    public static function notifyJobAssigned(JobTicket $job, User $assignee, ?User $actor = null): void
    {
        $jobType = $job->status === 'lead' ? 'Lead' : 'Job';
        $route = $job->status === 'lead' ? 'leads.show' : 'jobs.show';
        $actionUrl = route($route, $job->id);

        // Ensure the assigned user explicitly receives a notification even if not admin
        AppNotification::create([
            'user_id' => $assignee->id,
            'job_ticket_id' => $job->id,
            'actor_id' => $actor?->id,
            'type' => 'job_assigned',
            'title' => "Assigned to {$jobType} #{$job->job_number}",
            'message' => ($actor && $actor->id !== $assignee->id)
                ? "{$actor->name} assigned you to {$jobType} #{$job->job_number} ({$job->client_name})."
                : "You were assigned to {$jobType} #{$job->job_number} ({$job->client_name}).",
            'action_url' => $actionUrl,
            'data' => [
                'job_number' => $job->job_number,
                'client_name' => $job->client_name,
            ],
        ]);

        // Also notify all admins if actor was staff or someone else
        $adminIds = User::where('role', 'admin')
            ->where('is_active', true)
            ->where('id', '!=', $assignee->id)
            ->when($actor, fn ($q) => $q->where('id', '!=', $actor->id))
            ->pluck('id');

        foreach ($adminIds as $adminId) {
            AppNotification::create([
                'user_id' => $adminId,
                'job_ticket_id' => $job->id,
                'actor_id' => $actor?->id,
                'type' => 'job_assigned',
                'title' => "Staff Assigned: #{$job->job_number}",
                'message' => "{$assignee->name} was assigned to {$jobType} #{$job->job_number} ({$job->client_name}).",
                'action_url' => $actionUrl,
                'data' => [
                    'assignee_id' => $assignee->id,
                    'job_number' => $job->job_number,
                ],
            ]);
        }
    }

    /**
     * Notify when a site measurement task is assigned to an individual staff, group of staff, or team crew.
     *
     * @param  list<User>  $assignedStaffMembers
     */
    public static function notifyMeasurementTaskAssigned(
        JobTicket $job,
        array $assignedStaffMembers,
        ?Team $team,
        User $actor,
        ?string $instructions = null
    ): void {
        $actionUrl = route('jobs.show', $job->id);
        $locationText = $job->location ? " at {$job->location}" : '';
        $instructionSnippet = $instructions ? "\nNotes: ".Str::limit($instructions, 80) : '';

        $notifiedIds = [];

        foreach ($assignedStaffMembers as $staff) {
            $staffId = $staff instanceof User ? $staff->id : (int) $staff;
            $staffModel = $staff instanceof User ? $staff : User::find($staffId);
            if (! $staffModel) {
                continue;
            }

            $message = $team
                ? "{$actor->name} assigned your crew '{$team->name}' to conduct site measurement for #{$job->job_number} ({$job->client_name}){$locationText}.{$instructionSnippet}"
                : "{$actor->name} assigned you to conduct site measurement for #{$job->job_number} ({$job->client_name}){$locationText}.{$instructionSnippet}";

            AppNotification::create([
                'user_id' => $staffModel->id,
                'job_ticket_id' => $job->id,
                'actor_id' => $actor->id,
                'type' => 'measurement_assigned',
                'title' => "Measurement Task Assigned: #{$job->job_number}",
                'message' => $message,
                'action_url' => $actionUrl,
                'data' => [
                    'job_number' => $job->job_number,
                    'client_name' => $job->client_name,
                    'location' => $job->location,
                    'team_id' => $team?->id,
                    'team_name' => $team?->name,
                    'instructions' => $instructions,
                ],
            ]);

            $notifiedIds[] = $staffModel->id;
        }

        // Also notify administrators who are not the actor and not already notified as assignees
        $adminIds = User::where('role', 'admin')
            ->where('is_active', true)
            ->where('id', '!=', $actor->id)
            ->whereNotIn('id', $notifiedIds)
            ->pluck('id');

        $targetSummary = $team
            ? "team '{$team->name}'"
            : (count($assignedStaffMembers) === 1
                ? (reset($assignedStaffMembers)->name ?? 'staff')
                : count($assignedStaffMembers).' staff members');

        foreach ($adminIds as $adminId) {
            AppNotification::create([
                'user_id' => $adminId,
                'job_ticket_id' => $job->id,
                'actor_id' => $actor->id,
                'type' => 'measurement_assigned',
                'title' => "Site Measurement Assigned: #{$job->job_number}",
                'message' => "{$actor->name} assigned site measurement for #{$job->job_number} ({$job->client_name}) to {$targetSummary}.",
                'action_url' => $actionUrl,
                'data' => [
                    'job_number' => $job->job_number,
                    'client_name' => $job->client_name,
                    'team_id' => $team?->id,
                ],
            ]);
        }
    }

    /**
     * Notify group members when a new chat message is posted.
     */
    public static function notifyGroupChatMessage(ChatChannel $channel, ChatMessage $message, User $sender): void
    {
        $mentionIds = is_array($message->mentions) ? array_map('intval', $message->mentions) : [];

        // Eligible recipients: All members of this channel (or any mentioned user) excluding the sender
        $recipients = $channel->members()
            ->where('users.id', '!=', $sender->id)
            ->withPivot('is_muted')
            ->get()
            ->filter(function ($member) use ($mentionIds) {
                $isMentioned = in_array((int) $member->id, $mentionIds, true);
                $isMuted = (bool) ($member->pivot?->is_muted ?? false);

                return $isMentioned || ! $isMuted;
            });

        $snippet = Str::limit($message->message, 90, '...');
        $channelTitle = $channel->name;

        foreach ($recipients as $recipient) {
            $isMentioned = in_array((int) $recipient->id, $mentionIds, true);

            AppNotification::create([
                'user_id' => $recipient->id,
                'job_ticket_id' => $channel->job_ticket_id,
                'actor_id' => $sender->id,
                'type' => $isMentioned ? 'chat_mention' : 'chat_message',
                'title' => $isMentioned
                    ? "📣 {$sender->name} tagged you in #{$channelTitle}"
                    : "💬 New message in #{$channelTitle}",
                'message' => $isMentioned
                    ? "{$sender->name} mentioned you: {$snippet}"
                    : "{$sender->name}: {$snippet}",
                'action_url' => route('dashboard')."?open_chat={$channel->id}",
                'data' => [
                    'channel_id' => $channel->id,
                    'channel_name' => $channel->name,
                    'channel_type' => $channel->type,
                    'message_id' => $message->id,
                    'sender_name' => $sender->name,
                    'is_mention' => $isMentioned,
                ],
            ]);
        }
    }

    /**
     * Dispatch notification when job transitions to Design stage with staff / group / team assignment.
     *
     * @param  list<User>  $assignedStaffMembers
     */
    public static function notifyDesignTaskAssigned(
        JobTicket $job,
        array $assignedStaffMembers,
        ?Team $team,
        User $actor,
        ?string $instructions = null
    ): void {
        $actionUrl = route('jobs.show', $job->id);
        $instructionSnippet = $instructions ? "\nBrief: ".Str::limit($instructions, 80) : '';

        $notifiedIds = [];

        foreach ($assignedStaffMembers as $staff) {
            $staffId = $staff instanceof User ? $staff->id : (int) $staff;
            $staffModel = $staff instanceof User ? $staff : User::find($staffId);
            if (! $staffModel) {
                continue;
            }

            $message = $team
                ? "{$actor->name} assigned design task for #{$job->job_number} ({$job->title}) to your team '{$team->name}'. You can claim this task in your dashboard.{$instructionSnippet}"
                : "{$actor->name} assigned design task for #{$job->job_number} ({$job->title}) to you. You can claim this task in your dashboard.{$instructionSnippet}";

            AppNotification::create([
                'user_id' => $staffModel->id,
                'job_ticket_id' => $job->id,
                'actor_id' => $actor->id,
                'type' => 'design_assigned',
                'title' => "Design Task Available: #{$job->job_number}",
                'message' => $message,
                'action_url' => $actionUrl,
                'data' => [
                    'job_number' => $job->job_number,
                    'title' => $job->title,
                    'client_name' => $job->client_name,
                    'team_id' => $team?->id,
                    'team_name' => $team?->name,
                    'instructions' => $instructions,
                ],
            ]);

            $notifiedIds[] = $staffModel->id;
        }

        // Notify administrators
        $adminIds = User::where('role', 'admin')
            ->where('is_active', true)
            ->where('id', '!=', $actor->id)
            ->whereNotIn('id', $notifiedIds)
            ->pluck('id');

        $targetSummary = $team
            ? "team '{$team->name}'"
            : (count($assignedStaffMembers) === 1
                ? (reset($assignedStaffMembers)->name ?? 'staff')
                : count($assignedStaffMembers).' graphic designers');

        foreach ($adminIds as $adminId) {
            AppNotification::create([
                'user_id' => $adminId,
                'job_ticket_id' => $job->id,
                'actor_id' => $actor->id,
                'type' => 'design_assigned',
                'title' => "Design Task Assigned: #{$job->job_number}",
                'message' => "{$actor->name} assigned design for #{$job->job_number} ({$job->title}) to {$targetSummary}.",
                'action_url' => $actionUrl,
                'data' => [
                    'job_number' => $job->job_number,
                    'title' => $job->title,
                    'client_name' => $job->client_name,
                    'team_id' => $team?->id,
                ],
            ]);
        }
    }

    /**
     * Dispatch notification when a staff member successfully claims the design task.
     */
    public static function notifyDesignTaskClaimed(JobTicket $job, User $claimer): void
    {
        $actionUrl = route('jobs.show', $job->id);

        // Notify admins and creator
        $recipientIds = User::where('role', 'admin')
            ->where('is_active', true)
            ->pluck('id')
            ->all();

        if ($job->created_by && ! in_array($job->created_by, $recipientIds, true)) {
            $recipientIds[] = $job->created_by;
        }

        // Exclude the claimer
        $recipientIds = array_diff($recipientIds, [$claimer->id]);

        foreach ($recipientIds as $recipientId) {
            AppNotification::create([
                'user_id' => $recipientId,
                'job_ticket_id' => $job->id,
                'actor_id' => $claimer->id,
                'type' => 'design_claimed',
                'title' => "Design Task Claimed: #{$job->job_number}",
                'message' => "{$claimer->name} has claimed the design work for #{$job->job_number} ({$job->title}).",
                'action_url' => $actionUrl,
                'data' => [
                    'job_number' => $job->job_number,
                    'title' => $job->title,
                    'claimed_by_name' => $claimer->name,
                ],
            ]);
        }
    }

    /**
     * Dispatch notification when assigned designer completes the design and uploads artwork files.
     */
    public static function notifyDesignCompleted(JobTicket $job, User $designer, int $fileCount): void
    {
        $actionUrl = route('jobs.show', $job->id);

        // Notify admins and creator
        $recipientIds = User::where('role', 'admin')
            ->where('is_active', true)
            ->pluck('id')
            ->all();

        if ($job->created_by && ! in_array($job->created_by, $recipientIds, true)) {
            $recipientIds[] = $job->created_by;
        }

        // Exclude the designer
        $recipientIds = array_diff($recipientIds, [$designer->id]);

        $fileNote = $fileCount > 0 ? " with {$fileCount} artwork file(s) attached" : '';

        foreach ($recipientIds as $recipientId) {
            AppNotification::create([
                'user_id' => $recipientId,
                'job_ticket_id' => $job->id,
                'actor_id' => $designer->id,
                'type' => 'design_completed',
                'title' => "Design Completed: #{$job->job_number}",
                'message' => "{$designer->name} completed the design stage for #{$job->job_number} ({$job->title}){$fileNote}.",
                'action_url' => $actionUrl,
                'data' => [
                    'job_number' => $job->job_number,
                    'title' => $job->title,
                    'designer_name' => $designer->name,
                    'file_count' => $fileCount,
                ],
            ]);
        }
    }

    /**
     * Dispatch notification when job transitions to Ready to Install with staff / group / team assignment.
     *
     * @param  list<User>  $assignedStaffMembers
     */
    public static function notifyInstallationTaskAssigned(
        JobTicket $job,
        array $assignedStaffMembers,
        ?Team $team,
        User $actor,
        ?string $instructions = null,
        ?string $scheduledDate = null
    ): void {
        $actionUrl = route('jobs.show', $job->id);
        $instructionSnippet = $instructions ? "\nInstructions: ".Str::limit($instructions, 80) : '';
        $dateSnippet = $scheduledDate ? " (Target Date: {$scheduledDate})" : '';

        $notifiedIds = [];

        foreach ($assignedStaffMembers as $staff) {
            $staffId = $staff instanceof User ? $staff->id : (int) $staff;
            $staffModel = $staff instanceof User ? $staff : User::find($staffId);
            if (! $staffModel) {
                continue;
            }

            $message = $team
                ? "{$actor->name} assigned installation task for #{$job->job_number} ({$job->client_name}){$dateSnippet} to your crew '{$team->name}'. You can claim/view this task in your dashboard.{$instructionSnippet}"
                : "{$actor->name} assigned installation task for #{$job->job_number} ({$job->client_name}){$dateSnippet} to you.{$instructionSnippet}";

            AppNotification::create([
                'user_id' => $staffModel->id,
                'job_ticket_id' => $job->id,
                'actor_id' => $actor->id,
                'type' => 'installation_assigned',
                'title' => "Installation Task: #{$job->job_number}",
                'message' => $message,
                'action_url' => $actionUrl,
                'data' => [
                    'job_number' => $job->job_number,
                    'title' => $job->title,
                    'client_name' => $job->client_name,
                    'team_id' => $team?->id,
                    'team_name' => $team?->name,
                    'instructions' => $instructions,
                    'scheduled_date' => $scheduledDate,
                ],
            ]);

            $notifiedIds[] = $staffModel->id;
        }

        // Notify administrators
        $adminIds = User::where('role', 'admin')
            ->where('is_active', true)
            ->where('id', '!=', $actor->id)
            ->whereNotIn('id', $notifiedIds)
            ->pluck('id');

        $targetSummary = $team
            ? "team '{$team->name}'"
            : (count($assignedStaffMembers) === 1
                ? (reset($assignedStaffMembers)->name ?? 'staff')
                : count($assignedStaffMembers).' installation staff');

        foreach ($adminIds as $adminId) {
            AppNotification::create([
                'user_id' => $adminId,
                'job_ticket_id' => $job->id,
                'actor_id' => $actor->id,
                'type' => 'installation_assigned',
                'title' => "Installation Assigned: #{$job->job_number}",
                'message' => "{$actor->name} assigned installation for #{$job->job_number} ({$job->client_name}){$dateSnippet} to {$targetSummary}.",
                'action_url' => $actionUrl,
                'data' => [
                    'job_number' => $job->job_number,
                    'title' => $job->title,
                    'client_name' => $job->client_name,
                    'team_id' => $team?->id,
                    'scheduled_date' => $scheduledDate,
                ],
            ]);
        }
    }

    /**
     * Dispatch notification when a staff member successfully claims the installation task.
     */
    public static function notifyInstallationTaskClaimed(JobTicket $job, User $claimer): void
    {
        $actionUrl = route('jobs.show', $job->id);

        // Notify admins and creator
        $recipientIds = User::where('role', 'admin')
            ->where('is_active', true)
            ->pluck('id')
            ->all();

        if ($job->created_by && ! in_array($job->created_by, $recipientIds, true)) {
            $recipientIds[] = $job->created_by;
        }

        // Exclude the claimer
        $recipientIds = array_diff($recipientIds, [$claimer->id]);

        foreach ($recipientIds as $recipientId) {
            AppNotification::create([
                'user_id' => $recipientId,
                'job_ticket_id' => $job->id,
                'actor_id' => $claimer->id,
                'type' => 'installation_claimed',
                'title' => "Installation Task Claimed: #{$job->job_number}",
                'message' => "{$claimer->name} has claimed the installation work for #{$job->job_number} ({$job->client_name}).",
                'action_url' => $actionUrl,
                'data' => [
                    'job_number' => $job->job_number,
                    'title' => $job->title,
                    'client_name' => $job->client_name,
                    'claimed_by_name' => $claimer->name,
                ],
            ]);
        }
    }

    /**
     * Dispatch notification when client is called and installation date is set,
     * alerting the entire installation team/crew to review & approve the schedule.
     */
    public static function notifyInstallationDateSet(
        JobTicket $job,
        User $caller,
        string $scheduledDate,
        ?string $callTime = null,
        ?string $clientNotes = null
    ): void {
        $actionUrl = route('jobs.show', $job->id);
        $timeSnippet = $callTime ? " (Call time: {$callTime})" : '';
        $noteSnippet = $clientNotes ? "\nClient Notes: ".Str::limit($clientNotes, 80) : '';

        // Collect all installation crew members
        $installerUserIds = [];
        if ($job->installation_team_id && $job->installationTeam) {
            $crewIds = $job->installationTeam->members->pluck('id')->all();
            if ($job->installationTeam->leader_id) {
                $crewIds[] = $job->installationTeam->leader_id;
            }
            $installerUserIds = array_merge($installerUserIds, $crewIds);
        }
        if (! empty($job->installation_staff_ids) && is_array($job->installation_staff_ids)) {
            $installerUserIds = array_merge($installerUserIds, $job->installation_staff_ids);
        }
        if ($job->installation_claimed_by) {
            $installerUserIds[] = $job->installation_claimed_by;
        }

        // Also notify admins
        $adminIds = User::where('role', 'admin')
            ->where('is_active', true)
            ->pluck('id')
            ->all();

        $allRecipientIds = array_unique(array_merge($adminIds, $installerUserIds));
        $allRecipientIds = array_diff($allRecipientIds, [$caller->id]);

        foreach ($allRecipientIds as $recipientId) {
            $isCrewMember = in_array($recipientId, $installerUserIds, true);
            $message = $isCrewMember
                ? "{$caller->name} confirmed installation date for #{$job->job_number} ({$job->client_name}) with client as {$scheduledDate}{$timeSnippet}. Please review and approve this schedule or request reschedule if busy.{$noteSnippet}"
                : "{$caller->name} called client for #{$job->job_number} ({$job->client_name}) and set installation date as {$scheduledDate}. Installation team has been notified for confirmation.";

            AppNotification::create([
                'user_id' => $recipientId,
                'job_ticket_id' => $job->id,
                'actor_id' => $caller->id,
                'type' => 'installation_date_set',
                'title' => "Install Date Set: #{$job->job_number} - {$scheduledDate}",
                'message' => $message,
                'action_url' => $actionUrl,
                'data' => [
                    'job_number' => $job->job_number,
                    'title' => $job->title,
                    'client_name' => $job->client_name,
                    'scheduled_date' => $scheduledDate,
                    'call_time' => $callTime,
                    'caller_name' => $caller->name,
                ],
            ]);
        }
    }

    /**
     * Dispatch notification when an installation crew member approves or requests reschedule.
     */
    public static function notifyInstallationTeamDecision(
        JobTicket $job,
        User $responder,
        string $decision, // 'approved' | 'reschedule_requested'
        ?string $reason = null
    ): void {
        $actionUrl = route('jobs.show', $job->id);
        $isApproved = $decision === 'approved';

        $title = $isApproved
            ? "Install Approved: #{$job->job_number}"
            : "Reschedule Requested: #{$job->job_number}";

        $reasonSnippet = $reason ? "\nReason: {$reason}" : '';

        $message = $isApproved
            ? "{$responder->name} approved the scheduled installation date ({$job->installation_scheduled_date}) for #{$job->job_number} ({$job->client_name})."
            : "{$responder->name} is busy and requested to reschedule the install date for #{$job->job_number} ({$job->client_name}).{$reasonSnippet}";

        // Notify admins and caller/assignee
        $adminIds = User::where('role', 'admin')
            ->where('is_active', true)
            ->pluck('id')
            ->all();

        $interestedIds = $adminIds;
        if ($job->installation_called_by) {
            $interestedIds[] = $job->installation_called_by;
        }
        if ($job->installation_assigned_by) {
            $interestedIds[] = $job->installation_assigned_by;
        }
        if ($job->assigned_to) {
            $interestedIds[] = $job->assigned_to;
        }

        $allRecipientIds = array_unique($interestedIds);
        $allRecipientIds = array_diff($allRecipientIds, [$responder->id]);

        foreach ($allRecipientIds as $recipientId) {
            AppNotification::create([
                'user_id' => $recipientId,
                'job_ticket_id' => $job->id,
                'actor_id' => $responder->id,
                'type' => $isApproved ? 'installation_approved' : 'installation_reschedule_requested',
                'title' => $title,
                'message' => $message,
                'action_url' => $actionUrl,
                'data' => [
                    'job_number' => $job->job_number,
                    'title' => $job->title,
                    'client_name' => $job->client_name,
                    'decision' => $decision,
                    'reason' => $reason,
                    'scheduled_date' => $job->installation_scheduled_date,
                    'responder_name' => $responder->name,
                ],
            ]);
        }
    }
}
