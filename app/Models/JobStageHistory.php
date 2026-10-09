<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

class JobStageHistory extends Model
{
    use HasFactory;

    protected $fillable = [
        'job_ticket_id',
        'workflow_stage_id',
        'stage_name',
        'user_id',
        'entered_at',
        'exited_at',
        'duration_seconds',
        'duration_hours',
        'notes',
    ];

    protected $appends = [
        'is_active',
        'computed_duration_hours',
    ];

    protected function casts(): array
    {
        return [
            'entered_at' => 'datetime',
            'exited_at' => 'datetime',
            'duration_seconds' => 'integer',
            'duration_hours' => 'decimal:2',
        ];
    }

    /**
     * Whether this stage is currently active (ongoing).
     */
    public function getIsActiveAttribute(): bool
    {
        return $this->exited_at === null;
    }

    /**
     * Duration in hours, computed in real-time until now if stage is still active.
     */
    public function getComputedDurationHoursAttribute(): float
    {
        if ($this->duration_hours !== null && (float) $this->duration_hours > 0) {
            return (float) $this->duration_hours;
        }

        if ($this->entered_at) {
            $endTime = $this->exited_at ?: Carbon::now();
            $seconds = max(0, $this->entered_at->diffInSeconds($endTime));

            return round($seconds / 3600, 2);
        }

        return 0.00;
    }

    /**
     * @return BelongsTo<JobTicket, $this>
     */
    public function jobTicket(): BelongsTo
    {
        return $this->belongsTo(JobTicket::class, 'job_ticket_id');
    }

    /**
     * @return BelongsTo<WorkflowStage, $this>
     */
    public function stage(): BelongsTo
    {
        return $this->belongsTo(WorkflowStage::class, 'workflow_stage_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id')->withTrashed();
    }
}
