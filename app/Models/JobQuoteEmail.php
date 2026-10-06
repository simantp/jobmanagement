<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class JobQuoteEmail extends Model
{
    use HasFactory;

    protected $fillable = [
        'job_quote_id',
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
     * @return BelongsTo<JobQuote, $this>
     */
    public function quote(): BelongsTo
    {
        return $this->belongsTo(JobQuote::class, 'job_quote_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sent_by');
    }
}
