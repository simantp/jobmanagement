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
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

class ChatController extends Controller
{
    /**
     * Compute WhatsApp-style delivery state for a message relative to a viewer.
     * Returns: 'sending' | 'sent' | 'delivered' | 'read'
     */
    protected function computeMessageStatus(ChatMessage $msg, User $currentUser, ChatChannel $channel): string
    {
        if ($msg->user_id !== $currentUser->id) {
            return 'received';
        }

        // Outgoing message sent by current user:
        $otherMembers = $channel->members->where('id', '!=', $currentUser->id);
        if ($otherMembers->isEmpty()) {
            return 'sent';
        }

        // Check if all other members have read the message
        $allRead = $otherMembers->every(function ($member) use ($msg) {
            $lastReadRaw = $member->pivot?->last_read_at;
            if (! $lastReadRaw) {
                return false;
            }
            $lastRead = Carbon::parse($lastReadRaw);

            return $lastRead->greaterThanOrEqualTo($msg->created_at);
        });

        if ($allRead) {
            return 'read'; // WhatsApp double blue tick
        }

        // Check if delivered (delivered_at set, or any member active after message was created)
        $isDelivered = $msg->delivered_at !== null || $otherMembers->some(function ($member) use ($msg) {
            return ($member->last_active_at && $member->last_active_at >= $msg->created_at) ||
                Cache::has("user_online_{$member->id}");
        });

        return $isDelivered ? 'delivered' : 'sent';
    }

    /**
     * Format a message for JSON output with WhatsApp-style delivery status.
     *
     * @return array<string, mixed>
     */
    protected function formatMessage(ChatMessage $msg, User $currentUser, ChatChannel $channel): array
    {
        // Compute members who have seen/read this message
        $seenBy = $channel->members
            ->where('id', '!=', $msg->user_id)
            ->filter(function ($member) use ($msg) {
                $lastReadRaw = $member->pivot?->last_read_at;
                if (! $lastReadRaw) {
                    return false;
                }
                $lastRead = Carbon::parse($lastReadRaw);

                return $lastRead->greaterThanOrEqualTo($msg->created_at);
            })
            ->map(function ($member) {
                $lastReadRaw = $member->pivot?->last_read_at;
                $lastRead = $lastReadRaw ? Carbon::parse($lastReadRaw) : null;

                return [
                    'id' => $member->id,
                    'name' => $member->name,
                    'avatar' => $member->avatar,
                    'role' => $member->role,
                    'seen_at' => $lastRead?->toISOString(),
                ];
            })
            ->values()
            ->all();

        return [
            'id' => $msg->id,
            'channel_id' => $msg->channel_id,
            'message' => $msg->message,
            'attachment_url' => $msg->attachment_url,
            'attachment_name' => $msg->attachment_name,
            'attachment_type' => $msg->attachment_type,
            'voice_duration' => $msg->voice_duration,
            'location_data' => $msg->location_data,
            'delivered_at' => $msg->delivered_at?->toISOString(),
            'status' => $this->computeMessageStatus($msg, $currentUser, $channel),
            'mentions' => $msg->mentions,
            'seen_by' => $seenBy,
            'created_at' => $msg->created_at->toISOString(),
            'updated_at' => $msg->updated_at->toISOString(),
            'user' => [
                'id' => $msg->user?->id ?? $msg->user_id,
                'name' => $msg->user?->name ?? 'Team Member',
                'role' => $msg->user?->role ?? 'staff',
                'avatar' => $msg->user?->avatar,
                'department' => $msg->user?->department,
                'is_online' => $msg->user ? (($msg->user->last_active_at && $msg->user->last_active_at >= now()->subMinutes(3)) || Cache::has("user_online_{$msg->user->id}")) : false,
            ],
        ];
    }

