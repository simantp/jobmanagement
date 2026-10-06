<?php

namespace App\Models;

use App\Services\WebPushService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Log;

class AppNotification extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'job_ticket_id',
        'actor_id',
        'type',
        'title',
        'message',
        'action_url',
        'data',
        'read_at',
    ];

    protected static function booted(): void
    {
        static::created(function (AppNotification $notification) {
            try {
                WebPushService::sendToUser($notification->user_id, [
                    'title' => $notification->title,
                    'body' => $notification->message,
                    'url' => $notification->action_url ?: '/',
                    'data' => [
                        'notification_id' => $notification->id,
                        'type' => $notification->type,
                        'job_ticket_id' => $notification->job_ticket_id,
                        'url' => $notification->action_url ?: '/',
                    ],
                ]);
            } catch (\Throwable $e) {
                Log::error('WebPush dispatch failed on AppNotification: '.$e->getMessage());
            }
        });
    }

    protected function casts(): array
    {
        return [
            'data' => 'array',
            'read_at' => 'datetime',
        ];
    }

    /**
     * The recipient user of this notification.
     *
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * The associated job ticket or lead (if applicable).
     *
     * @return BelongsTo<JobTicket, $this>
     */
    public function jobTicket(): BelongsTo
    {
        return $this->belongsTo(JobTicket::class, 'job_ticket_id')->withTrashed();
    }

    /**
     * The user who triggered the event.
     *
     * @return BelongsTo<User, $this>
     */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor_id');
    }

    /**
     * Scope to only unread notifications.
     *
     * @param  Builder<$this>  $query
     * @return Builder<$this>
     */
    public function scopeUnread(Builder $query): Builder
    {
        return $query->whereNull('read_at');
    }

    /**
     * Scope to only read notifications.
     *
     * @param  Builder<$this>  $query
     * @return Builder<$this>
     */
    public function scopeRead(Builder $query): Builder
    {
        return $query->whereNotNull('read_at');
    }

    /**
     * Mark this notification as read.
     */
    public function markAsRead(): bool
    {
        return $this->update(['read_at' => now()]);
    }
}
