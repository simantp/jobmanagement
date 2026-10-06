<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class JobQuoteItem extends Model
{
    use HasFactory;

    protected $fillable = [
        'job_quote_id',
        'description',
        'quantity',
        'unit',
        'unit_price',
        'total',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'decimal:2',
            'unit_price' => 'decimal:2',
            'total' => 'decimal:2',
            'sort_order' => 'integer',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (JobQuoteItem $item): void {
            $item->total = round((float) $item->quantity * (float) $item->unit_price, 2);
        });
    }

    /**
     * @return BelongsTo<JobQuote, $this>
     */
    public function quote(): BelongsTo
    {
        return $this->belongsTo(JobQuote::class, 'job_quote_id');
    }
}