    /**
     * Bootstrap or retrieve channels for the user.
     * Includes General, Team squads, Job-bound rooms, and Direct 1-on-1 chats.
     */
    public function channels(Request $request): JsonResponse
    {
        $user = $request->user();

        // Update current user presence
        $user->update(['last_active_at' => now()]);
        Cache::put("user_online_{$user->id}", now(), now()->addMinutes(3));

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

        if (! $generalChannel->members()->where('users.id', $user->id)->exists()) {
            $generalChannel->members()->attach($user->id, [
                'last_read_at' => now(),
            ]);
        }

        // 2. Ensure Team Channels exist
        $teams = $user->role === 'admin' ? Team::all() : $user->teams;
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

            $teamMemberIds = $team->members()->pluck('users.id')->all();
            if ($team->leader_id) {
                $teamMemberIds[] = $team->leader_id;
            }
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
            ->with(['latestMessage.user', 'team', 'jobTicket', 'members:id,name,role,avatar,department,last_active_at', 'activeCallUser:id,name,avatar'])
            ->get()
            ->map(function (ChatChannel $channel) use ($user): array {
                $lastReadAt = $channel->pivot->last_read_at;

                $unreadCount = $channel->messages()
                    ->when($lastReadAt, fn ($q) => $q->where('created_at', '>', $lastReadAt))
                    ->where('user_id', '!=', $user->id)
                    ->count();

                // Auto-Unarchive: Archived chat becomes active if there is any unread new message
                $isArchived = (bool) ($channel->pivot->is_archived ?? false);
                if ($isArchived && $unreadCount > 0) {
                    \DB::table('chat_channel_members')
                        ->where('channel_id', $channel->id)
                        ->where('user_id', $user->id)
                        ->update([
                            'is_archived' => false,
                            'archived_at' => null,
                        ]);
                    $isArchived = false;
                }

                // General Announcements channel is never archived
                if ($channel->type === 'general' || $channel->slug === 'general') {
                    $isArchived = false;
                }

                $latest = $channel->latestMessage;

                // For direct 1-to-1 chats, identify the other party
                $directUser = null;
                $displayName = $channel->name;
                if ($channel->type === 'direct') {
                    $otherMember = $channel->members->firstWhere('id', '!=', $user->id) ?? $channel->members->first();
                    if ($otherMember) {
                        $displayName = $otherMember->name;
                        $isOnline = ($otherMember->last_active_at && $otherMember->last_active_at >= now()->subMinutes(3)) || Cache::has("user_online_{$otherMember->id}");
                        $directUser = [
                            'id' => $otherMember->id,
                            'name' => $otherMember->name,
                            'role' => $otherMember->role,
                            'avatar' => $otherMember->avatar,
                            'department' => $otherMember->department,
                            'is_online' => (bool) $isOnline,
                            'last_active_at' => $otherMember->last_active_at?->toISOString(),
                        ];
                    }
                }

                $activeCall = null;
                if ($channel->active_call_room) {
                    $activeCall = [
                        'room' => $channel->active_call_room,
                        'type' => $channel->active_call_type,
                        'started_at' => $channel->active_call_started_at?->toISOString(),
                        'user' => $channel->activeCallUser ? [
                            'id' => $channel->activeCallUser->id,
                            'name' => $channel->activeCallUser->name,
                            'avatar' => $channel->activeCallUser->avatar,
                        ] : null,
                    ];
                }

                return [
                    'id' => $channel->id,
                    'name' => $displayName,
                    'slug' => $channel->slug,
                    'type' => $channel->type,
                    'description' => $channel->description,
                    'is_customer_accessible' => (bool) $channel->is_customer_accessible,
                    'active_call' => $activeCall,
                    'direct_user' => $directUser,
                    'team' => $channel->team ? [
                        'id' => $channel->team->id,
                        'name' => $channel->team->name,
                        'color' => $channel->team->color,
                    ] : null,
                    'job_ticket' => $channel->jobTicket ? [
                        'id' => $channel->jobTicket->id,
                        'job_number' => $channel->jobTicket->job_number,
                        'title' => $channel->jobTicket->title,
                        'client_name' => $channel->jobTicket->client_name,
                        'status' => $channel->jobTicket->status,
                        'assigned_to' => $channel->jobTicket->assigned_to,
                        'site_address' => $channel->jobTicket->site_address,
                    ] : null,
                    'unread_count' => $unreadCount,
                    'is_muted' => (bool) $channel->pivot->is_muted,
                    'is_archived' => $isArchived,
                    'latest_message' => $latest ? [
                        'id' => $latest->id,
                        'message' => $latest->message,
                        'sender_name' => $latest->user?->name,
                        'created_at' => $latest->created_at->toISOString(),
                    ] : null,
                ];
            });

        // 4. Active jobs for easy channel binding
        $activeJobs = JobTicket::where('status', '!=', 'completed')
            ->select('id', 'job_number', 'title', 'client_name', 'current_stage_id', 'status')
            ->with('currentStage:id,name,color')
            ->latest()
            ->take(30)
            ->get()
            ->map(fn ($j) => [
                'id' => $j->id,
                'job_number' => $j->job_number,
                'title' => $j->title,
                'client_name' => $j->client_name,
                'stage_name' => $j->currentStage?->name ?? 'Active',
                'stage_color' => $j->currentStage?->color ?? '#22396F',
            ]);

        // 5. Available active users for direct 1-to-1 chats
        $availableUsers = User::where('id', '!=', $user->id)
            ->where('is_active', true)
            ->select('id', 'name', 'email', 'role', 'department', 'avatar', 'last_active_at')
            ->orderBy('name')
            ->get()
            ->map(fn ($u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'role' => $u->role,
                'department' => $u->department,
                'avatar' => $u->avatar,
                'is_online' => ($u->last_active_at && $u->last_active_at >= now()->subMinutes(3)) || Cache::has("user_online_{$u->id}"),
            ]);

        return response()->json([
            'channels' => $channels,
            'active_jobs' => $activeJobs,
            'available_users' => $availableUsers,
            'total_unread' => $channels->sum('unread_count'),
        ]);
    }

