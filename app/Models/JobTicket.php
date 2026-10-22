<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class JobTicket extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'job_number',
        'title',
        'service_type',
        'description',
        'client_name',
        'contact_person',
        'client_email',
        'client_phone',
        'location',
        'priority',
        'status',
        'tracking_token',
        'current_stage_id',
        'assigned_to',
        'team_id',
        'client_id',
        'created_by',
        'due_date',
        'estimated_hours',
        'actual_hours',
        'measurement_assigned_type',
        'measurement_staff_ids',
        'measurement_team_id',
        'measurement_assigned_at',
        'measurement_assigned_by',
        'measurement_instructions',
        'design_assigned_type',
        'design_staff_ids',
        'design_team_id',
        'design_assigned_at',
        'design_assigned_by',
        'design_instructions',
        'design_claimed_by',
        'design_claimed_at',
        'installation_assigned_type',
        'installation_staff_ids',
        'installation_team_id',
        'installation_assigned_at',
        'installation_assigned_by',
        'installation_instructions',
        'installation_claimed_by',
        'installation_claimed_at',
        'installation_scheduled_date',
        'installation_call_date',
        'installation_called_by',
        'installation_client_confirmed',
        'installation_client_notes',
        'installation_team_status',
        'installation_approved_by',
        'installation_approved_at',
        'installation_reschedule_reason',
    ];

    protected $appends = [
        'is_archived',
        'tracking_url',
        'measurement_staff_members',
        'design_staff_members',
        'design_claimed_by_user',
        'installation_staff_members',
        'installation_claimed_by_user',
    ];

    public function getIsArchivedAttribute(): bool
    {
        return $this->trashed();
    }

    public function getTrackingUrlAttribute(): ?string
    {
        return $this->tracking_token ? route('jobs.public.tracking', $this->tracking_token) : null;
    }

    /**
     * @return Collection<int, User>
     */
    public function getMeasurementStaffMembersAttribute(): Collection
    {
        if (! empty($this->measurement_staff_ids) && is_array($this->measurement_staff_ids)) {
            return User::whereIn('id', $this->measurement_staff_ids)
                ->select('id', 'name', 'email', 'role', 'department', 'avatar', 'phone')
                ->get();
        }

        if ($this->measurement_team_id && $this->relationLoaded('measurementTeam') && $this->measurementTeam) {
            $members = $this->measurementTeam->members;
            if ($this->measurementTeam->leader && ! $members->contains('id', $this->measurementTeam->leader_id)) {
                $members->push($this->measurementTeam->leader);
            }

            return $members;
        }

        return collect();
    }

    /**
     * @return Collection<int, User>
     */
    public function getDesignStaffMembersAttribute(): Collection
    {
        if (! empty($this->design_staff_ids) && is_array($this->design_staff_ids)) {
            return User::whereIn('id', $this->design_staff_ids)
                ->select('id', 'name', 'email', 'role', 'department', 'avatar', 'phone')
                ->get();
        }

        if ($this->design_team_id && $this->relationLoaded('designTeam') && $this->designTeam) {
            $members = $this->designTeam->members;
            if ($this->designTeam->leader && ! $members->contains('id', $this->designTeam->leader_id)) {
                $members->push($this->designTeam->leader);
            }

            return $members;
        }

        return collect();
    }

    public function getDesignClaimedByUserAttribute(): ?User
    {
        if ($this->relationLoaded('designClaimedByUser')) {
            return $this->getRelation('designClaimedByUser');
        }
        if ($this->relationLoaded('designClaimedBy')) {
            return $this->getRelation('designClaimedBy');
        }
        if (! empty($this->design_claimed_by)) {
            return User::find($this->design_claimed_by);
        }

        return null;
    }

    /**
     * @return Collection<int, User>
     */
    public function getInstallationStaffMembersAttribute(): Collection
    {
        if (! empty($this->installation_staff_ids) && is_array($this->installation_staff_ids)) {
            return User::whereIn('id', $this->installation_staff_ids)
                ->select('id', 'name', 'email', 'role', 'department', 'avatar', 'phone')
                ->get();
        }

        if ($this->installation_team_id && $this->relationLoaded('installationTeam') && $this->installationTeam) {
            $members = $this->installationTeam->members;
            if ($this->installationTeam->leader && ! $members->contains('id', $this->installationTeam->leader_id)) {
                $members->push($this->installationTeam->leader);
            }

            return $members;
        }

        return collect();
    }

    public function getInstallationClaimedByUserAttribute(): ?User
    {
        if ($this->relationLoaded('installationClaimedByUser')) {
            return $this->getRelation('installationClaimedByUser');
        }
        if ($this->relationLoaded('installationClaimedBy')) {
            return $this->getRelation('installationClaimedBy');
        }
        if (! empty($this->installation_claimed_by)) {
            return User::find($this->installation_claimed_by);
        }

        return null;
    }

    public function ensureTrackingToken(): string
    {
        if (empty($this->tracking_token)) {
            $newToken = Str::random(40);
            $this->update(['tracking_token' => $newToken]);

            return $newToken;
        }

        return $this->tracking_token;
    }

    public static function generateNextJobNumber(): string
    {
        $existingJobNumbers = static::withTrashed()
            ->whereNotNull('job_number')
            ->pluck('job_number');

        $maxNumeric = 1000;

        foreach ($existingJobNumbers as $num) {
            if (preg_match('/JOB-0*(\d+)/i', (string) $num, $matches)) {
                $val = (int) $matches[1];
                if ($val > $maxNumeric) {
                    $maxNumeric = $val;
                }
            }
        }

        $nextNumeric = $maxNumeric + 1;
        do {
            $candidate = 'JOB-'.str_pad((string) $nextNumeric, 5, '0', STR_PAD_LEFT);
            $nextNumeric++;
        } while (static::withTrashed()->where('job_number', $candidate)->exists());

        return $candidate;
    }

    protected function casts(): array
    {
        return [
            'due_date' => 'date',
            'estimated_hours' => 'decimal:2',
            'actual_hours' => 'decimal:2',
            'current_stage_id' => 'integer',
            'team_id' => 'integer',
            'client_id' => 'integer',
            'measurement_staff_ids' => 'array',
            'measurement_team_id' => 'integer',
            'measurement_assigned_by' => 'integer',
            'measurement_assigned_at' => 'datetime',
            'design_staff_ids' => 'array',
            'design_team_id' => 'integer',
            'design_assigned_by' => 'integer',
            'design_assigned_at' => 'datetime',
            'design_claimed_by' => 'integer',
            'design_claimed_at' => 'datetime',
            'installation_staff_ids' => 'array',
            'installation_team_id' => 'integer',
            'installation_assigned_by' => 'integer',
            'installation_assigned_at' => 'datetime',
            'installation_claimed_by' => 'integer',
            'installation_claimed_at' => 'datetime',
            'installation_scheduled_date' => 'date',
            'installation_call_date' => 'datetime',
            'installation_called_by' => 'integer',
            'installation_approved_by' => 'integer',
            'installation_approved_at' => 'datetime',
            'deleted_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (JobTicket $jobTicket): void {
            if (empty($jobTicket->job_number) || static::withTrashed()->where('job_number', $jobTicket->job_number)->exists()) {
                $jobTicket->job_number = static::generateNextJobNumber();
            }

            if (empty($jobTicket->current_stage_id)) {
                $defaultStage = WorkflowStage::where('is_default', true)->first() ?? WorkflowStage::orderBy('sort_order')->first();
                if ($defaultStage) {
                    $jobTicket->current_stage_id = $defaultStage->id;
                }
            }

            if (empty($jobTicket->tracking_token)) {
                $jobTicket->tracking_token = Str::random(40);
            }
        });

        static::created(function (JobTicket $jobTicket): void {
            if ($jobTicket->current_stage_id) {
                $stage = WorkflowStage::find($jobTicket->current_stage_id);
                JobStageHistory::create([
                    'job_ticket_id' => $jobTicket->id,
                    'workflow_stage_id' => $jobTicket->current_stage_id,
                    'stage_name' => $stage ? $stage->name : 'Lead',
                    'user_id' => $jobTicket->created_by,
                    'entered_at' => $jobTicket->created_at ?: now(),
                    'notes' => 'Initial stage upon ticket creation.',
                ]);
            }
        });
    }

    /**
     * @return BelongsTo<WorkflowStage, $this>
     */
    public function currentStage(): BelongsTo
    {
        return $this->belongsTo(WorkflowStage::class, 'current_stage_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function assignedUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to')->withTrashed();
    }

    /**
     * @return BelongsTo<Team, $this>
     */
    public function team(): BelongsTo
    {
        return $this->belongsTo(Team::class, 'team_id')->withTrashed();
    }

    /**
     * @return BelongsTo<Team, $this>
     */
    public function measurementTeam(): BelongsTo
    {
        return $this->belongsTo(Team::class, 'measurement_team_id')->withTrashed();
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function measurementAssignedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'measurement_assigned_by')->withTrashed();
    }

    /**
     * @return BelongsTo<Team, $this>
     */
    public function designTeam(): BelongsTo
    {
        return $this->belongsTo(Team::class, 'design_team_id')->withTrashed();
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function designAssignedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'design_assigned_by')->withTrashed();
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function designClaimedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'design_claimed_by')->withTrashed();
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function designClaimedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'design_claimed_by')->withTrashed();
    }

    /**
     * @return BelongsTo<Team, $this>
     */
    public function installationTeam(): BelongsTo
    {
        return $this->belongsTo(Team::class, 'installation_team_id')->withTrashed();
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function installationAssignedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'installation_assigned_by')->withTrashed();
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function installationClaimedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'installation_claimed_by')->withTrashed();
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function installationClaimedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'installation_claimed_by')->withTrashed();
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function installationCalledBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'installation_called_by')->withTrashed();
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function installationApprovedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'installation_approved_by')->withTrashed();
    }

    /**
     * @return BelongsTo<Client, $this>
     */
    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class, 'client_id')->withTrashed();
    }

    /**
     * Teams created specifically for this work order.
     *
     * @return HasMany<Team, $this>
     */
    public function jobSpecificTeams(): HasMany
    {
        return $this->hasMany(Team::class, 'job_ticket_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by')->withTrashed();
    }

    /**
     * @return HasMany<JobNote, $this>
     */
    public function notes(): HasMany
    {
        return $this->hasMany(JobNote::class)->latest();
    }

    /**
     * @return HasMany<JobAttachment, $this>
     */
    public function attachments(): HasMany
    {
        return $this->hasMany(JobAttachment::class)->latest();
    }

    /**
     * @return HasMany<JobMaterial, $this>
     */
    public function materials(): HasMany
    {
        return $this->hasMany(JobMaterial::class)->latest();
    }

    /**
     * @return HasMany<JobQuote, $this>
     */
    public function quotes(): HasMany
    {
        return $this->hasMany(JobQuote::class)->latest();
    }

    /**
     * @return HasMany<JobStageEmail, $this>
     */
    public function stageEmails(): HasMany
    {
        return $this->hasMany(JobStageEmail::class)->latest();
    }

    /**
     * @return HasMany<JobSmsLog, $this>
     */
    public function smsLogs(): HasMany
    {
        return $this->hasMany(JobSmsLog::class)->latest();
    }

    /**
     * @return HasMany<JobDesignProof, $this>
     */
    public function designProofs(): HasMany
    {
        return $this->hasMany(JobDesignProof::class)->latest();
    }

    /**
     * @return HasOne<JobDesignProof, $this>
     */
    public function latestDesignProof(): HasOne
    {
        return $this->hasOne(JobDesignProof::class)->latestOfMany();
    }

    /**
     * @return HasMany<JobMeasurementLog, $this>
     */
    public function measurementLogs(): HasMany
    {
        return $this->hasMany(JobMeasurementLog::class)->latest();
    }

    /**
     * Full chronological history of stage changes with timestamps and durations.
     *
     * @return HasMany<JobStageHistory, $this>
     */
    public function stageHistories(): HasMany
    {
        return $this->hasMany(JobStageHistory::class, 'job_ticket_id')->orderBy('entered_at', 'asc');
    }

    /**
     * Transition the job to a new workflow stage and log timestamps/duration.
     */
    public function transitionToStage(int|WorkflowStage $stage, ?int $userId = null, ?string $notes = null): JobStageHistory
    {
        $stageModel = $stage instanceof WorkflowStage ? $stage : WorkflowStage::findOrFail($stage);
        $now = now();

        // 1. Close current active stage record if open
        $lastOpen = $this->stageHistories()->whereNull('exited_at')->latest('entered_at')->first();
        if ($lastOpen) {
            $diffSeconds = $lastOpen->entered_at ? $lastOpen->entered_at->diffInSeconds($now) : 0;
            $lastOpen->update([
                'exited_at' => $now,
                'duration_seconds' => $diffSeconds,
                'duration_hours' => round($diffSeconds / 3600, 2),
            ]);
        }

        // 2. Update job current stage (auto-complete status if final Job Completed stage)
        $updateData = ['current_stage_id' => $stageModel->id];
        if ($stageModel->slug === 'job-completed' || str_contains(strtolower($stageModel->name), 'job completed')) {
            $updateData['status'] = 'completed';
        } elseif ($this->status === 'completed') {
            $updateData['status'] = 'in_progress';
        }
        $this->update($updateData);

        // 3. Create new stage history record
        return $this->stageHistories()->create([
            'workflow_stage_id' => $stageModel->id,
            'stage_name' => $stageModel->name,
            'user_id' => $userId,
            'entered_at' => $now,
            'notes' => $notes,
        ]);
    }

    /**
     * Filter query by search, status, priority, assigned_to.
     *
     * @param  Builder<JobTicket>  $query
     * @param  array<string, mixed>  $filters
     */
    public function scopeFilter(Builder $query, array $filters): void
    {
        if (! empty($filters['search'])) {
            $search = '%'.$filters['search'].'%';
            $query->where(function (Builder $q) use ($search): void {
                $q->where('title', 'like', $search)
                    ->orWhere('job_number', 'like', $search)
                    ->orWhere('client_name', 'like', $search)
                    ->orWhere('contact_person', 'like', $search)
                    ->orWhere('service_type', 'like', $search)
                    ->orWhere('location', 'like', $search);
            });
        }

        if (! empty($filters['status']) && $filters['status'] !== 'all') {
            $query->where('status', $filters['status']);
        }

        if (! empty($filters['priority']) && $filters['priority'] !== 'all') {
            $query->where('priority', $filters['priority']);
        }

        if (! empty($filters['assigned_to']) && $filters['assigned_to'] !== 'all') {
            $query->where('assigned_to', $filters['assigned_to']);
        }

        if (! empty($filters['team_id']) && $filters['team_id'] !== 'all') {
            $query->where('team_id', $filters['team_id']);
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

        if (isset($filters['archived']) && in_array($filters['archived'], ['1', 'true', 'archived'], true)) {
            $query->onlyTrashed();
        } elseif (isset($filters['archived']) && $filters['archived'] === 'all') {
            $query->withTrashed();
        }
    }
}
