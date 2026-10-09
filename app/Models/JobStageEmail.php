<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class JobStageEmail extends Model
{
    use HasFactory;

    protected $fillable = [
        'job_ticket_id',
        'workflow_stage_id',
        'email_type',
        'sent_by',
        'recipient_email',
        'recipient_name',
        'subject',
        'body_content',
        'sent_at',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'sent_at' => 'datetime',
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
     * @return BelongsTo<WorkflowStage, $this>
     */
    public function workflowStage(): BelongsTo
    {
        return $this->belongsTo(WorkflowStage::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sent_by');
    }
}
