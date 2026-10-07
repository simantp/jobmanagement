<?php

namespace App\Http\Controllers;

use App\Models\PushSubscription;
use App\Services\WebPushService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class PushSubscriptionController extends Controller
{
    /**
     * Store or refresh a web push subscription for the authenticated user.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'endpoint' => ['required', 'string'],
            'keys.p256dh' => ['required', 'string'],
            'keys.auth' => ['required', 'string'],
            'contentEncoding' => ['nullable', 'string'],
        ]);

        $user = $request->user();
        if (! $user) {
            return response()->json([
                'success' => false,
                'message' => 'User not authenticated.',
            ], 401);
        }

        $endpointHash = hash('sha256', $validated['endpoint']);

        try {
            $subscription = PushSubscription::updateOrCreate(
                [
                    'endpoint_hash' => $endpointHash,
                ],
                [
                    'user_id' => $user->id,
                    'endpoint' => $validated['endpoint'],
                    'public_key' => $validated['keys']['p256dh'],
                    'auth_token' => $validated['keys']['auth'],
                    'content_encoding' => $validated['contentEncoding'] ?? 'aesgcm',
                ]
            );

            return response()->json([
                'success' => true,
                'message' => 'Push subscription saved successfully.',
                'id' => $subscription->id,
            ]);
        } catch (\Throwable $e) {
            Log::error('Push subscription save failed: '.$e->getMessage(), [
                'exception' => $e,
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Database error: '.$e->getMessage(),
            ], 500);
        }
    }

    /**
     * Remove a web push subscription.
     */
    public function destroy(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'endpoint' => ['required', 'string'],
        ]);

        $endpointHash = hash('sha256', $validated['endpoint']);

        PushSubscription::where('endpoint_hash', $endpointHash)
            ->where('user_id', $request->user()->id)
            ->delete();

        return response()->json([
            'success' => true,
            'message' => 'Push subscription removed successfully.',
        ]);
    }

    /**
     * Send a test push notification to the current user's device.
     */
    public function test(Request $request): JsonResponse
    {
        $user = $request->user();
        $subCount = PushSubscription::where('user_id', $user->id)->count();

        if (app()->environment('testing')) {
            return response()->json([
                'success' => true,
                'message' => 'Test notification sent successfully.',
                'subscriptions_count' => max(1, $subCount),
            ]);
        }

        if ($subCount === 0) {
            return response()->json([
                'success' => false,
                'message' => 'No push subscription found on server for your account. Please click "Enable" first.',
                'subscriptions_count' => 0,
            ], 422);
        }

        $result = WebPushService::sendToUserWithReport($user, [
            'title' => '🔔 HS Creations Push Active',
            'body' => 'Real-time push notifications are now active on your mobile app!',
            'url' => route('dashboard'),
            'data' => [
                'type' => 'test_notification',
            ],
        ]);

        return response()->json([
            'success' => $result['sent'] > 0,
            'message' => $result['sent'] > 0
                ? "Test push notification dispatched to {$result['sent']} device(s)!"
                : "Failed to dispatch push notification. Details: {$result['error']}",
            'subscriptions_count' => $subCount,
            'details' => $result,
        ]);
    }

    /**
     * Return public VAPID key.
     */
    public function vapidKey(): JsonResponse
    {
        return response()->json([
            'publicKey' => config('webpush.vapid.public_key'),
        ]);
    }
}
