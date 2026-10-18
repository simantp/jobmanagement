import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { AppNotification, PaginatedData, PageProps } from '@/types';
import {
    Bell,
    CheckCheck,
    Check,
    Trash2,
    MessageSquare,
    Camera,
    Sliders,
    Activity,
    CheckCircle2,
    CircleHelp,
    UserCheck,
    Sparkles,
    ExternalLink,
    Filter,
    Search,
    Clock,
    RefreshCw,
    AtSign,
    Compass,
} from 'lucide-react';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { motion, AnimatePresence } from 'framer-motion';
import { formatTimeAgo, formatDate } from '@/lib/utils';

interface Props {
    notifications?: PaginatedData<AppNotification>;
    unreadCount?: number;
    filters?: {
        status?: string;
        filter?: string;
        type?: string;
        search?: string;
    };
}

export default function NotificationsIndex({
    notifications,
    unreadCount = 0,
    filters = {},
}: Props) {
    // Strictly extract string values to prevent array method collisions (e.g. Array.prototype.filter)
    const initialStatus =
        typeof filters?.status === 'string'
            ? filters.status
            : typeof filters?.filter === 'string'
            ? filters.filter
            : 'all';
    const initialType = typeof filters?.type === 'string' ? filters.type : 'all';
    const initialSearch = typeof filters?.search === 'string' ? filters.search : '';

    const [search, setSearch] = useState<string>(initialSearch);
    const [activeFilter, setActiveFilter] = useState<string>(initialStatus);
    const [activeType, setActiveType] = useState<string>(initialType);
    const [processingId, setProcessingId] = useState<number | null>(null);

    const items = notifications?.data || [];
    const totalCount = notifications?.total ?? items.length;

    const handleFilterChange = (newFilter: string) => {
        setActiveFilter(newFilter);
        router.get(
            route('notifications.index'),
            {
                filter: newFilter === 'all' ? undefined : newFilter,
                type: activeType === 'all' ? undefined : activeType,
                search: search || undefined,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleTypeChange = (newType: string) => {
        setActiveType(newType);
        router.get(
            route('notifications.index'),
            {
                filter: activeFilter === 'all' ? undefined : activeFilter,
                type: newType === 'all' ? undefined : newType,
                search: search || undefined,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(
            route('notifications.index'),
            {
                filter: activeFilter === 'all' ? undefined : activeFilter,
                type: activeType === 'all' ? undefined : activeType,
                search: search || undefined,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleMarkAsRead = (notification: AppNotification, e: React.MouseEvent) => {
        e.stopPropagation();
        setProcessingId(notification.id);
        router.patch(
            route('notifications.mark-read', notification.id),
            {},
            {
                preserveScroll: true,
                onFinish: () => setProcessingId(null),
            }
        );
    };

    const handleMarkAllAsRead = () => {
        router.post(
            route('notifications.mark-all-read'),
            {},
            { preserveScroll: true }
        );
    };

    const handleDelete = (notification: AppNotification, e: React.MouseEvent) => {
        e.stopPropagation();
        if (confirm('Delete this notification?')) {
            router.delete(route('notifications.destroy', notification.id), {
                preserveScroll: true,
            });
        }
    };

    const getIconForType = (type?: string) => {
        switch (type) {
            case 'note_added':
                return <MessageSquare className="h-4 w-4 text-sky-500" />;
            case 'staff_mentioned':
                return <AtSign className="h-4 w-4 text-[#22396F] dark:text-[#FCF1D0]" />;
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
            case 'measurement_assigned':
                return <Compass className="h-4 w-4 text-[#22396F] dark:text-[#FCF1D0]" />;
            case 'lead_converted':
                return <Sparkles className="h-4 w-4 text-[#22396F] dark:text-[#FCF1D0]" />;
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

    const typeOptions = [
        { label: 'All Activities', value: 'all' },
        { label: 'Measurement Tasks', value: 'measurement_assigned' },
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
        <AppLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                        <div className="flex items-center gap-2.5">
                            <div className="h-8 w-8 rounded-xl bg-primary/10 flex items-center justify-center text-primary">
                                <Bell className="h-4 w-4" />
                            </div>
                            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground">
                                Notification Center
                            </h1>
                            {unreadCount > 0 && (
                                <span className="px-2 py-0.5 rounded-full text-xs font-black bg-[#22396F] text-[#FCF1D0] shadow-xs">
                                    {unreadCount} unread
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                            Real-time live updates across jobs, notes, photos, and customer quote responses.
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        {unreadCount > 0 && (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={handleMarkAllAsRead}
                                className="rounded-xl gap-1.5 text-xs font-bold"
                            >
                                <CheckCheck className="h-4 w-4 text-primary" />
                                <span>Mark all as read</span>
                            </Button>
                        )}
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => router.reload()}
                            className="rounded-xl text-xs gap-1.5"
                            title="Refresh"
                        >
                            <RefreshCw className="h-3.5 w-3.5" />
                            <span className="hidden sm:inline">Refresh</span>
                        </Button>
                    </div>
                </div>
            }
        >
            <Head title="Notification Center - HS Creations" />

            <div className="max-w-5xl mx-auto space-y-4">
                {/* Filters & Search Toolbar */}
                <div className="p-3 sm:p-4 rounded-2xl border border-border/80 bg-card/70 backdrop-blur-xl shadow-xs space-y-3">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                        {/* Status Tabs */}
                        <div className="flex items-center p-1 rounded-xl bg-accent/40 border border-border/60 self-start">
                            <button
                                type="button"
                                onClick={() => handleFilterChange('all')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                    activeFilter === 'all'
                                        ? 'bg-card text-foreground shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                All ({totalCount})
                            </button>
                            <button
                                type="button"
                                onClick={() => handleFilterChange('unread')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                                    activeFilter === 'unread'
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
                            <button
                                type="button"
                                onClick={() => handleFilterChange('read')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                    activeFilter === 'read'
                                        ? 'bg-card text-foreground shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                Read
                            </button>
                        </div>

                        {/* Search & Type Select */}
                        <div className="flex items-center gap-2 flex-1 md:max-w-md">
                            <form onSubmit={handleSearchSubmit} className="relative flex-1">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search notifications..."
                                    className="pl-8 text-xs rounded-xl h-9 bg-background/80"
                                />
                            </form>

                            <select
                                value={activeType}
                                onChange={(e) => handleTypeChange(e.target.value)}
                                className="h-9 px-2.5 rounded-xl border border-input bg-background/80 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                            >
                                {typeOptions.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                </div>

                {/* Notifications List */}
                <div className="rounded-2xl border border-border/80 bg-card overflow-hidden shadow-xs divide-y divide-border/60">
                    {items.length === 0 ? (
                        <div className="py-16 px-4 text-center">
                            <div className="h-16 w-16 rounded-2xl bg-accent/40 text-muted-foreground/60 mx-auto flex items-center justify-center mb-3">
                                <Bell className="h-8 w-8" />
                            </div>
                            <h3 className="text-sm font-bold text-foreground">No notifications found</h3>
                            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                                {search || activeFilter !== 'all' || activeType !== 'all'
                                    ? 'Try adjusting your search query or filters to see more results.'
                                    : 'When new team notes, photo uploads, or quote approvals take place, they will appear here in real time.'}
                            </p>
                        </div>
                    ) : (
                        items.map((item) => {
                            const isUnread = !item.read_at;
                            return (
                                <motion.div
                                    key={item.id}
                                    layout
                                    className={`group p-3.5 sm:p-4 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-accent/40 ${
                                        isUnread ? 'bg-primary/[0.04]' : 'opacity-90'
                                    }`}
                                >
                                    <div className="flex items-start gap-3 min-w-0 flex-1">
                                        {/* Icon */}
                                        <div className="h-9 w-9 rounded-xl bg-accent/60 border border-border/80 shrink-0 flex items-center justify-center shadow-2xs mt-0.5 sm:mt-0">
                                            {getIconForType(item.type)}
                                        </div>

                                        {/* Info */}
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <h4 className="text-xs sm:text-sm font-bold text-foreground">
                                                    {item.title}
                                                </h4>
                                                {isUnread && (
                                                    <span className="h-2 w-2 rounded-full bg-primary" />
                                                )}
                                                {item.job_ticket && (
                                                    <span className="text-[10px] px-2 py-0.5 rounded-md font-bold bg-accent text-foreground border border-border/60">
                                                        #{item.job_ticket.job_number}
                                                    </span>
                                                )}
                                            </div>

                                            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                                                {item.message}
                                            </p>

                                            <div className="flex items-center gap-3 mt-2 text-[10px] text-muted-foreground font-medium flex-wrap">
                                                <span className="flex items-center gap-1">
                                                    <Clock className="h-3 w-3" />
                                                    {formatTimestamp(item.created_at)}
                                                </span>

                                                {item.actor && (
                                                    <span>
                                                        Triggered by <span className="font-semibold text-foreground">{item.actor.name}</span>
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                                        {item.action_url && (
                                            <Link
                                                href={item.action_url}
                                                className="h-8 px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 border border-border bg-card hover:bg-accent hover:text-accent-foreground shadow-xs transition-colors"
                                            >
                                                <span>Show in Job</span>
                                                <ExternalLink className="h-3 w-3" />
                                            </Link>
                                        )}

                                        {isUnread ? (
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                disabled={processingId === item.id}
                                                onClick={(e) => handleMarkAsRead(item, e)}
                                                className="h-8 rounded-xl text-xs gap-1 text-muted-foreground hover:text-foreground"
                                                title="Mark as read"
                                            >
                                                <Check className="h-3.5 w-3.5 text-primary" />
                                                <span className="hidden sm:inline">Mark read</span>
                                            </Button>
                                        ) : null}

                                        <Button
                                            size="icon"
                                            variant="ghost"
                                            onClick={(e) => handleDelete(item, e)}
                                            className="h-8 w-8 rounded-xl text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                                            title="Delete notification"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </Button>
                                    </div>
                                </motion.div>
                            );
                        })
                    )}
                </div>

                {/* Pagination */}
                {notifications?.links && notifications.links.length > 3 && (
                    <div className="flex items-center justify-between px-2 pt-2">
                        <p className="text-xs text-muted-foreground">
                            Showing {notifications.from || 0} to {notifications.to || 0} of {notifications.total || 0} notifications
                        </p>

                        <div className="flex items-center gap-1">
                            {notifications.links.map((link, idx) => (
                                <Link
                                    key={idx}
                                    href={link.url || '#'}
                                    preserveScroll
                                    dangerouslySetInnerHTML={{ __html: link.label }}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                                        link.active
                                            ? 'bg-primary text-white'
                                            : !link.url
                                            ? 'opacity-40 pointer-events-none text-muted-foreground'
                                            : 'bg-card border border-border/80 hover:bg-accent text-foreground'
                                    }`}
                                />
                            ))}
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
