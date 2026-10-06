<?php

namespace App\Http\Controllers;

use App\Models\AppNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class NotificationController extends Controller
{
    /**
     * Display a paginated listing of notifications for the current user.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();

        $query = AppNotification::where('user_id', $user->id)
            ->where('type', '!=', 'chat_message')
            ->with(['actor', 'jobTicket']);

        if ($request->filled('type') && $request->type !== 'all') {
            $query->where('type', $request->type);
        }

        if ($request->filter === 'unread') {
            $query->unread();
        } elseif ($request->filter === 'read') {
            $query->read();
        }

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('message', 'like', "%{$search}%");
            });
        }

        $notifications = $query->latest('id')
            ->paginate(20)
            ->withQueryString();

        $unreadCount = AppNotification::where('user_id', $user->id)
            ->where('type', '!=', 'chat_message')
            ->unread()
            ->count();

        return Inertia::render('Notifications/Index', [
            'notifications' => $notifications,
            'unreadCount' => $unreadCount,
            'filters' => [
                'status' => (string) ($request->input('filter', 'all') ?: 'all'),
                'type' => (string) ($request->input('type', 'all') ?: 'all'),
                'search' => (string) ($request->input('search', '') ?: ''),
            ],
        ]);
    }

    /**
     * Real-time polling endpoint returning unread count and latest notifications.
     */
    public function unread(Request $request): JsonResponse
    {
        $user = $request->user();

        $unreadCount = AppNotification::where('user_id', $user->id)
            ->where('type', '!=', 'chat_message')
            ->unread()
            ->count();

        $notifications = AppNotification::where('user_id', $user->id)
            ->where('type', '!=', 'chat_message')
            ->with(['actor', 'jobTicket'])
            ->latest('id')
            ->limit(35)
            ->get();

        $latestId = $notifications->first()?->id ?? 0;

        return response()->json([
            'unread_count' => $unreadCount,
            'notifications' => $notifications,
            'latest_id' => $latestId,
            'server_time' => now()->toIso8601String(),
        ]);
    }

    /**
     * Mark a single notification as read.
     */
    public function markAsRead(Request $request, AppNotification $notification): JsonResponse|RedirectResponse
    {
        if ($notification->user_id !== $request->user()->id) {
            abort(403);
        }

        $notification->markAsRead();

        if ($request->wantsJson()) {
            return response()->json(['success' => true]);
        }

        return redirect()->back();
    }

    /**
     * Mark all notifications as read for current user.
     */
    public function markAllAsRead(Request $request): JsonResponse|RedirectResponse
    {
        AppNotification::where('user_id', $request->user()->id)
            ->unread()
            ->update(['read_at' => now()]);

        if ($request->wantsJson()) {
            return response()->json(['success' => true]);
        }

        return redirect()->back()->with('success', 'All notifications marked as read.');
    }

    /**
     * Delete/dismiss a notification.
     */
    public function destroy(Request $request, AppNotification $notification): JsonResponse|RedirectResponse
    {
        if ($notification->user_id !== $request->user()->id) {
            abort(403);
        }

        $notification->delete();

        if ($request->wantsJson()) {
            return response()->json(['success' => true]);
        }

        return redirect()->back()->with('success', 'Notification removed.');
    }
}
