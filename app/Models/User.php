<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, SoftDeletes;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'role',
        'phone',
        'department',
        'permissions',
        'avatar',
        'is_active',
        'last_active_at',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected $appends = ['is_archived'];

    public function getIsArchivedAttribute(): bool
    {
        return $this->trashed();
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
            'permissions' => 'array',
            'last_active_at' => 'datetime',
            'deleted_at' => 'datetime',
        ];
    }

    public const PERMISSIONS_LIST = [
        'jobs.view_all' => [
            'key' => 'jobs.view_all',
            'label' => 'View All Jobs',
            'group' => 'Jobs & Work Orders',
            'description' => 'Can browse and inspect all company jobs across the entire team',
        ],
        'jobs.create' => [
            'key' => 'jobs.create',
            'label' => 'Create Jobs',
            'group' => 'Jobs & Work Orders',
            'description' => 'Can dispatch new jobs and convert customer inquiries into active work orders',
        ],
        'jobs.edit' => [
            'key' => 'jobs.edit',
            'label' => 'Edit Jobs',
            'group' => 'Jobs & Work Orders',
            'description' => 'Can update job titles, services, and project specifications',
        ],
        'jobs.edit_schedule' => [
            'key' => 'jobs.edit_schedule',
            'label' => 'Edit Assignment, Schedule & Budget',
            'group' => 'Jobs & Work Orders',
            'description' => 'Can reassign staff, teams, change target due dates, and update schedule/budget details',
        ],
        'jobs.archive' => [
            'key' => 'jobs.archive',
            'label' => 'Archive & Restore Jobs',
            'group' => 'Jobs & Work Orders',
            'description' => 'Can soft-delete jobs to archive or restore previously archived work orders',
        ],
        'leads.manage' => [
            'key' => 'leads.manage',
            'label' => 'Capture & Manage Leads',
            'group' => 'Leads Pipeline',
            'description' => 'Can capture prospective leads, edit lead contacts, and update lead requirements',
        ],
        'workflow.change_stage' => [
            'key' => 'workflow.change_stage',
            'label' => 'Advance Workflow Stage',
            'group' => 'Workflow & Stages',
            'description' => 'Can transition jobs across production and delivery stages with authentication',
        ],
        'quotes.manage' => [
            'key' => 'quotes.manage',
            'label' => 'Create & Send Quotes',
            'group' => 'Quotes & Estimates',
            'description' => 'Can build itemized quotes, compute pricing, and send branded emails to clients',
        ],
        'quotes.approve' => [
            'key' => 'quotes.approve',
            'label' => 'Approve Quotes on Behalf',
            'group' => 'Quotes & Estimates',
            'description' => 'Can record client approval or authorize quotation sign-offs internally',
        ],
        'photos.upload' => [
            'key' => 'photos.upload',
            'label' => 'Upload Site Photos',
            'group' => 'Site Photos & Gallery',
            'description' => 'Can snap camera photos and attach site progress images with sequential IDs',
        ],
        'materials.manage' => [
            'key' => 'materials.manage',
            'label' => 'Manage Materials & Costs',
            'group' => 'Materials & Inventory',
            'description' => 'Can add, edit, and track job materials, fixings, substrates, and supplier costs',
        ],
        'notes.create' => [
            'key' => 'notes.create',
            'label' => 'Post Notes & Log Hours',
            'group' => 'Timeline & Activity',
            'description' => 'Can log work updates, client comments, and record billable work hours',
        ],
        'measurements.assign' => [
            'key' => 'measurements.assign',
            'label' => 'Assign Measurement Tasks',
            'group' => 'Measurements & Site Survey',
            'description' => 'Can assign site measurement surveys to technicians, staff groups, or team crews',
        ],
        'measurements.complete_on_site' => [
            'key' => 'measurements.complete_on_site',
            'label' => 'Complete On-Site Survey',
            'group' => 'Measurements & Site Survey',
            'description' => 'Can log compulsory site photos, record on-site labor hours, and advance to Measurement Completed',
        ],
        'design.manage' => [
            'key' => 'design.manage',
            'label' => 'Manage Design Proofs',
            'group' => 'Design Desk & Artwork',
            'description' => 'Can upload proof mockups, manage customer review links, and process design revisions',
        ],
        'teams.manage' => [
            'key' => 'teams.manage',
            'label' => 'Manage Teams & Crews',
            'group' => 'Teams & Field Crews',
            'description' => 'Can create work crews, assign crew leaders, and roster staff specialists',
        ],
        'clients.manage' => [
            'key' => 'clients.manage',
            'label' => 'Manage Client Accounts',
            'group' => 'Clients & Accounts',
            'description' => 'Can create and update client profiles, corporate contacts, and customer address records',
        ],
    ];

    public const DEFAULT_STAFF_PERMISSIONS = [
        'jobs.view_all',
        'jobs.create',
        'jobs.edit',
        'leads.manage',
        'workflow.change_stage',
        'photos.upload',
        'materials.manage',
        'notes.create',
        'measurements.complete_on_site',
    ];

    /**
     * Get the effective permissions list for this user.
     *
     * @return list<string>
     */
    public function effectivePermissions(): array
    {
        if ($this->isAdmin()) {
            return array_keys(self::PERMISSIONS_LIST);
        }

        return is_array($this->permissions) ? array_values($this->permissions) : self::DEFAULT_STAFF_PERMISSIONS;
    }

    public function hasPermission(string $permission): bool
    {
        if ($this->isAdmin()) {
            return true;
        }

        return in_array($permission, $this->effectivePermissions(), true);
    }

    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }

    public function isStaff(): bool
    {
        return $this->role === 'staff';
    }

    /**
     * Jobs assigned to this user.
     *
     * @return HasMany<JobTicket, $this>
     */
    public function assignedJobs(): HasMany
    {
        return $this->hasMany(JobTicket::class, 'assigned_to');
    }

    /**
     * Jobs created by this user.
     *
     * @return HasMany<JobTicket, $this>
     */
    public function createdJobs(): HasMany
    {
        return $this->hasMany(JobTicket::class, 'created_by');
    }

    /**
     * Notes created by this user.
     *
     * @return HasMany<JobNote, $this>
     */
    public function jobNotes(): HasMany
    {
        return $this->hasMany(JobNote::class);
    }

    /**
     * Notifications received by this user.
     *
     * @return HasMany<AppNotification, $this>
     */
    public function appNotifications(): HasMany
    {
        return $this->hasMany(AppNotification::class)->latest();
    }

    /**
     * Push subscriptions for web push notifications.
     *
     * @return HasMany<PushSubscription, $this>
     */
    public function pushSubscriptions(): HasMany
    {
        return $this->hasMany(PushSubscription::class);
    }

    /**
     * Teams this user belongs to as a member.
     *
     * @return BelongsToMany<Team>
     */
    public function teams(): BelongsToMany
    {
        return $this->belongsToMany(Team::class, 'team_user')
            ->withPivot('role_in_team')
            ->withTimestamps();
    }

    /**
     * Teams where this user is the designated Team Leader.
     *
     * @return HasMany<Team, $this>
     */
    public function ledTeams(): HasMany
    {
        return $this->hasMany(Team::class, 'leader_id');
    }

    /**
     * Chat channels this user belongs to.
     *
     * @return BelongsToMany<ChatChannel>
     */
    public function chatChannels(): BelongsToMany
    {
        return $this->belongsToMany(ChatChannel::class, 'chat_channel_members', 'user_id', 'channel_id')
            ->withPivot('last_read_at', 'is_muted', 'is_archived', 'archived_at')
            ->withTimestamps();
    }

    /**
     * Get the total unread chat message count across all channels this user is a member of.
     */
    public function unreadChatCount(): int
    {
        $channels = $this->chatChannels()->get(['chat_channels.id']);
        if ($channels->isEmpty()) {
            return 0;
        }

        $total = 0;
        foreach ($channels as $channel) {
            $lastReadAt = $channel->pivot->last_read_at;
            $unread = $channel->messages()
                ->when($lastReadAt, fn ($q) => $q->where('created_at', '>', $lastReadAt))
                ->where('user_id', '!=', $this->id)
                ->count();
            $total += $unread;
        }

        return $total;
    }
}
