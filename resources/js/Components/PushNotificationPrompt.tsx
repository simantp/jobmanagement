import React, { useEffect, useState } from 'react';
import { Bell, CheckCircle2, Share, X, Smartphone, ShieldCheck, Sparkles, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/Components/ui/button';
import {
    isPushNotificationSupported,
    getNotificationPermission,
    subscribeToPushNotifications,
    sendTestPushNotification,
    isIOSDevice,
    isStandalonePWA,
    isAndroidDevice,
} from '@/lib/pushNotifications';
import { User } from '@/types';

interface PushNotificationPromptProps {
    user: User | null;
}

export function PushNotificationPrompt({ user }: PushNotificationPromptProps) {
    const [bannerType, setBannerType] = useState<'none' | 'enable_push' | 'ios_install_tip'>('none');
    const [loading, setLoading] = useState(false);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);
    const [showAndroidTip, setShowAndroidTip] = useState(false);

    useEffect(() => {
        if (!user || typeof window === 'undefined') return;

        const supported = isPushNotificationSupported();
        const permission = getNotificationPermission();
        const isIOS = isIOSDevice();
        const isStandalone = isStandalonePWA();

        // 1. If already granted, auto-subscribe silently in background on login/startup
        if (supported && permission === 'granted') {
            subscribeToPushNotifications(true).catch(() => {});
            return;
        }

        // 2. If iOS Safari and not standalone, WebPush is disabled by iOS until added to Home Screen
        if (isIOS && !isStandalone) {
            const dismissed = sessionStorage.getItem('hs_ios_pwa_tip_dismissed');
            if (!dismissed) {
                setBannerType('ios_install_tip');
            }
            return;
        }

        // 3. If supported and permission is 'default' (not yet asked or granted)
        if (supported && permission === 'default') {
            const dismissed = sessionStorage.getItem('hs_push_prompt_dismissed');
            if (!dismissed) {
                setBannerType('enable_push');
            }
        }
    }, [user?.id]);

    const handleEnablePush = async () => {
        setLoading(true);
        setSuccessMessage(null);

        const result = await subscribeToPushNotifications(false);
        setLoading(false);

        if (result.success) {
            setSuccessMessage('Real-time notifications enabled for this device!');
            sessionStorage.removeItem('hs_push_prompt_dismissed');

            // Trigger immediate test push confirmation
            setTimeout(async () => {
                await sendTestPushNotification();
            }, 600);

            // Hide banner after 4 seconds
            setTimeout(() => {
                setBannerType('none');
                setSuccessMessage(null);
            }, 4000);
        } else {
            alert(result.error || 'Could not enable push notifications. Please check your browser permission settings.');
        }
    };

    const handleDismissPushBanner = () => {
        sessionStorage.setItem('hs_push_prompt_dismissed', 'true');
        setBannerType('none');
    };

    const handleDismissIosTip = () => {
        sessionStorage.setItem('hs_ios_pwa_tip_dismissed', 'true');
        setBannerType('none');
    };

    if (bannerType === 'none' && !successMessage && !showAndroidTip) {
        return null;
    }

    return (
        <>
            <AnimatePresence>
                {successMessage && (
                    <motion.aside
                        aria-label="Notification Success Message"
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[94%] max-w-md p-3.5 rounded-2xl bg-[#010736] text-[#FCF1D0] border-2 border-[#FCF1D0]/30 shadow-2xl flex items-center justify-between gap-3"
                    >
                        <div className="flex items-center gap-2.5">
                            <div className="h-8 w-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                            </div>
                            <div className="text-xs">
                                <p className="font-extrabold text-[#FCF1D0]">{successMessage}</p>
                                <p className="text-[#FCF1D0]/70 text-[11px]">
                                    You will now receive alerts even when the app is completely closed.
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => setSuccessMessage(null)}
                            className="p-1 rounded-lg text-[#FCF1D0]/60 hover:text-[#FCF1D0] hover:bg-white/10"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    </motion.aside>
                )}

                {/* Banner: Enable Real-Time Push Notifications */}
                {bannerType === 'enable_push' && !successMessage && (
                    <motion.aside
                        aria-label="Real-time Alerts Setup"
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="relative z-30 w-full bg-[#010736] border-b-2 border-[#22396F] text-[#FCF1D0] px-4 py-3 shadow-md"
                    >
                        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                            <div className="flex items-start sm:items-center gap-3">
                                <div className="h-9 w-9 rounded-xl bg-[#22396F] text-[#FCF1D0] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 shadow-xs">
                                    <Bell className="h-5 w-5 animate-bounce" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <p className="text-xs sm:text-sm font-extrabold tracking-tight text-[#FCF1D0]">
                                            Enable Real-Time Mobile Alerts
                                        </p>
                                        <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#22396F] text-[#FCF1D0] border border-[#FCF1D0]/20">
                                            <Sparkles className="h-2.5 w-2.5" />
                                            Active Background Delivery
                                        </span>
                                    </div>
                                    <p className="text-[11px] sm:text-xs text-[#FCF1D0]/80 mt-0.5">
                                        Receive instant push notifications for job updates, customer approvals, assignments, and team chat even when the app is closed.
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
                                {isAndroidDevice() && (
                                    <button
                                        type="button"
                                        onClick={() => setShowAndroidTip(true)}
                                        className="text-[11px] font-semibold text-[#FCF1D0]/70 hover:text-[#FCF1D0] underline px-2 py-1"
                                    >
                                        Android Tips
                                    </button>
                                )}
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={handleEnablePush}
                                    disabled={loading}
                                    className="h-8 px-4 text-xs font-black bg-[#22396F] hover:bg-[#0D1C42] text-[#FCF1D0] border border-[#FCF1D0]/30 shadow-sm cursor-pointer"
                                >
                                    {loading ? 'Enabling...' : 'Enable Notifications'}
                                </Button>
                                <button
                                    type="button"
                                    onClick={handleDismissPushBanner}
                                    aria-label="Dismiss banner"
                                    className="p-1.5 rounded-lg text-[#FCF1D0]/60 hover:text-[#FCF1D0] hover:bg-white/10"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>
                        </div>
                    </motion.aside>
                )}

                {/* Banner: iOS Add to Home Screen Instruction */}
                {bannerType === 'ios_install_tip' && (
                    <motion.aside
                        aria-label="iPhone / iPad Notification Guide"
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="relative z-30 w-full bg-[#010736] border-b-2 border-[#22396F] text-[#FCF1D0] px-4 py-3 shadow-md"
                    >
                        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                            <div className="flex items-start sm:items-center gap-3">
                                <div className="h-9 w-9 rounded-xl bg-[#22396F] text-[#FCF1D0] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0 shadow-xs">
                                    <Smartphone className="h-5 w-5" />
                                </div>
                                <div>
                                    <p className="text-xs sm:text-sm font-extrabold tracking-tight text-[#FCF1D0]">
                                        To Receive Alerts on iPhone/iPad When App is Closed:
                                    </p>
                                    <p className="text-[11px] sm:text-xs text-[#FCF1D0]/80 mt-0.5">
                                        Apple requires Web Apps to be installed: Tap Safari <Share className="h-3 w-3 inline text-[#FCF1D0]" /> <span className="font-bold">Share</span>, then select <span className="font-bold underline text-[#FCF1D0]">'Add to Home Screen'</span>. Open HS Creations from your Home Screen to activate real-time notifications.
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 w-full sm:w-auto justify-end shrink-0">
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={handleDismissIosTip}
                                    className="h-8 px-4 text-xs font-bold bg-[#22396F] hover:bg-[#0D1C42] text-[#FCF1D0] border border-[#FCF1D0]/30 shadow-sm cursor-pointer"
                                >
                                    Got It
                                </Button>
                            </div>
                        </div>
                    </motion.aside>
                )}
            </AnimatePresence>

            {/* Android Deep-Sleep / Background Delivery Guide Modal */}
            {showAndroidTip && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
                    <div className="w-full max-w-md rounded-2xl bg-[#010736] border-2 border-[#22396F] text-[#FCF1D0] p-5 shadow-2xl space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                                <ShieldCheck className="h-5 w-5 text-emerald-400" />
                                <h3 className="text-sm font-black text-[#FCF1D0]">
                                    Android Real-Time Notification Guide
                                </h3>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowAndroidTip(false)}
                                className="p-1 rounded-lg text-[#FCF1D0]/60 hover:text-[#FCF1D0] hover:bg-white/10"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="space-y-3 text-xs text-[#FCF1D0]/90">
                            <p>
                                Android phones (especially Samsung, Xiaomi, Oppo, and OnePlus) have aggressive battery managers that put closed apps to sleep.
                            </p>
                            <div className="p-3 rounded-xl bg-[#0D1C42] border border-[#22396F] space-y-2 text-[11px]">
                                <p className="font-bold text-[#FCF1D0]">To guarantee instant alerts when the app is completely closed:</p>
                                <ol className="list-decimal pl-4 space-y-1 text-[#FCF1D0]/80">
                                    <li>Long press the <strong>HS Creations</strong> or <strong>Chrome</strong> app icon on your home screen.</li>
                                    <li>Tap <strong>App Info</strong> (or the ⓘ icon).</li>
                                    <li>Select <strong>Battery</strong> and choose <strong>Unrestricted</strong>.</li>
                                    <li>Ensure <strong>Notifications</strong> are set to <strong>Allowed</strong> with Sound and Pop-up enabled.</li>
                                </ol>
                            </div>
                            <p className="text-[11px] text-[#FCF1D0]/70">
                                Once set, HS Creations will deliver all job updates and chat alerts instantly to your lock screen even when you swipe the app away.
                            </p>
                        </div>

                        <div className="flex justify-end pt-2">
                            <Button
                                type="button"
                                size="sm"
                                onClick={() => setShowAndroidTip(false)}
                                className="h-8 px-4 text-xs font-bold bg-[#22396F] hover:bg-[#0D1C42] text-[#FCF1D0] border border-[#FCF1D0]/30"
                            >
                                Done
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