    /**
     * Get or create a Direct 1-on-1 chat channel between two team members.
     */
    public function getOrCreateDirectChannel(Request $request, User $user): JsonResponse
    {
        $currentUser = $request->user();

        if ($currentUser->id === $user->id) {
            return response()->json(['error' => 'Cannot create direct conversation with yourself.'], 422);
        }

        $minId = min($currentUser->id, $user->id);
        $maxId = max($currentUser->id, $user->id);
        $slug = "direct-{$minId}-{$maxId}";

        $channel = ChatChannel::firstOrCreate(
            ['slug' => $slug],
            [
                'name' => $user->name,
                'type' => 'direct',
                'description' => "Direct 1-to-1 chat with {$user->name}.",
                'created_by' => $currentUser->id,
            ]
        );

        if (! $channel->members()->where('users.id', $currentUser->id)->exists()) {
            $channel->members()->attach($currentUser->id, ['last_read_at' => now()]);
        }
        if (! $channel->members()->where('users.id', $user->id)->exists()) {
            $channel->members()->attach($user->id, ['last_read_at' => now()]);
        }

        $isOnline = ($user->last_active_at && $user->last_active_at >= now()->subMinutes(3)) || Cache::has("user_online_{$user->id}");

        return response()->json([
            'success' => true,
            'channel' => [
                'id' => $channel->id,
                'name' => $user->name,
                'slug' => $channel->slug,
                'type' => 'direct',
                'description' => $channel->description,
                'direct_user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'role' => $user->role,
                    'avatar' => $user->avatar,
                    'department' => $user->department,
                    'is_online' => (bool) $isOnline,
                    'last_active_at' => $user->last_active_at?->toISOString(),
                ],
                'unread_count' => 0,
            ],
        ]);
    }

    /**
     * Get paginated messages for a channel with WhatsApp delivery status.
     */
    public function messages(Request $request, ChatChannel $channel): JsonResponse
    {
        $user = $request->user();

        if (! $channel->members()->where('users.id', $user->id)->exists() && $user->role !== 'admin') {
            return response()->json(['error' => 'Unauthorized access to channel'], 403);
        }

        // Mark as read immediately when loading
        $channel->members()->updateExistingPivot($user->id, [
            'last_read_at' => now(),
        ]);
        $user->update(['last_active_at' => now()]);
        Cache::put("user_online_{$user->id}", now(), now()->addMinutes(3));

        // Mark delivered on incoming messages that haven't been marked yet
        $channel->messages()
            ->where('user_id', '!=', $user->id)
            ->whereNull('delivered_at')
            ->update(['delivered_at' => now()]);

        // Eager load channel members for status computation
        $channel->load('members');

        $messages = $channel->messages()
            ->with('user:id,name,role,avatar,department,last_active_at')
            ->latest('id')
            ->take(100)
            ->get()
            ->reverse()
            ->values()
            ->map(fn (ChatMessage $msg) => $this->formatMessage($msg, $user, $channel));

        return response()->json([
            'channel' => [
                'id' => $channel->id,
                'name' => $channel->name,
                'type' => $channel->type,
                'description' => $channel->description,
                'is_customer_accessible' => (bool) $channel->is_customer_accessible,
            ],
            'messages' => $messages,
        ]);
    }

    /**
     * Post a new message with support for rich media, voice notes, location pins, and files.
     */
    public function sendMessage(Request $request, ChatChannel $channel): JsonResponse
    {
        $user = $request->user();

        if (! $channel->members()->where('users.id', $user->id)->exists() && $user->role !== 'admin') {
            return response()->json(['error' => 'Unauthorized to send message in this channel'], 403);
        }

        $validated = $request->validate([
            'message' => 'nullable|string|max:5000',
            'attachment' => 'nullable|file|max:51200|mimes:jpeg,png,jpg,webp,gif,svg,pdf,doc,docx,xls,xlsx,csv,txt,zip,rar,7z,ai,eps,psd,webm,weba,mp3,wav,ogg,m4a',
            'attachment_url' => 'nullable|string|max:1000',
            'attachment_name' => 'nullable|string|max:255',
            'attachment_type' => 'nullable|string|in:image,document,audio,location',
            'voice_duration' => 'nullable|integer|min:0|max:3600',
            'location_data' => 'nullable|array',
            'location_data.lat' => 'nullable|numeric',
            'location_data.lng' => 'nullable|numeric',
            'location_data.address' => 'nullable|string|max:500',
            'location_data.label' => 'nullable|string|max:255',
            'mentions' => 'nullable|array',
            'mentions.*' => 'integer|exists:users,id',
        ]);

        $hasAttachment = $request->hasFile('attachment') || ! empty($validated['attachment_url']);
        $hasLocation = ! empty($validated['location_data']) && isset($validated['location_data']['lat'], $validated['location_data']['lng']);

        if (empty(trim($validated['message'] ?? '')) && ! $hasAttachment && ! $hasLocation) {
            return response()->json(['error' => 'Message, attachment, voice note, or location pin is required.'], 422);
        }

        $attachmentUrl = $validated['attachment_url'] ?? null;
        $attachmentName = $validated['attachment_name'] ?? null;
        $attachmentType = $validated['attachment_type'] ?? null;
        $voiceDuration = $validated['voice_duration'] ?? null;
        $locationData = $hasLocation ? $validated['location_data'] : null;

        // Extract or format mentioned staff user IDs
        $mentions = $request->input('mentions', []);
        if (empty($mentions) && ! empty($validated['message'])) {
            $allChannelMembers = $channel->members()->get(['users.id', 'users.name']);
            foreach ($allChannelMembers as $member) {
                if ($member->id !== $user->id && (
                    stripos($validated['message'], '@'.$member->name) !== false ||
                    stripos($validated['message'], '@'.explode(' ', $member->name)[0]) !== false
                )) {
                    $mentions[] = $member->id;
                }
            }
        }
        $mentions = ! empty($mentions) ? array_values(array_unique(array_map('intval', (array) $mentions))) : null;

        // Process file attachment if present
        if ($request->hasFile('attachment')) {
            $file = $request->file('attachment');

            // Security Hardening: Scan SVG files to prevent Stored Cross-Site Scripting (XSS)
            $extension = strtolower((string) $file->getClientOriginalExtension());
            if ($extension === 'svg' || $file->getClientMimeType() === 'image/svg+xml') {
                $content = @file_get_contents($file->getRealPath());
                if ($content !== false && preg_match('/<script|onload|onerror|onclick|onmouseover|onfocus|onblur|javascript:|data:\s*text\/html/i', $content)) {
                    return response()->json(['error' => 'SVG file contains unsafe scripts or executable event attributes.'], 422);
                }
            }

            $mime = $file->getClientMimeType();
            $directory = 'chat_attachments';
            if (str_starts_with($mime, 'audio/') || in_array($extension, ['webm', 'mp3', 'wav', 'ogg', 'm4a'])) {
                $directory = 'chat_audio';
                $attachmentType = 'audio';
            } elseif (str_starts_with($mime, 'image/')) {
                $attachmentType = 'image';
            } else {
                $attachmentType = 'document';
            }

            $path = MediaStorageService::storePublicFile($file, $directory);
            $attachmentUrl = '/storage/'.ltrim($path, '/');
            $attachmentName = $file->getClientOriginalName();
        }

        if ($hasLocation && ! $attachmentType) {
            $attachmentType = 'location';
        }

        // Determine initial delivered_at: if any other member is currently online, mark delivered
        $otherMembers = $channel->members()->where('users.id', '!=', $user->id)->get();
        $isAnyRecipientOnline = $otherMembers->some(function ($m) {
            return ($m->last_active_at && $m->last_active_at >= now()->subMinutes(3)) || Cache::has("user_online_{$m->id}");
        });

        $message = ChatMessage::create([
            'channel_id' => $channel->id,
            'user_id' => $user->id,
            'message' => $validated['message'] ?? ($hasLocation ? '📍 Shared Site Location' : ($attachmentName ? "Attached {$attachmentName}" : '')),
            'attachment_url' => $attachmentUrl,
            'attachment_name' => $attachmentName,
            'attachment_type' => $attachmentType,
            'voice_duration' => $voiceDuration,
            'location_data' => $locationData,
            'delivered_at' => $isAnyRecipientOnline ? now() : null,
            'mentions' => $mentions,
        ]);

        // Update sender presence and read position
        $channel->members()->updateExistingPivot($user->id, [
            'last_read_at' => now(),
        ]);
        $user->update(['last_active_at' => now()]);
        Cache::put("user_online_{$user->id}", now(), now()->addMinutes(3));

        // Auto-unarchive this channel for all members because a new message has arrived
        \DB::table('chat_channel_members')
            ->where('channel_id', $channel->id)
            ->where('is_archived', true)
            ->update([
                'is_archived' => false,
                'archived_at' => null,
            ]);

        // Dispatch real-time in-app notification to members
        NotificationService::notifyGroupChatMessage($channel, $message, $user);

        $channel->load('members');

        return response()->json([
            'success' => true,
            'message' => $this->formatMessage($message, $user, $channel),
        ]);
    }

    /**
     * Real-time sync / heartbeat endpoint for channel.
     * Transmits new messages, typing users, online presence, and updated read statuses.
     */
    public function syncChannel(Request $request, ChatChannel $channel): JsonResponse
    {
        $user = $request->user();

        if (! $channel->members()->where('users.id', $user->id)->exists() && $user->role !== 'admin') {
            return response()->json(['error' => 'Unauthorized'], 403);
        }

        // Heartbeat current user
        $user->update(['last_active_at' => now()]);
        Cache::put("user_online_{$user->id}", now(), now()->addMinutes(3));

        // Update user read position if actively viewing
        if ($request->boolean('is_active_view', true)) {
            $channel->members()->updateExistingPivot($user->id, [
                'last_read_at' => now(),
            ]);
            $channel->load('members');
        }

        // Mark incoming messages as delivered
        $channel->messages()
            ->where('user_id', '!=', $user->id)
            ->whereNull('delivered_at')
            ->update(['delivered_at' => now()]);

        $afterId = (int) $request->query('after_id', 0);

        $newMessages = $channel->messages()
            ->with('user:id,name,role,avatar,department,last_active_at')
            ->where('id', '>', $afterId)
            ->orderBy('created_at', 'asc')
            ->get()
            ->map(fn (ChatMessage $msg) => $this->formatMessage($msg, $user, $channel));

        // Collect typing users (excluding caller)
        $typingUsers = [];
        $channelMemberIds = $channel->members()->where('users.id', '!=', $user->id)->pluck('users.id');
        foreach ($channelMemberIds as $mId) {
            $typingData = Cache::get("chat_typing_{$channel->id}_{$mId}");
            if ($typingData && is_array($typingData)) {
                $typingUsers[] = $typingData;
            }
        }

        // Channel members online presence
        $onlineMembers = [];
        $members = $channel->members()->get();
        foreach ($members as $m) {
            $isOnline = ($m->last_active_at && $m->last_active_at >= now()->subMinutes(3)) || Cache::has("user_online_{$m->id}");
            $onlineMembers[$m->id] = [
                'id' => $m->id,
                'name' => $m->name,
                'is_online' => (bool) $isOnline,
                'last_active_at' => $m->last_active_at?->toISOString(),
            ];
        }

        // Statuses of recent outgoing messages
        $updatedStatuses = $channel->messages()
            ->where('user_id', $user->id)
            ->where('created_at', '>=', now()->subHours(24))
            ->get()
            ->mapWithKeys(fn (ChatMessage $msg) => [
                $msg->id => $this->computeMessageStatus($msg, $user, $channel),
            ]);

        // Readers mapping for recent messages in this channel
        $updatedSeenBy = $channel->messages()
            ->where('created_at', '>=', now()->subHours(24))
            ->get()
            ->mapWithKeys(function (ChatMessage $msg) use ($channel) {
                $seenBy = $channel->members
                    ->where('id', '!=', $msg->user_id)
                    ->filter(function ($member) use ($msg) {
                        $lastReadRaw = $member->pivot?->last_read_at;
                        if (! $lastReadRaw) {
                            return false;
                        }
                        $lastRead = Carbon::parse($lastReadRaw);

                        return $lastRead->greaterThanOrEqualTo($msg->created_at);
                    })
                    ->map(function ($member) {
                        $lastReadRaw = $member->pivot?->last_read_at;
                        $lastRead = $lastReadRaw ? Carbon::parse($lastReadRaw) : null;

                        return [
                            'id' => $member->id,
                            'name' => $member->name,
                            'avatar' => $member->avatar,
                            'role' => $member->role,
                            'seen_at' => $lastRead?->toISOString(),
                        ];
                    })
                    ->values()
                    ->all();

                return [$msg->id => $seenBy];
            });

        $channel->loadMissing('activeCallUser:id,name,avatar');
        $activeCall = null;
        if ($channel->active_call_room) {
            $activeCall = [
                'room' => $channel->active_call_room,
                'type' => $channel->active_call_type,
                'started_at' => $channel->active_call_started_at?->toISOString(),
                'user' => $channel->activeCallUser ? [
                    'id' => $channel->activeCallUser->id,
                    'name' => $channel->activeCallUser->name,
                    'avatar' => $channel->activeCallUser->avatar,
                ] : null,
            ];
        }

        return response()->json([
            'messages' => $newMessages,
            'new_messages' => $newMessages,
            'typing' => $typingUsers,
            'typing_users' => $typingUsers,
            'online_members' => $onlineMembers,
            'message_statuses' => $updatedStatuses,
            'updated_statuses' => $updatedStatuses,
            'updated_seen_by' => $updatedSeenBy,
            'active_call' => $activeCall,
            'server_time' => now()->toISOString(),
        ]);
    }

    /**
     * Broadcast ephemeral typing state for user in a channel.
     */
    public function sendTypingIndicator(Request $request, ChatChannel $channel): JsonResponse
    {
        $user = $request->user();

        if (! $channel->members()->where('users.id', $user->id)->exists() && $user->role !== 'admin') {
            return response()->json(['error' => 'Unauthorized'], 403);
        }

        $user->update(['last_active_at' => now()]);
        Cache::put("user_online_{$user->id}", now(), now()->addMinutes(3));
        Cache::put("chat_typing_{$channel->id}_{$user->id}", [
            'id' => $user->id,
            'name' => $user->name,
            'avatar' => $user->avatar,
            'time' => now()->timestamp,
        ], now()->addSeconds(5));

        return response()->json(['success' => true]);
    }

    /**
     * Presigned-style direct media upload handler to prevent backend JSON bottlenecks.
     */
    public function uploadAttachment(Request $request): JsonResponse
    {
        $request->validate([
            'file' => 'required|file|max:51200|mimes:jpeg,png,jpg,webp,gif,svg,pdf,doc,docx,xls,xlsx,csv,txt,zip,rar,7z,ai,eps,psd,webm,weba,mp3,wav,ogg,m4a',
        ]);

        $file = $request->file('file');

        // Security check for SVG uploads
        $extension = strtolower((string) $file->getClientOriginalExtension());
        if ($extension === 'svg' || $file->getClientMimeType() === 'image/svg+xml') {
            $content = @file_get_contents($file->getRealPath());
            if ($content !== false && preg_match('/<script|onload|onerror|onclick|onmouseover|onfocus|onblur|javascript:|data:\s*text\/html/i', $content)) {
                return response()->json(['error' => 'SVG file contains unsafe scripts or executable event attributes.'], 422);
            }
        }

        $mime = $file->getClientMimeType();
        $directory = 'chat_attachments';
        if (str_starts_with($mime, 'audio/') || in_array($extension, ['webm', 'mp3', 'wav', 'ogg', 'm4a'])) {
            $directory = 'chat_audio';
        }

        $path = MediaStorageService::storePublicFile($file, $directory);
        $url = '/storage/'.ltrim($path, '/');

        $type = 'document';
        if (str_starts_with($mime, 'image/')) {
            $type = 'image';
        } elseif (str_starts_with($mime, 'audio/') || in_array($extension, ['webm', 'mp3', 'wav', 'ogg', 'm4a'])) {
            $type = 'audio';
        }

        return response()->json([
            'success' => true,
            'url' => $url,
            'name' => $file->getClientOriginalName(),
            'type' => $type,
            'size' => $file->getSize(),
            'mime' => $mime,
        ]);
    }

    /**
     * Toggle customer accessibility for a Job channel.
     */
    public function toggleCustomerAccess(Request $request, ChatChannel $channel): JsonResponse
    {
        $user = $request->user();

        if ($user->role !== 'admin' && ! $user->hasPermission('jobs.manage')) {
            return response()->json(['error' => 'Unauthorized to configure customer access'], 403);
        }

        if ($channel->type !== 'job') {
            return response()->json(['error' => 'Customer access can only be configured on Job channels'], 422);
        }

        $channel->update([
            'is_customer_accessible' => ! $channel->is_customer_accessible,
        ]);

        return response()->json([
            'success' => true,
            'is_customer_accessible' => $channel->is_customer_accessible,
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
     * Create a Job-specific chat room on the fly bound directly to a Job ID.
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
                'is_customer_accessible' => (bool) $channel->is_customer_accessible,
            ],
        ]);
    }

    /**
     * Get members of a channel along with all active users available to add.
     */
    public function members(Request $request, ChatChannel $channel): JsonResponse
    {
        $user = $request->user();

        if (! $channel->members()->where('users.id', $user->id)->exists() && $user->role !== 'admin') {
            return response()->json(['error' => 'Unauthorized access'], 403);
        }

        $members = $channel->members()
            ->select('users.id', 'users.name', 'users.email', 'users.role', 'users.department', 'users.avatar', 'users.last_active_at')
            ->get()
            ->map(fn ($m) => [
                'id' => $m->id,
                'name' => $m->name,
                'email' => $m->email,
                'role' => $m->role,
                'department' => $m->department,
                'avatar' => $m->avatar,
                'is_online' => ($m->last_active_at && $m->last_active_at >= now()->subMinutes(3)) || Cache::has("user_online_{$m->id}"),
            ]);

        $allUsers = User::where('is_active', true)
            ->select('id', 'name', 'email', 'role', 'department', 'avatar', 'last_active_at')
            ->orderBy('name')
            ->get()
            ->map(fn ($u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'role' => $u->role,
                'department' => $u->department,
                'avatar' => $u->avatar,
                'is_online' => ($u->last_active_at && $u->last_active_at >= now()->subMinutes(3)) || Cache::has("user_online_{$u->id}"),
            ]);

        return response()->json([
            'channel' => [
                'id' => $channel->id,
                'name' => $channel->name,
                'type' => $channel->type,
                'is_customer_accessible' => (bool) $channel->is_customer_accessible,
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

        if ($user->role !== 'admin' && $channel->created_by !== $user->id && $user->id !== $targetUser->id) {
            return response()->json(['error' => 'Unauthorized to remove members'], 403);
        }

        if ($channel->type === 'general' && $user->role !== 'admin') {
            return response()->json(['error' => 'Cannot leave the general company announcements channel'], 422);
        }

        $channel->members()->detach($targetUser->id);

        $actorText = $user->id === $targetUser->id ? "{$targetUser->name} left the group." : "{$user->name} removed {$targetUser->name} from the group.";
        ChatMessage::create([
            'channel_id' => $channel->id,
            'user_id' => $user->id,
            'message' => "📢 {$actorText}",
        ]);

        return response()->json(['success' => true]);
    }

    /**
     * Rename or update a chat channel.
     */
    public function updateChannel(Request $request, ChatChannel $channel): JsonResponse
    {
        $user = $request->user();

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
     * Archive or unarchive a chat channel for the current user.
     * Rule: The main announcements channel cannot be archived.
     */
    public function toggleArchive(Request $request, ChatChannel $channel): JsonResponse
    {
        $user = $request->user();

        // 1. Restriction: The main general announcements chat cannot be archived
        if ($channel->type === 'general' || $channel->slug === 'general') {
            return response()->json([
                'error' => 'The main announcements chat cannot be archived.',
            ], 422);
        }

        // 2. Ensure user is a member of this channel
        if (! $channel->members()->where('users.id', $user->id)->exists()) {
            if ($user->role === 'admin') {
                $channel->members()->attach($user->id, [
                    'last_read_at' => now(),
                ]);
            } else {
                return response()->json(['error' => 'You are not a member of this channel.'], 403);
            }
        }

        $currentMember = $channel->members()->where('users.id', $user->id)->first();
        $currentArchived = (bool) ($currentMember?->pivot->is_archived ?? false);

        $shouldArchive = $request->has('archive')
            ? $request->boolean('archive')
            : ! $currentArchived;

        $channel->members()->updateExistingPivot($user->id, [
            'is_archived' => $shouldArchive,
            'archived_at' => $shouldArchive ? now() : null,
        ]);

        return response()->json([
            'success' => true,
            'channel_id' => $channel->id,
            'is_archived' => $shouldArchive,
            'message' => $shouldArchive
                ? "Channel #{$channel->name} archived."
                : "Channel #{$channel->name} unarchived.",
        ]);
    }

    /**
     * Edit user's own message in a channel.
     */
    public function updateMessage(Request $request, ChatChannel $channel, ChatMessage $message): JsonResponse
    {
        $user = $request->user();

        if ($message->channel_id !== $channel->id) {
            return response()->json(['error' => 'Message does not belong to this channel'], 404);
        }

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
            'message' => $this->formatMessage($message, $user, $channel),
        ]);
    }

    /**
     * Start a new voice or video call in a channel, or return existing active call room.
     */
    public function startCall(Request $request, ChatChannel $channel): JsonResponse
    {
        $user = $request->user();

        // Ensure user is authorized to participate in this channel
        if (! $channel->members()->where('users.id', $user->id)->exists() && $user->role !== 'admin') {
            return response()->json(['error' => 'Unauthorized to start a call in this room.'], 403);
        }

        $validated = $request->validate([
            'call_type' => 'nullable|string|in:audio,video',
        ]);
        $callType = ($validated['call_type'] ?? 'video') === 'audio' ? 'audio' : 'video';

        // Check if an active call already exists (started within the last 4 hours)
        if ($channel->active_call_room && $channel->active_call_started_at && $channel->active_call_started_at >= now()->subHours(4)) {
            $channel->loadMissing('activeCallUser:id,name,avatar');

            return response()->json([
                'success' => true,
                'room' => $channel->active_call_room,
                'call_type' => $channel->active_call_type,
                'started_at' => $channel->active_call_started_at->toISOString(),
                'user' => $channel->activeCallUser ? [
                    'id' => $channel->activeCallUser->id,
                    'name' => $channel->activeCallUser->name,
                    'avatar' => $channel->activeCallUser->avatar,
                ] : null,
            ]);
        }

        // Generate unique, collision-resistant room name
        $prefix = match ($channel->type) {
            'job' => 'HSCreations_Job_'.($channel->jobTicket?->job_number ?? $channel->id),
            'direct' => 'HSCreations_Direct_'.$channel->id,
            default => 'HSCreations_Channel_'.$channel->id,
        };
        $cleanPrefix = (string) preg_replace('/[^a-zA-Z0-9_-]/', '', $prefix);
        $roomName = $cleanPrefix.'_'.Str::lower(Str::random(8));

        $channel->update([
            'active_call_room' => $roomName,
            'active_call_type' => $callType,
            'active_call_user_id' => $user->id,
            'active_call_started_at' => now(),
        ]);

        $callLabel = $callType === 'audio' ? '📞 Started an audio call' : '📹 Started a video call';
        $callMsg = ChatMessage::create([
            'channel_id' => $channel->id,
            'user_id' => $user->id,
            'message' => $callLabel,
            'attachment_type' => 'call',
            'attachment_name' => $roomName,
            'delivered_at' => now(),
        ]);

        NotificationService::notifyGroupChatMessage($channel, $callMsg, $user);

        return response()->json([
            'success' => true,
            'room' => $roomName,
            'call_type' => $callType,
            'started_at' => $channel->active_call_started_at->toISOString(),
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'avatar' => $user->avatar,
            ],
        ]);
    }

    /**
     * Terminate an active call in the channel.
     */
    public function endCall(Request $request, ChatChannel $channel): JsonResponse
    {
        $user = $request->user();

        if (! $channel->members()->where('users.id', $user->id)->exists() && $user->role !== 'admin') {
            return response()->json(['error' => 'Unauthorized to end call in this room.'], 403);
        }

        if ($channel->active_call_room) {
            $durationText = '';
            if ($channel->active_call_started_at) {
                $seconds = max(1, now()->diffInSeconds($channel->active_call_started_at));
                $minutes = (int) floor($seconds / 60);
                $secs = (int) ($seconds % 60);
                $durationText = $minutes > 0 ? "{$minutes}m {$secs}s" : "{$secs}s";
            }

            $channel->update([
                'active_call_room' => null,
                'active_call_type' => null,
                'active_call_user_id' => null,
                'active_call_started_at' => null,
            ]);

            ChatMessage::create([
                'channel_id' => $channel->id,
                'user_id' => $user->id,
                'message' => '📞 Call ended'.($durationText ? " • Duration: {$durationText}" : ''),
                'attachment_type' => 'call',
                'delivered_at' => now(),
            ]);
        }

        return response()->json(['success' => true]);
    }

    /**
     * Retrieve current call status for a channel.
     */
    public function callStatus(Request $request, ChatChannel $channel): JsonResponse
    {
        $channel->loadMissing('activeCallUser:id,name,avatar');

        $activeCall = null;
        if ($channel->active_call_room) {
            $activeCall = [
                'room' => $channel->active_call_room,
                'type' => $channel->active_call_type,
                'started_at' => $channel->active_call_started_at?->toISOString(),
                'user' => $channel->activeCallUser ? [
                    'id' => $channel->activeCallUser->id,
                    'name' => $channel->activeCallUser->name,
                    'avatar' => $channel->activeCallUser->avatar,
                ] : null,
            ];
        }

        return response()->json([
            'active_call' => $activeCall,
        ]);
    }
}
