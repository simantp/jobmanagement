<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class JobAttachment extends Model
{
    use HasFactory;

    protected $fillable = [
        'job_ticket_id',
        'job_note_id',
        'user_id',
        'photo_index',
        'photo_number',
        'file_path',
        'file_name',
        'file_type',
        'file_size',
        'caption',
    ];

    protected $appends = ['url'];

    protected function casts(): array
    {
        return [
            'photo_index' => 'integer',
            'file_size' => 'integer',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (JobAttachment $attachment): void {
            if ($attachment->job_ticket_id) {
                if (empty($attachment->photo_index)) {
                    $maxIndex = static::where('job_ticket_id', $attachment->job_ticket_id)->max('photo_index') ?? 0;
                    $attachment->photo_index = $maxIndex + 1;
                }

                if (empty($attachment->photo_number)) {
                    $job = $attachment->jobTicket ?: JobTicket::withTrashed()->find($attachment->job_ticket_id);
                    if ($job) {
                        $rawNumber = preg_replace('/^JOB-/i', '', $job->job_number);
                        $cleanJobNumber = ctype_digit($rawNumber) ? (string) (int) $rawNumber : $rawNumber;
                        $attachment->photo_number = $cleanJobNumber.'.'.$attachment->photo_index;
                    }
                }
            }
        });
    }

    public function getUrlAttribute(): string
    {
        if (empty($this->file_path)) {
            return '';
        }

        if (str_starts_with($this->file_path, 'http://') || str_starts_with($this->file_path, 'https://')) {
            return $this->file_path;
        }

        return '/storage/'.ltrim($this->file_path, '/');
    }

    /**
     * @return BelongsTo<JobTicket, $this>
     */
    public function jobTicket(): BelongsTo
    {
        return $this->belongsTo(JobTicket::class);
    }

    /**
     * @return BelongsTo<JobNote, $this>
     */
    public function jobNote(): BelongsTo
    {
        return $this->belongsTo(JobNote::class);
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class)->withTrashed();
    }
}
