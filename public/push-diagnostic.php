<?php
/**
 * HS Creations - Push Notification Diagnostic & Direct Dispatch Test
 * Access in browser: https://jobs.hscreations.com.au/push-diagnostic.php
 */

header('Content-Type: text/html; charset=utf-8');

$corePath = __DIR__ . '/../hscreations_core';
if (!file_exists($corePath . '/vendor/autoload.php')) {
    $corePath = __DIR__ . '/../../hscreations_core';
}

require $corePath . '/vendor/autoload.php';
$app = require_once $corePath . '/bootstrap/app.php';
$kernel = $app->make(Illuminate\Contracts\Http\Kernel::class);
$response = $kernel->handle(
    $request = Illuminate\Http\Request::capture()
);

use App\Models\PushSubscription;
use App\Models\User;
use App\Services\WebPushService;

$users = User::where('is_active', true)->get();
$subscriptions = PushSubscription::with('user')->get();
$vapidPublic = config('webpush.vapid.public_key');
$vapidPrivate = config('webpush.vapid.private_key');

$testResult = null;
if (isset($_GET['send_test_to_user_id'])) {
    $userId = (int) $_GET['send_test_to_user_id'];
    $targetUser = User::find($userId);
    if ($targetUser) {
        $subs = PushSubscription::where('user_id', $userId)->get();
        if ($subs->isEmpty()) {
            $testResult = ['sent' => 0, 'failed' => 0, 'error' => 'No active push subscriptions found for this user.'];
        } elseif (empty($vapidPublic) || empty($vapidPrivate)) {
            $testResult = ['sent' => 0, 'failed' => 0, 'error' => 'VAPID keys are missing from configuration.'];
        } else {
            try {
                $webPush = new \Minishlink\WebPush\WebPush([
                    'VAPID' => [
                        'subject' => config('webpush.vapid.subject', 'mailto:admin@hscreations.com.au'),
                        'publicKey' => $vapidPublic,
                        'privateKey' => $vapidPrivate,
                    ],
                ]);

                $payload = json_encode([
                    'title' => '🔔 Diagnostic Push Test',
                    'body' => 'Success! Real-time push notification reached your phone at ' . date('H:i:s'),
                    'url' => '/',
                    'data' => [
                        'type' => 'diagnostic_test',
                        'time' => time(),
                    ],
                ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

                foreach ($subs as $sub) {
                    $webPush->queueNotification(
                        \Minishlink\WebPush\Subscription::create([
                            'endpoint' => $sub->endpoint,
                            'publicKey' => $sub->public_key,
                            'authToken' => $sub->auth_token,
                            'contentEncoding' => $sub->content_encoding ?: 'aesgcm',
                        ]),
                        $payload
                    );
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

                $testResult = ['sent' => $sent, 'failed' => $failed, 'error' => $errorMsg];
            } catch (\Throwable $e) {
                $testResult = ['sent' => 0, 'failed' => $subs->count(), 'error' => $e->getMessage()];
            }
        }
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>HS Creations - Push Notification Diagnostic</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #09090b; color: #f4f4f5; padding: 24px; }
        .card { background: #18181b; border: 1px solid #27272a; border-radius: 12px; padding: 20px; margin-bottom: 20px; max-width: 800px; }
        h1 { color: #EA580C; margin-top: 0; }
        h2 { font-size: 1.1rem; border-bottom: 1px solid #27272a; padding-bottom: 8px; margin-top: 0; }
        .badge { display: inline-block; padding: 4px 8px; border-radius: 6px; font-size: 12px; font-weight: bold; }
        .badge-green { background: #14532d; color: #4ade80; }
        .badge-red { background: #7f1d1d; color: #f87171; }
        .badge-blue { background: #1e3a8a; color: #60a5fa; }
        table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 14px; }
        th, td { border: 1px solid #27272a; padding: 8px 12px; text-align: left; }
        th { background: #27272a; }
        .btn { display: inline-block; background: #EA580C; color: white; padding: 8px 16px; border-radius: 6px; text-decoration: none; font-weight: bold; border: none; cursor: pointer; }
        .btn:hover { background: #c2410c; }
        pre { background: #000; padding: 12px; border-radius: 8px; overflow-x: auto; color: #22c55e; font-size: 12px; }
    </style>
</head>
<body>
    <div class="card">
        <h1>🔔 Push Notification Diagnostic Center</h1>
        <p>This tool inspects the database, server VAPID keys, and device subscriptions to pinpoint why notifications aren't landing on mobile.</p>
    </div>

    <!-- 1. VAPID Keys Check -->
    <div class="card">
        <h2>1. Server Encryption (VAPID Keys)</h2>
        <table>
            <tr>
                <th>Item</th>
                <th>Status</th>
                <th>Preview</th>
            </tr>
            <tr>
                <td>Public Key</td>
                <td>
                    <?php if (!empty($vapidPublic)): ?>
                        <span class="badge badge-green">CONFIGURED</span>
                    <?php else: ?>
                        <span class="badge badge-red">MISSING</span>
                    <?php endif; ?>
                </td>
                <td><code><?= htmlspecialchars(substr($vapidPublic ?: 'None', 0, 30)) ?>...</code></td>
            </tr>
            <tr>
                <td>Private Key</td>
                <td>
                    <?php if (!empty($vapidPrivate)): ?>
                        <span class="badge badge-green">CONFIGURED</span>
                    <?php else: ?>
                        <span class="badge badge-red">MISSING</span>
                    <?php endif; ?>
                </td>
                <td><code><?= !empty($vapidPrivate) ? 'Present (Hidden for security)' : 'None' ?></code></td>
            </tr>
            <tr>
                <td>PHP OpenSSL Extension</td>
                <td>
                    <?php if (extension_loaded('openssl')): ?>
                        <span class="badge badge-green">ENABLED</span>
                    <?php else: ?>
                        <span class="badge badge-red">DISABLED</span>
                    <?php endif; ?>
                </td>
                <td>Required for Web Push cryptographic signing</td>
            </tr>
            <tr>
                <td>PHP cURL Extension</td>
                <td>
                    <?php if (extension_loaded('curl')): ?>
                        <span class="badge badge-green">ENABLED</span>
                    <?php else: ?>
                        <span class="badge badge-red">DISABLED</span>
                    <?php endif; ?>
                </td>
                <td>Required to deliver payloads to Google FCM / Apple APNs</td>
            </tr>
        </table>
    </div>

    <!-- 2. Registered Devices in Database -->
    <div class="card">
        <h2>2. Registered Mobile Devices in Database (<?= $subscriptions->count() ?> Total)</h2>
        <?php if ($subscriptions->isEmpty()): ?>
            <p style="color: #f87171; font-weight: bold;">
                ⚠️ No mobile devices have registered yet!
            </p>
            <p><strong>To register your Android phone:</strong></p>
            <ol>
                <li>Open the app on your mobile phone: <code>https://jobs.hscreations.com.au/</code></li>
                <li>Tap the <strong>Bell</strong> icon (Notification Center).</li>
                <li>Click <strong>Enable Mobile Push Alerts</strong> and tap <strong>Allow</strong> on the Android permission popup.</li>
                <li>Refresh this diagnostic page — your phone's subscription will show up in the table below!</li>
            </ol>
        <?php else: ?>
            <table>
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>User</th>
                        <th>Endpoint Domain</th>
                        <th>Registered Date</th>
                        <th>Action</th>
                    </tr>
                </thead>
                <tbody>
                    <?php foreach ($subscriptions as $sub): ?>
                        <tr>
                            <td>#<?= $sub->id ?></td>
                            <td><strong><?= htmlspecialchars($sub->user->name ?? 'User #' . $sub->user_id) ?></strong> (<?= htmlspecialchars($sub->user->email ?? '') ?>)</td>
                            <td>
                                <?php
                                $domain = parse_url($sub->endpoint, PHP_URL_HOST);
                                echo htmlspecialchars($domain);
                                ?>
                            </td>
                            <td><?= $sub->created_at->format('Y-m-d H:i') ?></td>
                            <td>
                                <a href="?send_test_to_user_id=<?= $sub->user_id ?>" class="btn" style="padding: 4px 8px; font-size: 12px;">Send Test Push Now</a>
                            </td>
                        </tr>
                    <?php endforeach; ?>
                </tbody>
            </table>
        <?php endif; ?>
    </div>

    <!-- 3. Test Dispatch Output -->
    <?php if ($testResult !== null): ?>
        <div class="card" style="border-color: <?= $testResult['sent'] > 0 ? '#14532d' : '#7f1d1d' ?>;">
            <h2>3. Direct Dispatch Test Results</h2>
            <p>
                <strong>Sent:</strong> <?= $testResult['sent'] ?> device(s)<br>
                <strong>Failed:</strong> <?= $testResult['failed'] ?><br>
                <?php if ($testResult['error']): ?>
                    <strong>Error Reason:</strong> <span style="color: #f87171;"><?= htmlspecialchars($testResult['error']) ?></span>
                <?php else: ?>
                    <strong style="color: #4ade80;">Success: Delivered to Google/Apple push gateway! Check your phone screen now.</strong>
                <?php endif; ?>
            </p>
        </div>
    <?php endif; ?>

    <!-- 4. Quick Device Registration Tester for Current Browser -->
    <div class="card">
        <h2>4. Register & Test This Browser / Mobile Directly</h2>
        <p>Click below to test device permission, register with Google FCM, and trigger a live push notification:</p>
        <button id="btn-device-test" class="btn">Test & Register This Device Now</button>
        <div id="test-log" style="margin-top: 15px;"></div>
    </div>

    <script>
        function urlBase64ToUint8Array(base64String) {
            const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
            const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
            const rawData = window.atob(base64);
            const outputArray = new Uint8Array(rawData.length);
            for (let i = 0; i < rawData.length; ++i) {
                outputArray[i] = rawData.charCodeAt(i);
            }
            return outputArray;
        }

        const logDiv = document.getElementById('test-log');
        function log(msg, isErr = false) {
            const p = document.createElement('p');
            p.style.color = isErr ? '#f87171' : '#4ade80';
            p.style.fontFamily = 'monospace';
            p.style.margin = '4px 0';
            p.textContent = msg;
            logDiv.appendChild(p);
        }

        document.getElementById('btn-device-test').addEventListener('click', async () => {
            logDiv.innerHTML = '';
            log('1. Checking browser push support...');
            if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
                log('❌ Push notifications are NOT supported by this browser.', true);
                return;
            }
            log('✓ Browser supports Service Worker & Push API.');

            log('2. Requesting notification permission...');
            const permission = await Notification.requestPermission();
            if (permission !== 'granted') {
                log('❌ Permission was denied or dismissed (' + permission + '). Please enable in Android browser settings.', true);
                return;
            }
            log('✓ Notification permission granted!');

            log('3. Registering service worker (/sw.js)...');
            try {
                const reg = await navigator.serviceWorker.register('/sw.js');
                await navigator.serviceWorker.ready;
                log('✓ Service Worker active & ready.');

                log('4. Fetching VAPID public key from server...');
                const keyRes = await fetch('/api/push/vapid-key');
                const keyData = await keyRes.json();
                if (!keyData.publicKey) {
                    log('❌ Server did not return a public VAPID key.', true);
                    return;
                }
                log('✓ Public key received: ' + keyData.publicKey.substring(0, 20) + '...');

                log('5. Subscribing to push gateway (Google FCM)...');
                let sub = await reg.pushManager.getSubscription();
                if (!sub) {
                    sub = await reg.pushManager.subscribe({
                        userVisibleOnly: true,
                        applicationServerKey: urlBase64ToUint8Array(keyData.publicKey)
                    });
                }
                log('✓ Device push endpoint generated: ' + sub.endpoint.substring(0, 40) + '...');

                log('6. Saving subscription to database (/api/push/subscribe)...');
                const csrfToken = '<?= csrf_token() ?>';
                const subJson = sub.toJSON();

                const saveRes = await fetch('/api/push/subscribe', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': csrfToken,
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify({
                        endpoint: sub.endpoint,
                        keys: {
                            p256dh: subJson.keys?.p256dh || '',
                            auth: subJson.keys?.auth || ''
                        }
                    })
                });

                const saveData = await saveRes.json();
                if (!saveRes.ok || !saveData.success) {
                    log('❌ Failed to save on server: ' + (saveData.message || 'Unknown error'), true);
                    return;
                }
                log('✓ Subscription saved to database for your account!');

                log('7. Triggering test push notification (/api/push/test)...');
                const testRes = await fetch('/api/push/test', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': csrfToken,
                        'Accept': 'application/json'
                    }
                });

                const testData = await testRes.json();
                if (testData.success) {
                    log('🎉 SUCCESS! Test push sent. Look at your phone notification bar right now!');
                } else {
                    log('❌ Test failed: ' + testData.message, true);
                }
            } catch (err) {
                log('❌ Error: ' + err.message, true);
            }
        });
    </script>
</body>
</html>
