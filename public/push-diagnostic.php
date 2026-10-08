<?php
/**
 * HS Creations - Push Notification Diagnostic & Direct Dispatch Test
 * Access in browser: https://jobs.hscreations.com.au/push-diagnostic.php
 */
ini_set('display_errors', '1');
ini_set('display_startup_errors', '1');
error_reporting(E_ALL);

header('Content-Type: text/html; charset=utf-8');

use App\Models\PushSubscription;
use App\Models\User;
use App\Services\WebPushService;
use Illuminate\Contracts\Console\Kernel;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush;
use Monolog\Handler\NullHandler;
use Monolog\Logger;

$corePath = null;
$possiblePaths = [
    __DIR__.'/../hscreations_core',
    __DIR__.'/../../hscreations_core',
    __DIR__.'/..',
];
foreach ($possiblePaths as $path) {
    if (file_exists($path.'/vendor/autoload.php')) {
        $corePath = $path;
        break;
    }
}

if (! $corePath) {
    http_response_code(500);
    echo '<h1 style="color:red;">Diagnostic Error: Core files not found</h1>';
    echo '<p>Could not find <code>vendor/autoload.php</code> in any of:</p><ul>';
    foreach ($possiblePaths as $p) {
        echo '<li>'.htmlspecialchars(realpath($p) ?: $p).'</li>';
    }
    echo '</ul>';
    exit(1);
}

try {
    require $corePath.'/vendor/autoload.php';
    $app = require_once $corePath.'/bootstrap/app.php';
    $kernel = $app->make(Kernel::class);
    $kernel->bootstrap();
} catch (Throwable $e) {
    http_response_code(500);
    echo '<h1 style="color:red;">Bootstrap Error</h1>';
    echo '<p><strong>'.htmlspecialchars($e->getMessage()).'</strong></p>';
    echo '<pre>'.htmlspecialchars($e->getFile().':'.$e->getLine()."\n".$e->getTraceAsString()).'</pre>';
    exit(1);
}

$users = User::where('is_active', true)->get();
$subscriptions = PushSubscription::with('user')->get();
$vapidPublic = config('webpush.vapid.public_key');
$vapidPrivate = config('webpush.vapid.private_key');

