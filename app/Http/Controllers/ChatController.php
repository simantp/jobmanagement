<?php

namespace App\Http\Controllers;

use App\Models\ChatChannel;
use App\Models\ChatMessage;
use App\Models\JobTicket;
use App\Models\Team;
use App\Models\User;
use App\Services\MediaStorageService;
use App\Services\NotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class ChatController extends Controller
{
    /**
     * Bootstrap or retrieve default channels for the user.
     * Ensures #general channel exists and user is a member of relevant team/job channels.
     */
    public function channels(Request $request): JsonResponse
    {
        $user = $request->user();

        // 1. Ensure global General Announcements channel exists
        $generalChannel = ChatChannel::firstOrCreate(
            ['slug' => 'general'],
            [
                'name' => 'General Announcements',
                'type' => 'general',
                'description' => 'Company-wide updates, discussions, and notices for all team members.',
                'created_by' => $user->id,
            ]
        );

        // Ensure user is member of general channel
        if (! $generalChannel->members()->where('users.id', $user->id)->exists()) {
            $generalChannel->members()->attach($user->id, [
                'last_read_at' => now(),
            ]);
        }

        // 2. Ensure Team Channels exist for any teams the user belongs to
        if ($user->role === 'admin') {
            $teams = Team::all();
        } else {
            $teams = $user->teams;
        }

        foreach ($teams as $team) {
            $slug = 'team-'.$team->id.'-'.Str::slug($team->name);
            $teamChannel = ChatChannel::firstOrCreate(
                ['team_id' => $team->id],
                [
                    'name' => $team->name,
                    'slug' => $slug,
                    'type' => 'team',
                    'description' => "Dedicated squad channel for {$team->name}.",
                    'created_by' => $team->leader_id ?? $user->id,
                ]
            );

            // Sync all team members to this channel
            $teamMemberIds = $team->members()->pluck('users.id')->all();
            if ($team->leader_id) {
                $teamMemberIds[] = $team->leader_id;
            }
            // Also include admins in team channels
            $adminIds = User::where('role', 'admin')->pluck('id')->all();
            $allEligible = array_unique(array_merge($teamMemberIds, $adminIds));

            foreach ($allEligible as $memberId) {
                if (! $teamChannel->members()->where('users.id', $memberId)->exists()) {
                    $teamChannel->members()->attach($memberId, [
                        'last_read_at' => now(),
                    ]);
                }
            }
        }

        // 3. Retrieve all channels this user belongs to
        $channels = $user->chatChannels()
            ->with(['latestMessage.user', 'team', 'jobTicket'])
            ->get()
            ->map(function (ChatChannel $channel) use ($user): array {
                $lastReadAt = $channel->pivot->last_read_at;

                $unreadCount = $channel->messages()
                    ->when($lastReadAt, fn ($q) => $q->where('created_at', '>', $lastReadAt))
                    ->where('user_id', '!=', $user->id)
                    ->count();

                $latest = $channel->latestMessage;

                return [
                    'id' => $channel->id,
                    'name' => $channel->name,
                    'slug' => $channel->slug,
                    'type' => $channel->type,
                    'description' => $channel->description,
                    'team' => $channel->team ? [
                        'id' => $channel->team->id,
                        'name' => $channel->team->name,
                        'color' => $channel->team->color,
                    ] : null,
                    'job_ticket' => $channel->jobTicket ? [
                        'id' => $channel->jobTicket->id,
                        'job_number' => $channel->jobTicket->job_number,
                        'title' => $channel->jobTicket->title,
                    ] : null,
                    'unread_count' => $unreadCount,
                    'is_muted' => (bool) $channel->pivot->is_muted,
                    'latest_message' => $latest ? [
                        'id' => $latest->id,
                        'message' => $latest->message,
                        'sender_name' => $latest->user?->name,
                        'created_at' => $latest->created_at->toISOString(),
                    ] : null,
                ];
            });

        return response()->json([
            'channels' => $channels,
            'active_jobs' => [],
            'total_unread' => $channels->sum('unread_count'),
        ]);
    }

    /**
     * Get paginated messages for a channel.
     */
    public function messages(Request $request, ChatChannel $channel): JsonResponse
    {
        $user = $request->user();

        // Verify user is a member of this channel
        if (! $channel->members()->where('users.id', $user->id)->exists() && $user->role !== 'admin') {
            return response()->json(['error' => 'Unauthorized access to channel'], 403);
        }

        // Mark as read immediately when loading messages
        $channel->members()->updateExistingPivot($user->id, [
            'last_read_at' => now(),
        ]);

        $messages = $channel->messages()
            ->with('user:id,name,role,avatar,department')
            ->orderBy('created_at', 'asc')
            ->take(60)
            ->get()
            ->map(fn (ChatMessage $msg) => [
                'id' => $msg->id,
                'channel_id' => $msg->channel_id,
                'message' => $msg->message,
                'attachment_url' => $msg->attachment_url,
                'attachment_name' => $msg->attachment_name,
                'attachment_type' => $msg->attachment_type,
                'mentions' => $msg->mentions,
                'created_at' => $msg->created_at->toISOString(),
                'updated_at' => $msg->updated_at->toISOString(),
                'user' => [
                    'id' => $msg->user->id,
                    'name' => $msg->user->name,
                    'role' => $msg->user->role,
                    'avatar' => $msg->user->avatar,
                    'department' => $msg->user->department,
                ],
            ]);

        return response()->json([
            'channel' => [
                'id' => $channel->id,
                'name' => $channel->name,
                'type' => $channel->type,
                'description' => $channel->description,
            ],
            'messages' => $messages,
        ]);
    }

    /**
     * Post a new message to a channel with optional image attachment.
     */
    public function sendMessage(Request $request, ChatChannel $channel): JsonResponse
    {
        $user = $request->user();

        // Verify user is member
        if (! $channel->members()->where('users.id', $user->id)->exists() && $user->role !== 'admin') {
            return response()->json(['error' => 'Unauthorized to send message in this channel'], 403);
        }

        $validated = $request->validate([
            'message' => 'nullable|string|max:5000',
            'attachment' => 'nullable|file|max:25600|mimes:jpeg,png,jpg,webp,gif,svg,pdf,doc,docx,xls,xlsx,csv,txt,zip,rar,7z,ai,eps,psd',
        ]);

        if (empty(trim($validated['message'] ?? '')) && ! $request->hasFile('attachment')) {
            return response()->json(['error' => 'Message or attachment required'], 422);
        }

        $attachmentUrl = null;
        $attachmentName = null;
        $attachmentType = null;

        if ($request->hasFile('attachment')) {
            $file = $request->file('attachment');
            $path = MediaStorageService::storePublicFile($file, 'chat_attachments');
            $attachmentUrl = '/storage/'.ltrim($path, '/');
            $attachmentName = $file->getClientOriginalName();
            $mime = $file->getClientMimeType();
            $attachmentType = str_starts_with($mime, 'image/') ? 'image' : 'document';
        }

        $message = ChatMessage::create([
            'channel_id' => $channel->id,
            'user_id' => $user->id,
            'message' => $validated['message'] ?? ($attachmentName ? "Attached {$attachmentName}" : ''),
            'attachment_url' => $attachmentUrl,
            'attachment_name' => $attachmentName,
            'attachment_type' => $attachmentType,
        ]);

        // Update sender's last_read_at
        $channel->members()->updateExistingPivot($user->id, [
            'last_read_at' => now(),
        ]);

        // Dispatch real-time in-app and mobile notification
        NotificationService::notifyGroupChatMessage($channel, $message, $user);

        return response()->json([
            'success' => true,
            'message' => [
                'id' => $message->id,
                'channel_id' => $message->channel_id,
                'message' => $message->message,
                'attachment_url' => $message->attachment_url,
                'attachment_name' => $message->attachment_name,
                'attachment_type' => $message->attachment_type,
                'created_at' => $message->created_at->toISOString(),
                'updated_at' => $message->updated_at->toISOString(),
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'role' => $user->role,
                    'avatar' => $user->avatar,
                    'department' => $user->department,
                ],
            ],
        ]);
    }

    /**
     * Mark a channel as read.
     */
    public function markAsRead(Request $request, ChatChannel $channel): JsonResponse
    {
        $user = $request->user();

        $channel->members()->updateExistingPivot($user->id, [
            'last_read_at' => now(),
        ]);

        return response()->json(['success' => true]);
    }

    /**
     * Create a Job-specific chat room on the fly.
     */
    public function createJobRoom(Request $request, JobTicket $job): JsonResponse
    {
        $user = $request->user();

        $channel = ChatChannel::firstOrCreate(
            ['job_ticket_id' => $job->id],
            [
                'name' => "Job #{$job->job_number}",
                'slug' => "job-{$job->id}-".Str::slug($job->job_number),
                'type' => 'job',
                'description' => "Dedicated workspace room for Job #{$job->job_number} ({$job->client_name}).",
                'created_by' => $user->id,
            ]
        );

        // Add creator, assignee, team members, and admins to channel
        $memberIds = [$user->id];
        if ($job->assigned_to) {
            $memberIds[] = $job->assigned_to;
        }
        if ($job->created_by) {
            $memberIds[] = $job->created_by;
        }
        if ($job->team) {
            $memberIds = array_merge($memberIds, $job->team->members()->pluck('users.id')->all());
        }
        $adminIds = User::where('role', 'admin')->pluck('id')->all();
        $allMembers = array_unique(array_merge($memberIds, $adminIds));

        foreach ($allMembers as $id) {
            if (! $channel->members()->where('users.id', $id)->exists()) {
                $channel->members()->attach($id, ['last_read_at' => now()]);
            }
        }

        return response()->json([
            'success' => true,
            'channel' => [
                'id' => $channel->id,
                'name' => $channel->name,
                'slug' => $channel->slug,
                'type' => $channel->type,
            ],
        ]);
    }

    /**
     * Get members of a channel along with all active users available to add.
     */
    public function members(Request $request, ChatChannel $channel): JsonResponse
    {
        $user = $request->user();

        // Must be channel member or admin
        if (! $channel->members()->where('users.id', $user->id)->exists() && $user->role !== 'admin') {
            return response()->json(['error' => 'Unauthorized access'], 403);
        }

        $members = $channel->members()
            ->select('users.id', 'users.name', 'users.email', 'users.role', 'users.department', 'users.avatar')
            ->get();

        $allUsers = User::where('is_active', true)
            ->select('id', 'name', 'email', 'role', 'department', 'avatar')
            ->orderBy('name')
            ->get();

        return response()->json([
            'channel' => [
                'id' => $channel->id,
                'name' => $channel->name,
                'type' => $channel->type,
            ],
            'members' => $members,
            'all_users' => $allUsers,
            'can_manage' => $user->role === 'admin' || $channel->created_by === $user->id,
        ]);
    }

    /**
     * Add a staff member to a channel.
     */
    public function addMember(Request $request, ChatChannel $channel): JsonResponse
    {
        $user = $request->user();

        // Admins or channel creators can manage members
        if ($user->role !== 'admin' && $channel->created_by !== $user->id) {
            return response()->json(['error' => 'Unauthorized to add members'], 403);
        }

        $validated = $request->validate([
            'user_id' => 'required|exists:users,id',
        ]);

        $targetUser = User::findOrFail($validated['user_id']);

        if (! $channel->members()->where('users.id', $targetUser->id)->exists()) {
            $channel->members()->attach($targetUser->id, [
                'last_read_at' => now(),
            ]);

            // Add a system announcement message in the channel
            ChatMessage::create([
                'channel_id' => $channel->id,
                'user_id' => $user->id,
                'message' => "📢 {$user->name} added {$targetUser->name} to the group.",
            ]);
        }

        return response()->json([
            'success' => true,
            'user' => [
                'id' => $targetUser->id,
                'name' => $targetUser->name,
                'role' => $targetUser->role,
                'department' => $targetUser->department,
            ],
        ]);
    }

    /**
     * Remove a staff member from a channel.
     */
    public function removeMember(Request $request, ChatChannel $channel, User $targetUser): JsonResponse
    {
        $user = $request->user();

        // Admins or channel creators can remove; or user can remove themselves (leave channel)
        if ($user->role !== 'admin' && $channel->created_by !== $user->id && $user->id !== $targetUser->id) {
            return response()->json(['error' => 'Unauthorized to remove members'], 403);
        }

        // Prevent removing the sole admin or leaving general if not permitted
        if ($channel->type === 'general' && $user->role !== 'admin') {
            return response()->json(['error' => 'Cannot leave the general company announcements channel'], 422);
        }

        $channel->members()->detach($targetUser->id);

        // Add a system announcement message
        $actorText = $user->id === $targetUser->id ? "{$targetUser->name} left the group." : "{$user->name} removed {$targetUser->name} from the group.";
        ChatMessage::create([
            'channel_id' => $channel->id,
            'user_id' => $user->id,
            'message' => "📢 {$actorText}",
        ]);

        return response()->json(['success' => true]);
    }

    /**
     * Rename or update a chat channel / tab.
     */
    public function updateChannel(Request $request, ChatChannel $channel): JsonResponse
    {
        $user = $request->user();

        // Must be member of channel or admin
        if (! $channel->members()->where('users.id', $user->id)->exists() && $user->role !== 'admin') {
            return response()->json(['error' => 'Unauthorized to update this channel'], 403);
        }

        $validated = $request->validate([
            'name' => 'required|string|min:1|max:100',
            'description' => 'nullable|string|max:255',
        ]);

        $oldName = $channel->name;
        $newName = trim($validated['name']);

        if ($oldName !== $newName) {
            $channel->update([
                'name' => $newName,
                'description' => $validated['description'] ?? $channel->description,
            ]);

            // Add an announcement note in the channel
            ChatMessage::create([
                'channel_id' => $channel->id,
                'user_id' => $user->id,
                'message' => "📢 {$user->name} renamed this chat from \"{$oldName}\" to \"{$newName}\".",
            ]);
        }

        return response()->json([
            'success' => true,
            'channel' => [
                'id' => $channel->id,
                'name' => $channel->name,
                'type' => $channel->type,
                'description' => $channel->description,
            ],
        ]);
    }

    /**
     * Edit user's own message in a channel.
     */
    public function updateMessage(Request $request, ChatChannel $channel, ChatMessage $message): JsonResponse
    {
        $user = $request->user();

        // Must belong to this channel
        if ($message->channel_id !== $channel->id) {
            return response()->json(['error' => 'Message does not belong to this channel'], 404);
        }

        // Only author (or admin) can edit their own message
        if ($message->user_id !== $user->id && $user->role !== 'admin') {
            return response()->json(['error' => 'Unauthorized to edit this message'], 403);
        }

        $validated = $request->validate([
            'message' => 'required|string|min:1|max:5000',
        ]);

        $message->update([
            'message' => trim($validated['message']),
        ]);

        return response()->json([
            'success' => true,
            'message' => [
                'id' => $message->id,
                'channel_id' => $message->channel_id,
                'message' => $message->message,
                'attachment_url' => $message->attachment_url,
                'attachment_name' => $message->attachment_name,
                'attachment_type' => $message->attachment_type,
                'mentions' => $message->mentions,
                'created_at' => $message->created_at->toISOString(),
                'updated_at' => $message->updated_at->toISOString(),
                'user' => [
                    'id' => $message->user->id,
                    'name' => $message->user->name,
                    'role' => $message->user->role,
                    'avatar' => $message->user->avatar,
                    'department' => $message->user->department,
                ],
            ],
        ]);
    }
}
