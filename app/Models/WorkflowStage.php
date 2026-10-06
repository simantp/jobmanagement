<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class WorkflowStage extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'slug',
        'color',
        'description',
        'sort_order',
        'is_active',
        'is_default',
    ];

    protected function casts(): array
    {
        return [
            'sort_order' => 'integer',
            'is_active' => 'boolean',
            'is_default' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (WorkflowStage $stage): void {
            if (empty($stage->slug)) {
                $baseSlug = Str::slug($stage->name);
                $slug = $baseSlug;
                $counter = 1;
                while (static::where('slug', $slug)->exists()) {
                    $slug = "{$baseSlug}-{$counter}";
                    $counter++;
                }
                $stage->slug = $slug;
            }

            if ($stage->sort_order === 0) {
                $maxOrder = static::max('sort_order') ?? 0;
                $stage->sort_order = $maxOrder + 10;
            }
        });
    }

    /**
     * Scope query to active stages in visual sort order.
     */
    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true)->orderBy('sort_order', 'asc');
    }

    /**
     * @return HasMany<JobTicket, $this>
     */
    public function jobs(): HasMany
    {
        return $this->hasMany(JobTicket::class, 'current_stage_id');
    }
}
