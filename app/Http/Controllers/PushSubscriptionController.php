<?php

namespace App\Http\Controllers;

use App\Models\PushSubscription;
use App\Services\WebPushService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PushSubscriptionController extends Controller
{
    /**
     * Store or refresh a web push subscription for the authenticated user.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'endpoint' => ['required', 'url'],
            'keys.p256dh' => ['required', 'string'],
            'keys.auth' => ['required', 'string'],
            'contentEncoding' => ['nullable', 'string', 'in:aesgcm,aes128gcm'],
        ]);

        $user = $request->user();
        $endpointHash = hash('sha256', $validated['endpoint']);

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

        WebPushService::sendToUser($user, [
            'title' => '🔔 HS Creations Push Active',
            'body' => 'Real-time push notifications are now active on your mobile app!',
            'url' => route('dashboard'),
            'data' => [
                'type' => 'test_notification',
            ],
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Test push notification dispatched.',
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
