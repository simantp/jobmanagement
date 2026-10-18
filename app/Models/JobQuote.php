<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Str;

class JobQuote extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'job_ticket_id',
        'quote_number',
        'version',
        'title',
        'status',
        'subtotal',
        'tax_rate',
        'tax_amount',
        'discount_amount',
        'grand_total',
        'notes',
        'valid_until',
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
            'subtotal' => 'decimal:2',
            'tax_rate' => 'decimal:2',
            'tax_amount' => 'decimal:2',
            'discount_amount' => 'decimal:2',
            'grand_total' => 'decimal:2',
            'valid_until' => 'date',
            'sent_at' => 'datetime',
            'approved_at' => 'datetime',
            'deleted_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (JobQuote $quote): void {
            if (empty($quote->public_token)) {
                $quote->public_token = Str::random(40);
            }

            if (empty($quote->quote_number)) {
                $count = static::where('job_ticket_id', $quote->job_ticket_id)->count() + 1;
                $job = $quote->jobTicket ?? JobTicket::find($quote->job_ticket_id);
                $prefix = $job ? str_replace('JOB-', 'QT-', $job->job_number) : 'QT-'.str_pad((string) $quote->job_ticket_id, 4, '0', STR_PAD_LEFT);
                $quote->quote_number = "{$prefix}-V{$count}";
            }

            if (empty($quote->valid_until)) {
                $quote->valid_until = now()->addDays(30);
            }
        });
    }

    public function getPublicUrlAttribute(): string
    {
        return url("/quotes/view/{$this->public_token}");
    }

    /**
     * @return BelongsTo<JobTicket, $this>
     */
    public function jobTicket(): BelongsTo
    {
        return $this->belongsTo(JobTicket::class)->withTrashed();
    }

    /**
     * @return HasMany<JobQuoteItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(JobQuoteItem::class)->orderBy('sort_order')->orderBy('id');
    }

    /**
     * @return HasMany<JobQuoteEmail, $this>
     */
    public function emails(): HasMany
    {
        return $this->hasMany(JobQuoteEmail::class)->latest();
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

    /**
     * Recalculate and update totals based on line items.
     */
    public function recalculateTotals(): void
    {
        $subtotal = (float) $this->items()->sum('total');
        $discount = (float) ($this->discount_amount ?? 0);
        $taxable = max(0, $subtotal - $discount);
        $taxRate = (float) ($this->tax_rate ?? 10.00);
        $taxAmount = round($taxable * ($taxRate / 100), 2);
        $grandTotal = round($taxable + $taxAmount, 2);

        $this->update([
            'subtotal' => $subtotal,
            'tax_amount' => $taxAmount,
            'grand_total' => $grandTotal,
        ]);
    }
}
