<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class JobNote extends Model
{
    use HasFactory;

    protected $fillable = [
        'job_ticket_id',
        'user_id',
        'author_name',
        'author_role',
        'content',
        'type',
    ];

    protected $appends = [
        'display_author_name',
        'display_author_role',
        'is_customer',
    ];

    /**
     * Resolve the human-readable author name for timeline presentation.
     * Displays real customer name for inquiries/customer feedback, or staff member name.
     */
    public function getDisplayAuthorNameAttribute(): string
    {
        if (! empty($this->author_name)) {
            return $this->author_name;
        }

        // Resilient fallback: Match "approved online by customer: NAME" (Design Proofs & Quotes)
        if (preg_match('/APPROVED online by customer:\s*([^.\n]+)/i', (string) $this->content, $matches)) {
            $extracted = trim($matches[1]);
            if (! empty($extracted)) {
                return $extracted;
            }
        }

        // Resilient fallback for "Customer NAME requested changes..."
        if (preg_match('/^Customer\s+([^:\n]+?)\s+(?:requested|sent|asked|inquired)/i', (string) $this->content, $matches)) {
            $extracted = trim($matches[1]);
            if (! empty($extracted)) {
                return $extracted;
            }
        }

        // Resilient fallback for existing notes matching customer inquiry pattern
        if (preg_match('/^Customer (?:Inquiry from|Feedback from)?\s*([^(:\n]+)/i', (string) $this->content, $matches)) {
            $extracted = trim($matches[1]);
            if (! empty($extracted)) {
                return $extracted;
            }
        }

        return $this->user?->name ?? 'Staff Member';
    }

    /**
     * Resolve author role badge (Customer vs staff/admin).
     */
    public function getDisplayAuthorRoleAttribute(): string
    {
        if (! empty($this->author_role)) {
            return $this->author_role;
        }

        if (! empty($this->author_name)
            || $this->type === 'customer_inquiry'
            || preg_match('/(?:APPROVED online by customer|^Customer )/i', (string) $this->content)) {
            return 'Customer';
        }

        return $this->user?->role ?? 'staff';
    }

    /**
     * Boolean indicator if note originated from a client.
     */
    public function getIsCustomerAttribute(): bool
    {
        return strtolower($this->getDisplayAuthorRoleAttribute()) === 'customer';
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
     * @return HasMany<JobAttachment, $this>
     */
    public function attachments(): HasMany
    {
        return $this->hasMany(JobAttachment::class);
    }
}
