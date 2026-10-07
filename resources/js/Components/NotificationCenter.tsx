import React, { useEffect, useRef, useState, useCallback } from 'react';
import { router, usePage } from '@inertiajs/react';
import { PageProps, AppNotification } from '@/types';
import {
    Bell,
    Check,
    CheckCheck,
    Trash2,
    MessageSquare,
    Camera,
    Sliders,
    Activity,
    CheckCircle2,
    CircleHelp,
    UserCheck,
    Sparkles,
    Volume2,
    VolumeX,
    ExternalLink,
    X,
    Search,
    Clock,
    RotateCcw,
    AtSign,
    Smartphone,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatTimeAgo } from '@/lib/utils';
import { Input } from '@/Components/ui/input';
import { Button } from '@/Components/ui/button';
import {
    isPushNotificationSupported,
    getNotificationPermission,
    subscribeToPushNotifications,
    sendTestPushNotification,
} from '@/lib/pushNotifications';

interface ToastAlert {
    id: number;
    title: string;
    message: string;
    action_url: string;
    type: string;
    job_number?: string;
}

export function NotificationCenter() {
    const { unreadNotificationsCount = 0 } = usePage<PageProps>().props;
    const [unreadCount, setUnreadCount] = useState<number>(unreadNotificationsCount);
    const [notifications, setNotifications] = useState<AppNotification[]>([]);
    const [loading, setLoading] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
        if (typeof window === 'undefined') return true;
        return localStorage.getItem('hs_notifications_sound') !== 'false';
    });
    const [activeToasts, setActiveToasts] = useState<ToastAlert[]>([]);
    const [pushSupported, setPushSupported] = useState(false);
    const [pushPermission, setPushPermission] = useState<NotificationPermission>('default');
    const [pushLoading, setPushLoading] = useState(false);
    const [pushSuccessMsg, setPushSuccessMsg] = useState<string | null>(null);

    // Check push support on mount
    useEffect(() => {
        if (isPushNotificationSupported()) {
            setPushSupported(true);
            setPushPermission(getNotificationPermission());
        }
    }, []);

    const handleEnablePush = async () => {
        setPushLoading(true);
        setPushSuccessMsg(null);
        const result = await subscribeToPushNotifications();
        setPushLoading(false);
        if (result.success) {
            setPushPermission('granted');
            setPushSuccessMsg('Push notifications enabled for this device!');
            // Send test notification right away to confirm
            setTimeout(async () => {
                const testRes = await sendTestPushNotification();
                if (!testRes.success) {
                    alert(testRes.message);
                }
            }, 800);
            setTimeout(() => setPushSuccessMsg(null), 5000);
        } else {
            alert(result.error || 'Could not enable push notifications. Please check your browser permission settings.');
        }
    };

    const handleTestPush = async () => {
        setPushLoading(true);
        const testRes = await sendTestPushNotification();
        setPushLoading(false);
        if (testRes.success) {
            setPushSuccessMsg(testRes.message);
            setTimeout(() => setPushSuccessMsg(null), 5000);
        } else {
            alert(testRes.message);
        }
    };

    // Drawer internal filters
    const [filterTab, setFilterTab] = useState<'all' | 'unread'>('all');
    const [typeFilter, setTypeFilter] = useState<string>('all');
    const [searchQuery, setSearchQuery] = useState<string>('');

    const knownIdsRef = useRef<Set<number>>(new Set());
    const isFirstRunRef = useRef(true);

    // Audio chime generator using Web Audio API
    const playChime = useCallback(() => {
        if (!soundEnabled) return;
        try {
            const AudioCtx =
                window.AudioContext ||
                (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            const now = ctx.currentTime;

            // Two-tone pleasant chime (A5 -> D6)
            const osc1 = ctx.createOscillator();
            const gain1 = ctx.createGain();
            osc1.type = 'sine';
            osc1.frequency.setValueAtTime(880, now);
            gain1.gain.setValueAtTime(0.12, now);
            gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
            osc1.connect(gain1);
            gain1.connect(ctx.destination);
            osc1.start(now);
            osc1.stop(now + 0.25);

            const osc2 = ctx.createOscillator();
            const gain2 = ctx.createGain();
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(1174.66, now + 0.09);
            gain2.gain.setValueAtTime(0.14, now + 0.09);
            gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
            osc2.connect(gain2);
            gain2.connect(ctx.destination);
            osc2.start(now + 0.09);
            osc2.stop(now + 0.45);
        } catch {
            // Audio context restricted by browser autoplay policy
        }
    }, [soundEnabled]);

    const toggleSound = (e: React.MouseEvent) => {
        e.stopPropagation();
        const nextState = !soundEnabled;
        setSoundEnabled(nextState);
        localStorage.setItem('hs_notifications_sound', nextState ? 'true' : 'false');
    };

    // Close on Escape key press
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && isOpen) {
                setIsOpen(false);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen]);

    // Poll endpoint for unread notifications and latest activity
    const fetchUnread = useCallback(async () => {
        try {
            const response = await fetch(route('notifications.unread'), {
                headers: {
                    Accept: 'application/json',
                    'X-Requested-With': 'XMLHttpRequest',
                },
            });

            if (!response.ok) return;
            const data = await response.json();
            const incoming: AppNotification[] = data.notifications || [];
            const count: number = data.unread_count ?? incoming.length;

            setUnreadCount(count);
            setNotifications(incoming);

            if (isFirstRunRef.current) {
                // Initialize known IDs without triggering alerts on initial load
                incoming.forEach((n) => knownIdsRef.current.add(n.id));
                isFirstRunRef.current = false;
                return;
            }

            // Identify brand new notifications
            const brandNew = incoming.filter((n) => !knownIdsRef.current.has(n.id));

            if (brandNew.length > 0) {
                brandNew.forEach((n) => knownIdsRef.current.add(n.id));

                // Play pleasant sound chime
                playChime();

                // Trigger floating toast alert if the slide-in drawer is currently closed
                if (!isOpen) {
                    const newToasts: ToastAlert[] = brandNew.slice(0, 2).map((n) => ({
                        id: n.id,
                        title: n.title,
                        message: n.message,
                        action_url: n.action_url,
                        type: n.type,
                        job_number: n.data?.job_number,
                    }));

                    setActiveToasts((prev) => [...prev, ...newToasts]);

                    // Auto-dismiss toast after 6 seconds
                    newToasts.forEach((toast) => {
                        setTimeout(() => {
                            setActiveToasts((current) => current.filter((t) => t.id !== toast.id));
                        }, 6000);
                    });
                }

                // Automatic live reload if the user is currently viewing the affected job or lead
                const currentPath = window.location.pathname;
                const affectsCurrentJob = brandNew.some((n) => {
                    if (!n.job_ticket_id) return false;
                    return (
                        currentPath.includes(`/jobs/${n.job_ticket_id}`) ||
                        currentPath.includes(`/leads/${n.job_ticket_id}`)
                    );
                });

                if (affectsCurrentJob) {
                    router.reload({
                        preserveScroll: true,
                        preserveState: true,
                    });
                }
            }
        } catch {
            // Network failure or server offline
        }
    }, [playChime, isOpen]);

    // Initial fetch and periodic polling
    useEffect(() => {
        fetchUnread();

        let timer: NodeJS.Timeout;
        const scheduleNext = () => {
            const delay = document.hidden ? 10000 : 4000;
            timer = setTimeout(() => {
                fetchUnread().finally(scheduleNext);
            }, delay);
        };

        scheduleNext();

        return () => {
            clearTimeout(timer);
        };
    }, [fetchUnread]);

    // Update unread count from Inertia shared page props
    useEffect(() => {
        if (unreadNotificationsCount !== undefined) {
            setUnreadCount(unreadNotificationsCount);
        }
    }, [unreadNotificationsCount]);

    // Mark single notification as read and navigate
    const handleNotificationClick = async (notif: AppNotification) => {
        if (!notif.read_at) {
            setUnreadCount((c) => Math.max(0, c - 1));
            setNotifications((prev) =>
                prev.map((n) => (n.id === notif.id ? { ...n, read_at: new Date().toISOString() } : n))
            );

            try {
                const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content;
                await fetch(route('notifications.mark-read', notif.id), {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': csrfToken || '',
                        'X-Requested-With': 'XMLHttpRequest',
                    },
                });
            } catch {
                // Ignore
            }
        }

        setIsOpen(false);
        if (notif.action_url) {
            router.visit(notif.action_url);
        }
    };

    // Mark single as read without navigating
    const handleMarkAsReadOnly = async (notif: AppNotification, e: React.MouseEvent) => {
        e.stopPropagation();
        if (notif.read_at) return;

        setUnreadCount((c) => Math.max(0, c - 1));
        setNotifications((prev) =>
            prev.map((n) => (n.id === notif.id ? { ...n, read_at: new Date().toISOString() } : n))
        );

        try {
            const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content;
            await fetch(route('notifications.mark-read', notif.id), {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrfToken || '',
                    'X-Requested-With': 'XMLHttpRequest',
                },
            });
        } catch {
            // Ignore
        }
    };

    // Delete single notification
    const handleDeleteNotification = async (notif: AppNotification, e: React.MouseEvent) => {
        e.stopPropagation();
        if (!notif.read_at) {
            setUnreadCount((c) => Math.max(0, c - 1));
        }
        setNotifications((prev) => prev.filter((n) => n.id !== notif.id));

        try {
            const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content;
            await fetch(route('notifications.destroy', notif.id), {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrfToken || '',
                    'X-Requested-With': 'XMLHttpRequest',
                },
            });
        } catch {
            // Ignore
        }
    };

    // Mark all as read
    const handleMarkAllAsRead = async () => {
        setLoading(true);
        setUnreadCount(0);
        setNotifications((prev) =>
            prev.map((n) => ({ ...n, read_at: new Date().toISOString() }))
        );

        try {
            const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content;
            await fetch(route('notifications.mark-all-read'), {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrfToken || '',
                    'X-Requested-With': 'XMLHttpRequest',
                },
            });
        } catch {
            // Ignore
        } finally {
            setLoading(false);
        }
    };

    const getIconForType = (type?: string) => {
        switch (type) {
            case 'note_added':
                return <MessageSquare className="h-4 w-4 text-sky-500" />;
            case 'staff_mentioned':
                return <AtSign className="h-4 w-4 text-[#EA580C]" />;
            case 'photo_uploaded':
                return <Camera className="h-4 w-4 text-amber-500" />;
            case 'stage_changed':
                return <Sliders className="h-4 w-4 text-purple-500" />;
            case 'status_changed':
                return <Activity className="h-4 w-4 text-emerald-500" />;
            case 'quote_approved':
                return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
            case 'quote_changes_requested':
                return <CircleHelp className="h-4 w-4 text-amber-500" />;
            case 'job_assigned':
                return <UserCheck className="h-4 w-4 text-blue-500" />;
            case 'lead_converted':
                return <Sparkles className="h-4 w-4 text-[#EA580C]" />;
            default:
                return <Bell className="h-4 w-4 text-primary" />;
        }
    };

    const formatTimestamp = (dateString?: string | null) => {
        if (!dateString) return 'Recent';
        try {
            return formatTimeAgo(dateString);
        } catch {
            return 'Recent';
        }
    };

    // Filter notifications based on tab, type, and search query
    const filteredNotifications = notifications.filter((notif) => {
        if (filterTab === 'unread' && notif.read_at) {
            return false;
        }
        if (typeFilter !== 'all' && notif.type !== typeFilter) {
            return false;
        }
        if (searchQuery.trim()) {
            const query = searchQuery.toLowerCase();
            const titleMatch = notif.title?.toLowerCase().includes(query);
            const messageMatch = notif.message?.toLowerCase().includes(query);
            const jobMatch = notif.job_ticket?.job_number?.toLowerCase().includes(query);
            return titleMatch || messageMatch || jobMatch;
        }
        return true;
    });

    const typeOptions = [
        { label: 'All Activities', value: 'all' },
        { label: 'Mentions & Tags (@)', value: 'staff_mentioned' },
        { label: 'Notes & Comments', value: 'note_added' },
        { label: 'Workflow Stages', value: 'stage_changed' },
        { label: 'Status Updates', value: 'status_changed' },
        { label: 'Photo Uploads', value: 'photo_uploaded' },
        { label: 'Quote Approvals', value: 'quote_approved' },
        { label: 'Quote Feedback', value: 'quote_changes_requested' },
        { label: 'Staff Assignments', value: 'job_assigned' },
        { label: 'Lead Conversions', value: 'lead_converted' },
    ];

    return (
        <>
            {/* Action Button on Top Right of the Screen with Clear Text & High-Visibility Alert */}
            <motion.button
                type="button"
                onClick={() => setIsOpen((prev) => !prev)}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                aria-label={`Notification Center (${unreadCount} unread)`}
                title="Open Notification Center"
                className="fixed top-3 right-16 md:top-4 md:right-8 z-40 h-10 sm:h-11 px-3 sm:px-4 rounded-full bg-gradient-to-r from-[#B54745] to-[#C78F57] text-white shadow-lg shadow-[#B54745]/30 hover:shadow-xl hover:shadow-[#B54745]/50 flex items-center gap-2 ring-2 ring-background/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C78F57] cursor-pointer transition-all border border-white/20"
            >
                <div className="relative flex items-center justify-center">
                    <Bell className={`h-4.5 w-4.5 sm:h-4.5 sm:w-4.5 transition-transform ${unreadCount > 0 ? 'animate-bounce' : ''}`} />
                    {unreadCount > 0 && (
                        <span className="absolute -top-1 -right-1 flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-90" />
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
                        </span>
                    )}
                </div>

                <span className="text-xs sm:text-xs font-black tracking-wide uppercase">
                    Alerts
                </span>

                {/* Highly Visible Unread Counter Pill */}
                {unreadCount > 0 ? (
                    <span className="px-1.5 py-0.5 rounded-full bg-white text-[#B54745] text-[10px] font-black shadow-md">
                        {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                ) : (
                    <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" title="All caught up" />
                )}
            </motion.button>

            {/* Slide-In Drawer from the Right */}
            <AnimatePresence>
                {isOpen && (
                    <>
                        {/* Backdrop Overlay */}
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            onClick={() => setIsOpen(false)}
                            className="fixed inset-0 bg-black/45 backdrop-blur-xs z-50"
                        />

                        {/* Slide-in Panel */}
                        <motion.aside
                            initial={{ x: '100%' }}
                            animate={{ x: 0 }}
                            exit={{ x: '100%' }}
                            transition={{ type: 'spring', damping: 28, stiffness: 280 }}
                            className="fixed top-0 right-0 bottom-0 w-full sm:w-[460px] md:w-[490px] max-w-full bg-card/98 backdrop-blur-2xl border-l border-border/80 shadow-2xl z-50 flex flex-col overflow-hidden"
                        >
                            {/* Drawer Header */}
                            <div className="p-4 sm:p-5 border-b border-[#1F3345]/20 bg-[#1F3345] text-[#F0EDE5] flex items-center justify-between gap-3 shrink-0">
                                <div className="flex items-center gap-2.5">
                                    <div className="h-9 w-9 rounded-xl bg-gradient-to-tr from-[#B54745] to-[#C78F57] text-white flex items-center justify-center shadow-md shadow-black/20">
                                        <Bell className="h-4.5 w-4.5" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h3 className="text-sm font-extrabold text-white tracking-tight">
                                                Notification Center
                                            </h3>
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-[#85ABAB]/20 text-[#85ABAB] border border-[#85ABAB]/30">
                                                <span className="h-1.5 w-1.5 rounded-full bg-[#85ABAB] animate-ping" />
                                                Live Sync
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-muted-foreground mt-0.5">
                                            Real-time activity across jobs & customer quotes
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-1.5">
                                    {/* Mute/Unmute Chime */}
                                    <button
                                        type="button"
                                        onClick={toggleSound}
                                        title={soundEnabled ? 'Mute alert sounds' : 'Enable alert sounds'}
                                        className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                                    >
                                        {soundEnabled ? (
                                            <Volume2 className="h-4 w-4 text-muted-foreground" />
                                        ) : (
                                            <VolumeX className="h-4 w-4 text-rose-500" />
                                        )}
                                    </button>

                                    {/* Close Drawer Button */}
                                    <button
                                        type="button"
                                        onClick={() => setIsOpen(false)}
                                        aria-label="Close Notification Center"
                                        className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-accent transition-colors cursor-pointer"
                                    >
                                        <X className="h-5 w-5" />
                                    </button>
                                </div>
                            </div>

                            {/* Mobile Push Notification Setup Banner */}
                            {pushSupported && (
                                <div className="px-4 py-3 bg-primary/10 border-b border-primary/20 flex items-center justify-between gap-3 shrink-0">
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        <div className="h-8 w-8 rounded-lg bg-primary/20 text-primary flex items-center justify-center shrink-0">
                                            {pushPermission === 'granted' ? (
                                                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                                            ) : (
                                                <Smartphone className="h-4 w-4 text-primary" />
                                            )}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-foreground truncate">
                                                {pushPermission === 'granted'
                                                    ? 'Real-Time Mobile Push Active'
                                                    : 'Enable Mobile Push Alerts'}
                                            </p>
                                            <p className="text-[10px] text-muted-foreground truncate">
                                                {pushPermission === 'granted'
                                                    ? 'Alerts & team chats sent to your lock screen'
                                                    : 'Receive instant alerts on Android & iOS'}
                                            </p>
                                        </div>
                                    </div>

                                    {pushPermission !== 'granted' ? (
                                        <Button
                                            type="button"
                                            size="sm"
                                            onClick={handleEnablePush}
                                            disabled={pushLoading}
                                            className="h-7 text-xs font-bold bg-primary hover:bg-primary/90 text-white shrink-0 shadow-xs"
                                        >
                                            {pushLoading ? 'Enabling...' : 'Enable'}
                                        </Button>
                                    ) : (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={handleTestPush}
                                            disabled={pushLoading}
                                            className="h-7 text-[11px] font-semibold text-primary hover:text-primary hover:bg-primary/10 shrink-0"
                                        >
                                            {pushLoading ? 'Sending...' : 'Test Push'}
                                        </Button>
                                    )}
                                </div>
                            )}

                            {pushSuccessMsg && (
                                <div className="px-4 py-2 bg-emerald-500/10 border-b border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-semibold flex items-center gap-1.5 shrink-0">
                                    <Check className="h-3.5 w-3.5" />
                                    <span>{pushSuccessMsg}</span>
                                </div>
                            )}

                            {/* Filters & Search Toolbar */}
                            <div className="p-3 sm:p-4 border-b border-border/60 bg-card/60 space-y-2.5 shrink-0">
                                <div className="flex items-center justify-between gap-2">
                                    {/* Status Tabs */}
                                    <div className="flex items-center p-1 rounded-xl bg-accent/40 border border-border/60">
                                        <button
                                            type="button"
                                            onClick={() => setFilterTab('all')}
                                            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                                                filterTab === 'all'
                                                    ? 'bg-card text-foreground shadow-xs'
                                                    : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            All ({notifications.length})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setFilterTab('unread')}
                                            className={`px-3 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                                                filterTab === 'unread'
                                                    ? 'bg-card text-foreground shadow-xs'
                                                    : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            <span>Unread</span>
                                            {unreadCount > 0 && (
                                                <span className="h-4 min-w-[16px] px-1 rounded-full bg-primary text-[10px] font-black text-white flex items-center justify-center">
                                                    {unreadCount}
                                                </span>
                                            )}
                                        </button>
                                    </div>

                                    {/* Mark All As Read */}
                                    {unreadCount > 0 && (
                                        <button
                                            type="button"
                                            onClick={handleMarkAllAsRead}
                                            disabled={loading}
                                            className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-primary hover:bg-primary/10 transition-colors flex items-center gap-1.5 cursor-pointer"
                                        >
                                            <CheckCheck className="h-3.5 w-3.5" />
                                            <span>Mark all read</span>
                                        </button>
                                    )}
                                </div>

                                <div className="flex items-center gap-2">
                                    {/* Live Search */}
                                    <div className="relative flex-1">
                                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                                        <Input
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            placeholder="Search notifications..."
                                            className="pl-8 text-xs rounded-xl h-8.5 bg-background/80"
                                        />
                                        {searchQuery && (
                                            <button
                                                type="button"
                                                onClick={() => setSearchQuery('')}
                                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                            >
                                                <X className="h-3.5 w-3.5" />
                                            </button>
                                        )}
                                    </div>

                                    {/* Type Selector */}
                                    <select
                                        value={typeFilter}
                                        onChange={(e) => setTypeFilter(e.target.value)}
                                        className="h-8.5 px-2.5 rounded-xl border border-input bg-background/80 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-primary max-w-[130px]"
                                    >
                                        {typeOptions.map((opt) => (
                                            <option key={opt.value} value={opt.value}>
                                                {opt.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Notifications Scrollable List */}
                            <div className="flex-1 overflow-y-auto divide-y divide-border/50 p-2 sm:p-3 space-y-1">
                                {filteredNotifications.length === 0 ? (
                                    <div className="py-16 px-4 text-center">
                                        <div className="h-14 w-14 rounded-2xl bg-accent/40 text-muted-foreground/60 mx-auto flex items-center justify-center mb-3">
                                            <Bell className="h-7 w-7" />
                                        </div>
                                        <h4 className="text-sm font-bold text-foreground">You are all caught up!</h4>
                                        <p className="text-xs text-muted-foreground mt-1 max-w-xs mx-auto">
                                            {searchQuery || typeFilter !== 'all' || filterTab !== 'all'
                                                ? 'No notifications match your current filter criteria.'
                                                : 'When new team notes, photo uploads, or customer quote approvals take place, they will stream in real time.'}
                                        </p>
                                        {(searchQuery || typeFilter !== 'all' || filterTab !== 'all') && (
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => {
                                                    setFilterTab('all');
                                                    setTypeFilter('all');
                                                    setSearchQuery('');
                                                }}
                                                className="mt-4 rounded-xl text-xs gap-1.5"
                                            >
                                                <RotateCcw className="h-3.5 w-3.5" />
                                                <span>Reset Filters</span>
                                            </Button>
                                        )}
                                    </div>
                                ) : (
                                    filteredNotifications.map((notif) => {
                                        const isUnread = !notif.read_at;
                                        return (
                                            <motion.div
                                                key={notif.id}
                                                layout
                                                className={`group relative p-3 sm:p-3.5 rounded-2xl border transition-all text-left flex flex-col gap-2 hover:bg-[#85ABAB]/10 ${
                                                    isUnread
                                                        ? 'bg-card border-l-4 border-l-[#B54745] border-t-border/80 border-r-border/80 border-b-border/80 shadow-md ring-1 ring-[#B54745]/20'
                                                        : 'bg-card/75 border-border/70 opacity-90 hover:opacity-100'
                                                }`}
                                            >
                                                <div className="flex items-start gap-3">
                                                    {/* Type Icon Badge with Palette Distinct Styling */}
                                                    <div className={`h-9 w-9 rounded-xl shrink-0 flex items-center justify-center border shadow-xs mt-0.5 ${
                                                        isUnread
                                                            ? 'bg-[#1F3345] text-[#C78F57] border-[#1F3345]'
                                                            : 'bg-muted/70 text-foreground border-border/80'
                                                    }`}>
                                                        {getIconForType(notif.type)}
                                                    </div>

                                                    {/* Notification Content */}
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex items-center justify-between gap-1 mb-0.5">
                                                            <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                                                                <h5 className={`text-xs font-bold truncate ${isUnread ? 'text-foreground' : 'text-foreground/80'}`}>
                                                                    {notif.title}
                                                                </h5>
                                                                {isUnread && (
                                                                    <span className="px-1.5 py-0.2 rounded-full text-[9px] font-black uppercase tracking-tight bg-[#B54745] text-white shrink-0">
                                                                        New
                                                                    </span>
                                                                )}
                                                                {notif.job_ticket && (
                                                                    <span className="text-[10px] px-1.5 py-0.2 rounded font-bold bg-[#1F3345]/10 text-[#1F3345] dark:bg-[#1F3345]/40 dark:text-[#85ABAB] border border-[#1F3345]/20">
                                                                        #{notif.job_ticket.job_number}
                                                                    </span>
                                                                )}
                                                            </div>

                                                            <span className="text-[10px] font-medium text-muted-foreground whitespace-nowrap shrink-0 flex items-center gap-0.5">
                                                                <Clock className="h-2.5 w-2.5" />
                                                                {formatTimestamp(notif.created_at)}
                                                            </span>
                                                        </div>

                                                        <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                                                            {notif.message}
                                                        </p>

                                                        {notif.actor && (
                                                            <p className="text-[10px] text-muted-foreground/80 font-medium mt-1">
                                                                by <span className="font-semibold text-foreground">{notif.actor.name}</span>
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>

                                                {/* Card Footer Actions */}
                                                <div className="flex items-center justify-between pt-1 border-t border-border/40 mt-1">
                                                    <div className="flex items-center gap-1">
                                                        {isUnread ? (
                                                            <button
                                                                type="button"
                                                                onClick={(e) => handleMarkAsReadOnly(notif, e)}
                                                                className="px-2 py-1 rounded-lg text-[10px] font-bold text-muted-foreground hover:text-foreground hover:bg-accent transition-colors flex items-center gap-1"
                                                                title="Mark as read"
                                                            >
                                                                <Check className="h-3 w-3 text-primary" />
                                                                <span>Mark read</span>
                                                            </button>
                                                        ) : (
                                                            <span className="text-[10px] text-muted-foreground/70 flex items-center gap-1 pl-1">
                                                                <CheckCheck className="h-3 w-3 text-emerald-500" />
                                                                <span>Read</span>
                                                            </span>
                                                        )}

                                                        <button
                                                            type="button"
                                                            onClick={(e) => handleDeleteNotification(notif, e)}
                                                            className="p-1 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                                                            title="Delete notification"
                                                        >
                                                            <Trash2 className="h-3 w-3" />
                                                        </button>
                                                    </div>

                                                    {notif.action_url && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleNotificationClick(notif)}
                                                            className="px-2.5 py-1 rounded-xl text-[11px] font-bold text-primary bg-primary/10 hover:bg-primary hover:text-white transition-all flex items-center gap-1 cursor-pointer"
                                                        >
                                                            <span>Show in Job</span>
                                                            <ExternalLink className="h-3 w-3" />
                                                        </button>
                                                    )}
                                                </div>
                                            </motion.div>
                                        );
                                    })
                                )}
                            </div>

                            {/* Drawer Bottom Bar */}
                            <div className="p-3 border-t border-border/80 bg-accent/20 flex items-center justify-between text-xs shrink-0">
                                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                                    <span>Real-time polling active (4s)</span>
                                </div>

                                <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => setIsOpen(false)}
                                    className="h-7 rounded-xl text-xs font-bold"
                                >
                                    Close
                                </Button>
                            </div>
                        </motion.aside>
                    </>
                )}
            </AnimatePresence>

            {/* Live Floating Toast Alerts (Popups below top-right button when drawer is closed) */}
            <div className="fixed top-16 md:top-18 right-4 sm:right-6 md:right-8 z-50 flex flex-col gap-2 pointer-events-none max-w-sm w-full">
                <AnimatePresence>
                    {!isOpen &&
                        activeToasts.map((toast) => (
                            <motion.div
                                key={toast.id}
                                initial={{ opacity: 0, y: -20, scale: 0.95 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: -15, scale: 0.95 }}
                                transition={{ duration: 0.25 }}
                                className="pointer-events-auto p-3.5 rounded-2xl border border-border/90 bg-card/98 backdrop-blur-2xl shadow-2xl flex items-start gap-3 ring-1 ring-primary/20"
                            >
                                <div className="h-8 w-8 rounded-xl bg-primary/10 text-primary shrink-0 flex items-center justify-center mt-0.5">
                                    {getIconForType(toast.type)}
                                </div>

                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-1">
                                        <p className="text-xs font-bold text-foreground truncate">{toast.title}</p>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setActiveToasts((current) =>
                                                    current.filter((t) => t.id !== toast.id)
                                                )
                                            }
                                            className="text-muted-foreground hover:text-foreground p-0.5 rounded-md"
                                        >
                                            <X className="h-3 w-3" />
                                        </button>
                                    </div>
                                    <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">
                                        {toast.message}
                                    </p>
                                    <div className="mt-2 flex items-center justify-between gap-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setActiveToasts((current) =>
                                                    current.filter((t) => t.id !== toast.id)
                                                );
                                                setIsOpen(true);
                                            }}
                                            className="text-[10px] font-bold text-muted-foreground hover:text-foreground"
                                        >
                                            View all
                                        </button>
                                        {toast.action_url && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setActiveToasts((current) =>
                                                        current.filter((t) => t.id !== toast.id)
                                                    );
                                                    router.visit(toast.action_url);
                                                }}
                                                className="text-[11px] font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer"
                                            >
                                                <span>Show in Job</span>
                                                <ExternalLink className="h-3 w-3" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </motion.div>
                        ))}
                </AnimatePresence>
            </div>
        </>
    );
}
