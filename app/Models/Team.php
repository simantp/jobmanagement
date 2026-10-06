<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class Team extends Model
{
    use HasFactory, SoftDeletes;

    public const TYPE_JOB_SPECIFIC = 'job_specific';

    public const TYPE_TASK_SPECIFIC = 'task_specific';

    public const TYPES = [
        self::TYPE_TASK_SPECIFIC => [
            'key' => self::TYPE_TASK_SPECIFIC,
            'label' => 'Task-Specific Team',
            'badge' => 'Task Crew',
            'description' => 'Dedicated functional squad specializing in particular duties (e.g. Site Installation, Vinyl Wraps, CNC Fabrication)',
        ],
        self::TYPE_JOB_SPECIFIC => [
            'key' => self::TYPE_JOB_SPECIFIC,
            'label' => 'Job-Specific Team',
            'badge' => 'Job Squad',
            'description' => 'Assembled crew dedicated to a specific client work order or multi-day major project',
        ],
    ];

    public const DEFAULT_SPECIALTIES = [
        'Site Installation & Rigging',
        'Vinyl Wrapping & Graphics',
        'CNC Routing & Metalwork',
        'Illuminated & Electrical Signs',
        'Wide Format & Flatbed Printing',
        'Site Survey & Engineering Measurements',
        'Assembly & Quality Inspection',
    ];

    protected $fillable = [
        'name',
        'slug',
        'description',
        'type',
        'specialty',
        'leader_id',
        'job_ticket_id',
        'color',
        'is_active',
    ];

    protected $appends = ['is_archived'];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'deleted_at' => 'datetime',
        ];
    }

    public function getIsArchivedAttribute(): bool
    {
        return $this->trashed();
    }

    protected static function booted(): void
    {
        static::creating(function (Team $team): void {
            if (empty($team->slug)) {
                $team->slug = Str::slug($team->name).'-'.Str::random(5);
            }
        });
    }

    /**
     * The designated Team Leader.
     *
     * @return BelongsTo<User, $this>
     */
    public function leader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'leader_id')->withTrashed();
    }

    /**
     * All staff members belonging to this team.
     *
     * @return BelongsToMany<User>
     */
    public function members(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'team_user')
            ->withPivot('role_in_team')
            ->withTimestamps();
    }

    /**
     * Parent job ticket for job-specific teams.
     *
     * @return BelongsTo<JobTicket, $this>
     */
    public function jobTicket(): BelongsTo
    {
        return $this->belongsTo(JobTicket::class, 'job_ticket_id')->withTrashed();
    }

    /**
     * All jobs assigned to this team.
     *
     * @return HasMany<JobTicket, $this>
     */
    public function assignedJobs(): HasMany
    {
        return $this->hasMany(JobTicket::class, 'team_id');
    }
}
