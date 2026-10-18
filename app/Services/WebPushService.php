<?php

namespace App\Services;

use App\Models\PushSubscription;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush;
use Throwable;

class WebPushService
{
    /**
     * Send a web push notification to a user's active push subscriptions.
     *
     * @param  array{title: string, body: string, icon?: string, badge?: string, url?: string, data?: array<string, mixed>}  $payload
     */
    public static function sendToUser(User|int $user, array $payload): void
    {
        $userId = $user instanceof User ? $user->id : $user;

        $subscriptions = PushSubscription::where('user_id', $userId)->get();

        if ($subscriptions->isEmpty()) {
            return;
        }

        $vapid = [
            'subject' => config('webpush.vapid.subject', 'mailto:admin@hscreations.com.au'),
            'publicKey' => config('webpush.vapid.public_key'),
            'privateKey' => config('webpush.vapid.private_key'),
        ];

        if (empty($vapid['publicKey']) || empty($vapid['privateKey'])) {
            Log::warning('WebPushService: VAPID keys not configured in config/webpush.php');

            return;
        }

        $hasMbstring = extension_loaded('mbstring') || (function_exists('mb_strlen') && function_exists('mb_substr'));
        if (! $hasMbstring) {
            Log::warning('WebPushService: Neither PHP mbstring extension nor polyfill is available on this server.');

            return;
        }

        try {
            $defaultOptions = [
                'TTL' => 86400, // 24 hours retention on push service
                'urgency' => 'high', // Critical: tells APNs & FCM to wake device immediately even if app is closed or sleeping
            ];

            $webPush = new WebPush(
                auth: ['VAPID' => $vapid],
                defaultOptions: $defaultOptions,
                logger: Log::getLogger(),
            );

            $jsonPayload = json_encode([
                'title' => $payload['title'] ?? 'HS Creations',
                'body' => $payload['body'] ?? '',
                'icon' => $payload['icon'] ?? '/images/icon-192.png',
                'badge' => $payload['badge'] ?? '/images/icon-192.png',
                'url' => $payload['url'] ?? '/',
                'data' => array_merge($payload['data'] ?? [], [
                    'url' => $payload['url'] ?? '/',
                    'notification_id' => $payload['data']['notification_id'] ?? null,
                ]),
            ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

            $expiredIds = [];

            foreach ($subscriptions as $sub) {
                try {
                    $subscription = Subscription::create([
                        'endpoint' => $sub->endpoint,
                        'publicKey' => $sub->public_key,
                        'authToken' => $sub->auth_token,
                        'contentEncoding' => $sub->content_encoding ?: 'aesgcm',
                    ]);

                    $webPush->queueNotification($subscription, $jsonPayload, [
                        'TTL' => 86400,
                        'urgency' => 'high',
                    ]);
                } catch (Throwable $e) {
                    Log::error("Failed to queue WebPush for subscription ID {$sub->id}: ".$e->getMessage());
                }
            }

            foreach ($webPush->flush() as $report) {
                $endpoint = $report->getRequest()->getUri()->__toString();
                if (! $report->isSuccess()) {
                    Log::info("WebPush dispatch issue for endpoint {$endpoint}: ".$report->getReason());
                    if ($report->isSubscriptionExpired()) {
                        $hash = hash('sha256', $endpoint);
                        $expiredIds[] = $hash;
                    }
                }
            }

            if (! empty($expiredIds)) {
                PushSubscription::whereIn('endpoint_hash', $expiredIds)->delete();
            }
        } catch (Throwable $e) {
            Log::error('WebPushService dispatch error: '.$e->getMessage());
        }
    }

    /**
     * Send push notification and return detailed result report for testing/debugging.
     *
     * @param  array{title: string, body: string, icon?: string, badge?: string, url?: string, data?: array<string, mixed>}  $payload
     * @return array{sent: int, failed: int, error: ?string}
     */
    public static function sendToUserWithReport(User|int $user, array $payload): array
    {
        $userId = $user instanceof User ? $user->id : $user;
        $subscriptions = PushSubscription::where('user_id', $userId)->get();

        if ($subscriptions->isEmpty()) {
            return ['sent' => 0, 'failed' => 0, 'error' => 'No active device subscriptions found for this user.'];
        }

        $vapid = [
            'subject' => config('webpush.vapid.subject', 'mailto:admin@hscreations.com.au'),
            'publicKey' => config('webpush.vapid.public_key'),
            'privateKey' => config('webpush.vapid.private_key'),
        ];

        if (empty($vapid['publicKey']) || empty($vapid['privateKey'])) {
            return ['sent' => 0, 'failed' => 0, 'error' => 'VAPID keys are missing from configuration.'];
        }

        $mbstringLoaded = extension_loaded('mbstring');
        $mbstringPolyfill = function_exists('mb_strlen') && function_exists('mb_substr');
        $opensslLoaded = extension_loaded('openssl');
        $curlLoaded = extension_loaded('curl');
        $gmpLoaded = extension_loaded('gmp');

        if (! $mbstringLoaded && ! $mbstringPolyfill) {
            return [
                'sent' => 0,
                'failed' => $subscriptions->count(),
                'error' => 'Neither PHP "mbstring" extension nor polyfill is available on this web server (PHP '.PHP_VERSION.'). Please enable mbstring in your cPanel PHP extensions.',
                'diagnostic' => [
                    'php_version' => PHP_VERSION,
                    'sapi' => php_sapi_name(),
                    'mbstring_native' => $mbstringLoaded,
                    'mbstring_polyfill' => $mbstringPolyfill,
                    'openssl' => $opensslLoaded,
                    'curl' => $curlLoaded,
                    'gmp' => $gmpLoaded,
                ],
            ];
        }

        try {
            $defaultOptions = [
                'TTL' => 86400,
                'urgency' => 'high',
            ];

            $webPush = new WebPush(
                auth: ['VAPID' => $vapid],
                defaultOptions: $defaultOptions,
                logger: Log::getLogger(),
            );

            $jsonPayload = json_encode([
                'title' => $payload['title'] ?? 'HS Creations',
                'body' => $payload['body'] ?? '',
                'icon' => $payload['icon'] ?? '/images/icon-192.png',
                'badge' => $payload['badge'] ?? '/images/icon-192.png',
                'url' => $payload['url'] ?? '/',
                'data' => array_merge($payload['data'] ?? [], [
                    'url' => $payload['url'] ?? '/',
                    'notification_id' => $payload['data']['notification_id'] ?? null,
                ]),
            ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

            foreach ($subscriptions as $sub) {
                $subscription = Subscription::create([
                    'endpoint' => $sub->endpoint,
                    'publicKey' => $sub->public_key,
                    'authToken' => $sub->auth_token,
                    'contentEncoding' => $sub->content_encoding ?: 'aesgcm',
                ]);
                $webPush->queueNotification($subscription, $jsonPayload, [
                    'TTL' => 86400,
                    'urgency' => 'high',
                ]);
            }

            $sent = 0;
            $failed = 0;
            $errorMsg = null;

            foreach ($webPush->flush() as $report) {
                if ($report->isSuccess()) {
                    $sent++;
                } else {
                    $failed++;
                    $errorMsg = $report->getReason();
                }
            }

            return [
                'sent' => $sent,
                'failed' => $failed,
                'error' => $errorMsg,
                'diagnostic' => [
                    'php_version' => PHP_VERSION,
                    'sapi' => php_sapi_name(),
                    'mbstring_native' => $mbstringLoaded,
                    'mbstring_polyfill' => $mbstringPolyfill,
                    'openssl' => $opensslLoaded,
                    'curl' => $curlLoaded,
                    'gmp' => $gmpLoaded,
                ],
            ];
        } catch (Throwable $e) {
            return [
                'sent' => 0,
                'failed' => $subscriptions->count(),
                'error' => $e->getMessage(),
                'diagnostic' => [
                    'php_version' => PHP_VERSION,
                    'sapi' => php_sapi_name(),
                    'mbstring_native' => $mbstringLoaded ?? false,
                    'mbstring_polyfill' => $mbstringPolyfill ?? false,
                ],
            ];
        }
    }

    /**
     * Send a web push notification to multiple users.
     *
     * @param  list<int>|list<User>  $users
     * @param  array{title: string, body: string, icon?: string, badge?: string, url?: string, data?: array<string, mixed>}  $payload
     */
    public static function sendToUsers(array $users, array $payload): void
    {
        foreach ($users as $user) {
            self::sendToUser($user, $payload);
        }
    }
}
