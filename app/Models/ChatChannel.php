<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class ChatChannel extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'slug',
        'type', // 'general', 'team', 'job', 'direct'
        'description',
        'is_customer_accessible',
        'team_id',
        'job_ticket_id',
        'created_by',
        'active_call_room',
        'active_call_type',
        'active_call_user_id',
        'active_call_started_at',
    ];

    protected $casts = [
        'is_customer_accessible' => 'boolean',
        'active_call_started_at' => 'datetime',
    ];

    public function activeCallUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'active_call_user_id');
    }

    public function team(): BelongsTo
    {
        return $this->belongsTo(Team::class);
    }

    public function jobTicket(): BelongsTo
    {
        return $this->belongsTo(JobTicket::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function members(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'chat_channel_members', 'channel_id', 'user_id')
            ->withPivot('last_read_at', 'is_muted', 'is_archived', 'archived_at')
            ->withTimestamps();
    }

    public function messages(): HasMany
    {
        return $this->hasMany(ChatMessage::class, 'channel_id');
    }

    public function latestMessage(): HasOne
    {
        return $this->hasOne(ChatMessage::class, 'channel_id')->latestOfMany();
    }
}
