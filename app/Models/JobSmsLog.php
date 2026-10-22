<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class JobSmsLog extends Model
{
    use HasFactory;

    protected $fillable = [
        'job_ticket_id',
        'user_id',
        'recipient_phone',
        'recipient_name',
        'message',
        'sms_type',
        'travel_duration_text',
        'travel_distance_text',
        'status',
        'gateway_ref',
        'gateway_response',
        'error_message',
    ];

    /**
     * Associated Job Ticket.
     */
    public function job(): BelongsTo
    {
        return $this->belongsTo(JobTicket::class, 'job_ticket_id');
    }

    /**
     * User who dispatched the SMS.
     */
    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
