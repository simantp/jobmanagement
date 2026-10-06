<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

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
        'current_stage_id',
        'assigned_to',
        'team_id',
        'client_id',
        'created_by',
        'due_date',
        'estimated_hours',
        'actual_hours',
    ];

    protected $appends = ['is_archived'];

    public function getIsArchivedAttribute(): bool
    {
        return $this->trashed();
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
            'deleted_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (JobTicket $jobTicket): void {
            if (empty($jobTicket->job_number)) {
                $maxId = static::max('id') ?? 0;
                $jobTicket->job_number = 'JOB-'.str_pad((string) ($maxId + 1001), 5, '0', STR_PAD_LEFT);
            }

            if (empty($jobTicket->current_stage_id)) {
                $defaultStage = WorkflowStage::where('is_default', true)->first() ?? WorkflowStage::orderBy('sort_order')->first();
                if ($defaultStage) {
                    $jobTicket->current_stage_id = $defaultStage->id;
                }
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
