<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class ChatMessage extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'channel_id',
        'user_id',
        'message',
        'attachment_url',
        'attachment_name',
        'attachment_type',
        'voice_duration',
        'location_data',
        'delivered_at',
        'mentions',
    ];

    protected $casts = [
        'mentions' => 'array',
        'location_data' => 'array',
        'delivered_at' => 'datetime',
        'voice_duration' => 'integer',
    ];

    public function channel(): BelongsTo
    {
        return $this->belongsTo(ChatChannel::class, 'channel_id');
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class)->withTrashed();
    }
}