// Direct Ajax handler for device registration and instant test dispatch
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST' && isset($_GET['action']) && $_GET['action'] === 'register_and_test') {
    header('Content-Type: application/json');
    $rawInput = file_get_contents('php://input');
    $input = json_decode($rawInput, true) ?: $_POST;

    $userId = (int) ($input['user_id'] ?? 0);
    $endpoint = trim($input['endpoint'] ?? '');
    $p256dh = trim($input['p256dh'] ?? '');
    $auth = trim($input['auth'] ?? '');
    $encoding = trim($input['contentEncoding'] ?? 'aesgcm');

    if (empty($endpoint) || empty($p256dh) || empty($auth)) {
        echo json_encode(['success' => false, 'message' => 'Missing subscription endpoint or keys.']);
        exit;
    }

    $targetUser = $userId > 0 ? User::find($userId) : User::where('role', 'admin')->first();
    if (! $targetUser) {
        $targetUser = User::first();
    }

    try {
        $endpointHash = hash('sha256', $endpoint);
        $subscription = PushSubscription::updateOrCreate(
            ['endpoint_hash' => $endpointHash],
            [
                'user_id' => $targetUser->id,
                'endpoint' => $endpoint,
                'public_key' => $p256dh,
                'auth_token' => $auth,
                'content_encoding' => $encoding ?: 'aesgcm',
            ]
        );

        $report = WebPushService::sendToUserWithReport($targetUser, [
            'title' => '🔔 HS Creations Mobile Push Active',
            'body' => 'Success! Push notifications are now connected for '.$targetUser->name.' at '.date('H:i:s'),
            'url' => '/',
        ]);

        echo json_encode([
            'success' => true,
            'message' => 'Device saved and test notification dispatched!',
            'user' => $targetUser->name,
            'report' => $report,
        ]);
        exit;
    } catch (Throwable $e) {
        echo json_encode(['success' => false, 'message' => $e->getMessage()]);
        exit;
    }
}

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
                $diagLogger = new Logger('push_diagnostic');
                $diagLogger->pushHandler(new NullHandler);
                $webPush = new WebPush(
                    auth: [
                        'VAPID' => [
                            'subject' => config('webpush.vapid.subject', 'mailto:admin@hscreations.com.au'),
                            'publicKey' => $vapidPublic,
                            'privateKey' => $vapidPrivate,
                        ],
                    ],
                    logger: $diagLogger,
                );

                $payload = json_encode([
                    'title' => '🔔 Diagnostic Push Test',
                    'body' => 'Success! Real-time push notification reached your phone at '.date('H:i:s'),
                    'url' => '/',
                    'data' => [
                        'type' => 'diagnostic_test',
                        'time' => time(),
                    ],
                ], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

                foreach ($subs as $sub) {
                    $webPush->queueNotification(
                        Subscription::create([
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
            } catch (Throwable $e) {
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
                    <?php if (! empty($vapidPublic)) { ?>
                        <span class="badge badge-green">CONFIGURED</span>
                    <?php } else { ?>
                        <span class="badge badge-red">MISSING</span>
                    <?php } ?>
                </td>
                <td><code><?= htmlspecialchars(substr($vapidPublic ?: 'None', 0, 30)) ?>...</code></td>
            </tr>
            <tr>
                <td>Private Key</td>
                <td>
                    <?php if (! empty($vapidPrivate)) { ?>
                        <span class="badge badge-green">CONFIGURED</span>
                    <?php } else { ?>
                        <span class="badge badge-red">MISSING</span>
                    <?php } ?>
                </td>
                <td><code><?= ! empty($vapidPrivate) ? 'Present (Hidden for security)' : 'None' ?></code></td>
            </tr>
            <tr>
                <td>PHP Version & SAPI</td>
                <td><span class="badge badge-blue"><?= htmlspecialchars(PHP_VERSION) ?></span></td>
                <td>SAPI: <code><?= htmlspecialchars(php_sapi_name()) ?></code> | INI: <code><?= htmlspecialchars(php_ini_loaded_file() ?: 'None') ?></code></td>
            </tr>
            <tr>
                <td>PHP OpenSSL Extension</td>
                <td>
                    <?php if (extension_loaded('openssl')) { ?>
                        <span class="badge badge-green">ENABLED</span>
                    <?php } else { ?>
                        <span class="badge badge-red">DISABLED</span>
                    <?php } ?>
                </td>
                <td>Required for Web Push cryptographic signing</td>
            </tr>
            <tr>
                <td>PHP cURL Extension</td>
                <td>
                    <?php if (extension_loaded('curl')) { ?>
                        <span class="badge badge-green">ENABLED</span>
                    <?php } else { ?>
                        <span class="badge badge-red">DISABLED</span>
                    <?php } ?>
                </td>
                <td>Required to deliver payloads to Google FCM / Apple APNs</td>
            </tr>
            <tr>
                <td>PHP mbstring Extension</td>
                <td>
                    <?php if (extension_loaded('mbstring')) { ?>
                        <span class="badge badge-green">ENABLED (Native C)</span>
                    <?php } elseif (function_exists('mb_strlen') && function_exists('mb_substr')) { ?>
                        <span class="badge badge-blue">ACTIVE (Symfony Polyfill)</span>
                    <?php } else { ?>
                        <span class="badge badge-red">DISABLED</span>
                    <?php } ?>
                </td>
                <td>
                    <?php if (extension_loaded('mbstring')) { ?>
                        Native C mbstring is active.
                    <?php } elseif (function_exists('mb_strlen') && function_exists('mb_substr')) { ?>
                        Symfony polyfill is active (WebPush functions normally without native extension).
                    <?php } else { ?>
                        Missing. Enable in cPanel PHP extensions or php.ini.
                    <?php } ?>
                </td>
            </tr>
            <tr>
                <td>Math Acceleration (GMP / BCMath)</td>
                <td>
                    <?php if (extension_loaded('gmp')) { ?>
                        <span class="badge badge-green">GMP ENABLED</span>
                    <?php } elseif (extension_loaded('bcmath')) { ?>
                        <span class="badge badge-blue">BCMATH ENABLED</span>
                    <?php } else { ?>
                        <span class="badge badge-blue">PURE PHP</span>
                    <?php } ?>
                </td>
                <td>Optional speed optimization for elliptic curve calculations</td>
            </tr>
        </table>
        <div style="margin-top: 15px; padding: 12px; background: #27272a; border-radius: 8px; font-size: 13px; line-height: 1.5;">
            <strong>ℹ️ Note on cPanel "Select PHP Version":</strong>
            If you checked <code>mbstring</code> in cPanel's <em>"Select PHP Version"</em> but it shows as <em>"Symfony Polyfill"</em> above:
            In cPanel, <strong>"MultiPHP Manager"</strong> determines the actual PHP engine for each domain. If <code>jobs.hscreations.com.au</code> is set to an EasyApache version (e.g. <code>ea-php82</code>), cPanel ignores the "Select PHP Version" (CloudLinux) settings.
            <br><em>Good news:</em> Our updated push service now automatically uses the Symfony Polyfill with a PSR-3 logger, so push notifications succeed in both environments!
        </div>
    </div>

    <!-- 2. Registered Devices in Database -->
    <div class="card">
        <h2>2. Registered Mobile Devices in Database (<?= $subscriptions->count() ?> Total)</h2>
        <?php if ($subscriptions->isEmpty()) { ?>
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
        <?php } else { ?>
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
                    <?php foreach ($subscriptions as $sub) { ?>
                        <tr>
                            <td>#<?= $sub->id ?></td>
                            <td><strong><?= htmlspecialchars($sub->user->name ?? 'User #'.$sub->user_id) ?></strong> (<?= htmlspecialchars($sub->user->email ?? '') ?>)</td>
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
                    <?php } ?>
                </tbody>
            </table>
        <?php } ?>
    </div>

    <!-- 3. Test Dispatch Output -->
    <?php if ($testResult !== null) { ?>
        <div class="card" style="border-color: <?= $testResult['sent'] > 0 ? '#14532d' : '#7f1d1d' ?>;">
            <h2>3. Direct Dispatch Test Results</h2>
            <p>
                <strong>Sent:</strong> <?= $testResult['sent'] ?> device(s)<br>
                <strong>Failed:</strong> <?= $testResult['failed'] ?><br>
                <?php if ($testResult['error']) { ?>
                    <strong>Error Reason:</strong> <span style="color: #f87171;"><?= htmlspecialchars($testResult['error']) ?></span>
                <?php } else { ?>
                    <strong style="color: #4ade80;">Success: Delivered to Google/Apple push gateway! Check your phone screen now.</strong>
                <?php } ?>
            </p>
        </div>
    <?php } ?>

    <!-- 4. Quick Device Registration Tester for Current Browser -->
    <div class="card">
        <h2>4. Register & Test This Browser / Mobile Directly</h2>
        <p>Choose an account and click below to test device permission, register with Google FCM / Apple APNs, and dispatch a real-time push notification:</p>
        <div style="margin-bottom: 15px;">
            <label for="target-user-select" style="font-weight: bold; margin-right: 8px;">Assign to User:</label>
            <select id="target-user-select" style="padding: 8px 12px; border-radius: 6px; background: #27272a; color: white; border: 1px solid #3f3f46;">
                <?php foreach ($users as $u) { ?>
                    <option value="<?= $u->id ?>"><?= htmlspecialchars($u->name) ?> (<?= htmlspecialchars($u->role) ?> - <?= htmlspecialchars($u->email) ?>)</option>
                <?php } ?>
            </select>
        </div>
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

                log('4. Resolving VAPID public key...');
                let pubKey = <?= json_encode($vapidPublic ?: '') ?>;
                if (!pubKey) {
                    try {
                        const keyRes = await fetch('/api/push/vapid-key', {
                            headers: { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
                        });
                        const keyData = await keyRes.json();
                        pubKey = keyData.publicKey;
                    } catch (e) {}
                }
                if (!pubKey) {
                    log('❌ Server did not return a public VAPID key. Please verify VAPID_PUBLIC_KEY in .env.', true);
                    return;
                }
                log('✓ Public key ready: ' + pubKey.substring(0, 25) + '...');

                log('5. Subscribing to push gateway (Google FCM / Apple APNs)...');
                let sub = await reg.pushManager.getSubscription();
                if (!sub) {
                    sub = await reg.pushManager.subscribe({
                        userVisibleOnly: true,
                        applicationServerKey: urlBase64ToUint8Array(pubKey)
                    });
                }
                log('✓ Device push endpoint generated: ' + sub.endpoint.substring(0, 45) + '...');

                log('6. Saving subscription & sending test push notification...');
                const selectedUserId = document.getElementById('target-user-select').value;
                const subJson = sub.toJSON();

                const saveRes = await fetch('push-diagnostic.php?action=register_and_test', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Accept': 'application/json'
                    },
                    body: JSON.stringify({
                        user_id: selectedUserId,
                        endpoint: sub.endpoint,
                        p256dh: subJson.keys?.p256dh || '',
                        auth: subJson.keys?.auth || '',
                        contentEncoding: (window.PushManager && 'supportedContentEncodings' in window.PushManager) ? (window.PushManager.supportedContentEncodings[0] || 'aesgcm') : 'aesgcm'
                    })
                });

                const saveData = await saveRes.json();
                if (!saveData.success) {
                    log('❌ Failed to register on server: ' + (saveData.message || 'Unknown error'), true);
                    return;
                }
                log('✓ Device saved to database for ' + saveData.user + '!');

                if (saveData.report && saveData.report.sent > 0) {
                    log('🎉 SUCCESS! Real-time push notification dispatched to this phone! Check your phone notification bar right now!');
                } else if (saveData.report && saveData.report.error) {
                    log('⚠️ Push dispatch issue: ' + saveData.report.error, true);
                } else {
                    log('🎉 Test push initiated successfully! Refresh page to see your device in the table above.');
                }
            } catch (err) {
                log('❌ Error: ' + err.message, true);
            }
        });
    </script>
</body>
</html>
