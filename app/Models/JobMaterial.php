<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class JobMaterial extends Model
{
    use HasFactory;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'job_ticket_id',
        'created_by',
        'name',
        'category',
        'quantity',
        'unit',
        'unit_cost',
        'total_cost',
        'supplier',
        'status',
        'notes',
    ];

    /**
     * The attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'quantity' => 'float',
            'unit_cost' => 'float',
            'total_cost' => 'float',
        ];
    }

    /**
     * Bootstrap the model and its traits.
     */
    protected static function booted(): void
    {
        static::saving(function (JobMaterial $material): void {
            if ($material->unit_cost !== null && $material->unit_cost > 0) {
                $material->total_cost = round((float) $material->quantity * (float) $material->unit_cost, 2);
            }
        });
    }

    /**
     * Get the job ticket this material belongs to.
     */
    public function jobTicket(): BelongsTo
    {
        return $this->belongsTo(JobTicket::class, 'job_ticket_id');
    }

    /**
     * Get the user who logged this material.
     */
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
