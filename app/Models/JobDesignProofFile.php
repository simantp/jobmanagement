<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class JobDesignProofFile extends Model
{
    use HasFactory;

    protected $fillable = [
        'job_design_proof_id',
        'file_path',
        'file_name',
        'file_type',
        'file_size',
        'caption',
    ];

    protected $appends = ['file_url', 'is_image', 'is_pdf'];

    protected function casts(): array
    {
        return [
            'file_size' => 'integer',
        ];
    }

    public function getFileUrlAttribute(): string
    {
        return Storage::disk('public')->url($this->file_path);
    }

    public function getIsImageAttribute(): bool
    {
        if (str_starts_with($this->file_type ?? '', 'image/')) {
            return true;
        }

        $extension = strtolower(pathinfo($this->file_name, PATHINFO_EXTENSION));

        return in_array($extension, ['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg']);
    }

    public function getIsPdfAttribute(): bool
    {
        if ($this->file_type === 'application/pdf') {
            return true;
        }

        $extension = strtolower(pathinfo($this->file_name, PATHINFO_EXTENSION));

        return $extension === 'pdf';
    }

    /**
     * @return BelongsTo<JobDesignProof, $this>
     */
    public function designProof(): BelongsTo
    {
        return $this->belongsTo(JobDesignProof::class, 'job_design_proof_id');
    }
}
