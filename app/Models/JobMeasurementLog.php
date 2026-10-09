<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class JobMeasurementLog extends Model
{
    use HasFactory;

    protected $fillable = [
        'job_ticket_id',
        'user_id',
        'staff_id',
        'hours_spent',
        'measurement_date',
        'notes',
        'stage_from_id',
        'stage_to_id',
    ];

    protected function casts(): array
    {
        return [
            'hours_spent' => 'decimal:2',
            'measurement_date' => 'date',
        ];
    }

    /**
     * @return BelongsTo<JobTicket, $this>
     */
    public function jobTicket(): BelongsTo
    {
        return $this->belongsTo(JobTicket::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class)->withTrashed();
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function staff(): BelongsTo
    {
        return $this->belongsTo(User::class, 'staff_id')->withTrashed();
    }

    /**
     * @return BelongsTo<WorkflowStage, $this>
     */
    public function stageFrom(): BelongsTo
    {
        return $this->belongsTo(WorkflowStage::class, 'stage_from_id');
    }

    /**
     * @return BelongsTo<WorkflowStage, $this>
     */
    public function stageTo(): BelongsTo
    {
        return $this->belongsTo(WorkflowStage::class, 'stage_to_id');
    }
}
