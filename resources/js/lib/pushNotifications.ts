/**
 * Helper to convert a Base64 VAPID string into a Uint8Array
 * required by the browser's PushManager.subscribe()
 */
export function urlBase64ToUint8Array(base64String: string): Uint8Array {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding)
        .replace(/-/g, '+')
        .replace(/_/g, '/');

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);

    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

/**
 * Check if Web Push notifications are supported in this browser/device.
 */
export function isPushNotificationSupported(): boolean {
    return (
        typeof window !== 'undefined' &&
        'serviceWorker' in navigator &&
        'PushManager' in window &&
        'Notification' in window
    );
}

/**
 * Get current browser notification permission ('default' | 'granted' | 'denied')
 */
export function getNotificationPermission(): NotificationPermission {
    if (typeof window === 'undefined' || !('Notification' in window)) {
        return 'denied';
    }
    return Notification.permission;
}

/**
 * Request notification permission and subscribe to Web Push.
 * @param silentOnly If true, only syncs if permission is already 'granted' (never prompts)
 */
export async function subscribeToPushNotifications(silentOnly = false): Promise<{
    success: boolean;
    subscription?: PushSubscription;
    error?: string;
}> {
    if (!isPushNotificationSupported()) {
        return { success: false, error: 'Push notifications are not supported by this browser.' };
    }

    try {
        // 1. Request permission or verify already granted
        let permission = Notification.permission;
        if (permission !== 'granted') {
            if (silentOnly) {
                return { success: false, error: 'Notification permission not granted yet.' };
            }
            permission = await Notification.requestPermission();
            if (permission !== 'granted') {
                return { success: false, error: 'Notification permission was not granted.' };
            }
        }

        // 2. Fetch public VAPID key
        const keyResponse = await fetch('/api/push/vapid-key', {
            headers: {
                Accept: 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
            },
        });

        if (!keyResponse.ok) {
            throw new Error('Failed to retrieve push encryption key from server.');
        }

        const keyData = await keyResponse.json();
        const vapidPublicKey = keyData.publicKey;

        if (!vapidPublicKey) {
            throw new Error('Server returned an empty VAPID public key.');
        }

        // 3. Ensure Service Worker is ready
        const registration = await navigator.serviceWorker.ready;

        // 4. Check for existing subscription or create new one
        let subscription = await registration.pushManager.getSubscription();

        if (!subscription) {
            const convertedVapidKey = urlBase64ToUint8Array(vapidPublicKey);
            subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: convertedVapidKey,
            });
        }

        // 5. Send subscription to Laravel backend
        const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
        const subJson = subscription.toJSON();

        const saveResponse = await fetch('/api/push/subscribe', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': csrfToken,
                'X-Requested-With': 'XMLHttpRequest',
                Accept: 'application/json',
            },
            body: JSON.stringify({
                endpoint: subscription.endpoint,
                keys: {
                    p256dh: subJson.keys?.p256dh || '',
                    auth: subJson.keys?.auth || '',
                },
                contentEncoding: (window.PushManager && 'supportedContentEncodings' in window.PushManager)
                    ? 'aes128gcm'
                    : 'aesgcm',
            }),
        });

        if (!saveResponse.ok) {
            let errorDetail = 'Failed to save push subscription on server.';
            try {
                const errData = await saveResponse.json();
                if (errData && errData.message) {
                    errorDetail = errData.message;
                }
            } catch {
                // Ignore json parsing error
            }
            throw new Error(errorDetail);
        }

        return { success: true, subscription };
    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        return { success: false, error: message };
    }
}

/**
 * Unsubscribe from Web Push notifications.
 */
export async function unsubscribeFromPushNotifications(): Promise<boolean> {
    if (!isPushNotificationSupported()) return false;

    try {
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();

        if (subscription) {
            const endpoint = subscription.endpoint;
            await subscription.unsubscribe();

            const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
            await fetch('/api/push/unsubscribe', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrfToken,
                    'X-Requested-With': 'XMLHttpRequest',
                    Accept: 'application/json',
                },
                body: JSON.stringify({ endpoint }),
            });
        }

        return true;
    } catch {
        return false;
    }
}

/**
 * Send a test push notification to this device.
 */
export async function sendTestPushNotification(): Promise<{ success: boolean; message: string }> {
    try {
        const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content || '';
        const res = await fetch('/api/push/test', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': csrfToken,
                'X-Requested-With': 'XMLHttpRequest',
                Accept: 'application/json',
            },
        });
        const data = await res.json();
        return {
            success: res.ok && data.success,
            message: data.message || (res.ok ? 'Push sent!' : 'Failed to send test push.'),
        };
    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        return { success: false, message: `Network error: ${message}` };
    }
}

/**
 * Detect if device is iOS (iPhone/iPad)
 */
export function isIOSDevice(): boolean {
    if (typeof window === 'undefined') return false;
    return (
        /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    );
}

/**
 * Detect if device is Android
 */
export function isAndroidDevice(): boolean {
    if (typeof window === 'undefined') return false;
    return /Android/i.test(navigator.userAgent);
}

/**
 * Detect if the app is currently running in Standalone (PWA) mode
 */
export function isStandalonePWA(): boolean {
    if (typeof window === 'undefined') return false;
    return (
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
        document.referrer.includes('android-app://')
    );
}

/**
 * Check device and push status
 */
export async function getDevicePushStatus(): Promise<{
    supported: boolean;
    permission: NotificationPermission;
    hasActiveSubscription: boolean;
    isIOS: boolean;
    isAndroid: boolean;
    isStandalone: boolean;
}> {
    const supported = isPushNotificationSupported();
    const isIOS = isIOSDevice();
    const isAndroid = isAndroidDevice();
    const isStandalone = isStandalonePWA();
    const permission = getNotificationPermission();

    let hasActiveSubscription = false;
    if (supported && permission === 'granted' && 'serviceWorker' in navigator) {
        try {
            const reg = await navigator.serviceWorker.ready;
            const sub = await reg.pushManager.getSubscription();
            hasActiveSubscription = !!sub;
        } catch {
            // Ignore
        }
    }

    return {
        supported,
        permission,
        hasActiveSubscription,
        isIOS,
        isAndroid,
        isStandalone,
    };
}

