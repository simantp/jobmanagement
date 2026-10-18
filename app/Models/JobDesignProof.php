<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class JobDesignProof extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'job_ticket_id',
        'proof_number',
        'version',
        'title',
        'status',
        'notes',
        'public_token',
        'sent_at',
        'sent_by',
        'approved_at',
        'approved_by_name',
        'approved_by_email',
        'client_notes',
        'created_by',
    ];

    protected $appends = ['public_url'];

    protected function casts(): array
    {
        return [
            'version' => 'integer',
            'sent_at' => 'datetime',
            'approved_at' => 'datetime',
            'deleted_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (JobDesignProof $proof): void {
            if (empty($proof->public_token)) {
                $proof->public_token = Str::random(40);
            }

            if (empty($proof->proof_number)) {
                $count = static::where('job_ticket_id', $proof->job_ticket_id)->count() + 1;
                $job = $proof->jobTicket ?? JobTicket::find($proof->job_ticket_id);
                $prefix = $job ? str_replace('JOB-', 'DP-', $job->job_number) : 'DP-'.str_pad((string) $proof->job_ticket_id, 4, '0', STR_PAD_LEFT);
                $proof->proof_number = "{$prefix}-V{$count}";
            }
        });
    }

    public function getPublicUrlAttribute(): string
    {
        return url("/design-proofs/view/{$this->public_token}");
    }

    /**
     * @return BelongsTo<JobTicket, $this>
     */
    public function jobTicket(): BelongsTo
    {
        return $this->belongsTo(JobTicket::class)->withTrashed();
    }

    /**
     * @return HasMany<JobDesignProofFile, $this>
     */
    public function files(): HasMany
    {
        return $this->hasMany(JobDesignProofFile::class, 'job_design_proof_id');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sent_by');
    }
}
