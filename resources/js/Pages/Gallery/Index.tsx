import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { JobAttachment, PaginatedData, PageProps, User } from '@/types';
import { PhotoLightbox } from '@/Components/PhotoLightbox';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { Avatar, AvatarFallback } from '@/Components/ui/avatar';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/Components/ui/dropdown-menu';
import {
    Search,
    Filter,
    Camera,
    Image as ImageIcon,
    ExternalLink,
    MoreVertical,
    Download,
    Copy,
    Check,
    X,
    Briefcase,
    Calendar,
    User as UserIcon,
    LayoutGrid,
    Grid3X3,
    ArrowUpDown,
    RotateCcw,
    Hash,
    Building2,
    MapPin,
    Sparkles,
    Maximize2,
    Eye,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatDate, formatTimeAgo } from '@/lib/utils';

interface GalleryJobOption {
    id: number;
    job_number: string;
    title: string;
    client_name: string;
    status: string;
}

interface GalleryStats {
    total_photos: number;
    total_jobs_with_photos: number;
    recent_today: number;
}

interface GalleryFilters {
    search?: string;
    job_id?: string | number;
    user_id?: string | number;
    date_range?: string;
    sort?: string;
}

interface GalleryIndexProps {
    photos: PaginatedData<JobAttachment>;
    stats: GalleryStats;
    jobs: GalleryJobOption[];
    uploaders: User[];
    filters: GalleryFilters;
}

export default function GalleryIndex({
    photos,
    stats,
    jobs,
    uploaders,
    filters,
}: GalleryIndexProps) {
    const { auth } = usePage<PageProps>().props;
    const currentUser = auth.user;

    const [search, setSearch] = useState(filters.search || '');
    const [jobId, setJobId] = useState(filters.job_id || '');
    const [userId, setUserId] = useState(filters.user_id || '');
    const [dateRange, setDateRange] = useState(filters.date_range || 'all');
    const [sort, setSort] = useState(filters.sort || 'newest');
    const [viewMode, setViewMode] = useState<'cards' | 'compact'>(() => {
        if (typeof window !== 'undefined') {
            const saved = localStorage.getItem('hs_gallery_view_mode');
            if (saved === 'cards' || saved === 'compact') {
                return saved;
            }
        }
        return 'compact';
    });

    const handleSetViewMode = (mode: 'cards' | 'compact') => {
        setViewMode(mode);
        if (typeof window !== 'undefined') {
            localStorage.setItem('hs_gallery_view_mode', mode);
        }
    };

    // Lightbox state with photo index navigation
    const [activePhotoIndex, setActivePhotoIndex] = useState<number | null>(null);
    const activePhoto = activePhotoIndex !== null ? photos.data[activePhotoIndex] : null;

    // Toast/Feedback for copy operations
    const [copiedId, setCopiedId] = useState<string | null>(null);

    // Context menu state for right-click on photos
    const [contextMenu, setContextMenu] = useState<{
        x: number;
        y: number;
        photo: JobAttachment;
    } | null>(null);

    const applyFilters = (overrides: Partial<GalleryFilters> = {}) => {
        const queryParams: Record<string, string> = {};

        const effectiveSearch = overrides.search !== undefined ? overrides.search : search;
        const effectiveJobId = overrides.job_id !== undefined ? overrides.job_id : jobId;
        const effectiveUserId = overrides.user_id !== undefined ? overrides.user_id : userId;
        const effectiveDateRange = overrides.date_range !== undefined ? overrides.date_range : dateRange;
        const effectiveSort = overrides.sort !== undefined ? overrides.sort : sort;

        if (effectiveSearch) queryParams.search = String(effectiveSearch);
        if (effectiveJobId) queryParams.job_id = String(effectiveJobId);
        if (effectiveUserId) queryParams.user_id = String(effectiveUserId);
        if (effectiveDateRange && effectiveDateRange !== 'all') queryParams.date_range = String(effectiveDateRange);
        if (effectiveSort && effectiveSort !== 'newest') queryParams.sort = String(effectiveSort);

        router.get(route('gallery.index'), queryParams, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        applyFilters({ search });
    };

    const handleClearFilters = () => {
        setSearch('');
        setJobId('');
        setUserId('');
        setDateRange('all');
        setSort('newest');
        router.get(route('gallery.index'), {}, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const isFilterActive = !!(search || jobId || userId || (dateRange && dateRange !== 'all') || (sort && sort !== 'newest'));

    const handleCopy = (text: string, label: string) => {
        navigator.clipboard.writeText(text);
        setCopiedId(label);
        setTimeout(() => setCopiedId(null), 2000);
    };

    // Close custom context menu on window click
    React.useEffect(() => {
        const handleClick = () => setContextMenu(null);
        window.addEventListener('click', handleClick);
        return () => window.removeEventListener('click', handleClick);
    }, []);

    const getJobUrl = (photo: JobAttachment) => {
        const job = photo.job_ticket;
        const isLead = job?.status === 'lead';
        return route(isLead ? 'leads.show' : 'jobs.show', photo.job_ticket_id) + `?focus_photo=${photo.id}#photo-${photo.id}`;
    };

    const getFormattedPhotoId = (photo: JobAttachment) => {
        return photo.photo_number || `${photo.job_ticket_id}.${photo.photo_index || 1}`;
    };

    return (
        <AppLayout>
            <Head title="Images" />

            <div className="space-y-6 max-w-7xl mx-auto">
                {/* Header Banner */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-2 border-b border-border/60">
                    <div>
                        <div className="flex items-center gap-2.5">
                            <div className="h-10 w-10 rounded-2xl bg-gradient-to-tr from-[#B91C1C] to-[#EA580C] text-white flex items-center justify-center shadow-md shadow-primary/20">
                                <Camera className="h-5 w-5" />
                            </div>
                            <div>
                                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
                                    <span>Images</span>
                                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 font-bold">
                                        All Jobs
                                    </span>
                                </h1>
                                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                                    Search, inspect on-site snapshots, and jump directly to associated job work orders.
                                </p>
                            </div>
                        </div>
                    </div>

                    {/* Stats Highlights */}
                    <div className="flex items-center gap-2 flex-wrap">
                        <div className="px-3 py-1.5 rounded-xl bg-card border border-border shadow-2xs flex items-center gap-2">
                            <ImageIcon className="h-4 w-4 text-primary" />
                            <div className="text-xs">
                                <span className="text-muted-foreground">Total Photos: </span>
                                <strong className="font-bold text-foreground">{stats.total_photos}</strong>
                            </div>
                        </div>
                        <div className="px-3 py-1.5 rounded-xl bg-card border border-border shadow-2xs flex items-center gap-2">
                            <Briefcase className="h-4 w-4 text-emerald-500" />
                            <div className="text-xs">
                                <span className="text-muted-foreground">Jobs with Photos: </span>
                                <strong className="font-bold text-foreground">{stats.total_jobs_with_photos}</strong>
                            </div>
                        </div>
                        {stats.recent_today > 0 && (
                            <div className="px-3 py-1.5 rounded-xl bg-card border border-border shadow-2xs flex items-center gap-2">
                                <Sparkles className="h-4 w-4 text-amber-500" />
                                <div className="text-xs">
                                    <span className="text-muted-foreground">Today: </span>
                                    <strong className="font-bold text-amber-600 dark:text-amber-400">+{stats.recent_today}</strong>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Filter and Control Bar */}
                <div className="p-4 rounded-2xl bg-card/80 border border-border/80 shadow-xs space-y-3">
                    <form onSubmit={handleSearchSubmit} className="flex flex-col md:flex-row gap-2.5">
                        <div className="relative flex-1">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search by Photo # (e.g. 1050.1), Job # (JOB-1050), Client, Caption, File..."
                                className="pl-9 pr-9 h-10 rounded-xl bg-background/80"
                            />
                            {search && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSearch('');
                                        applyFilters({ search: '' });
                                    }}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                >
                                    <X className="h-3.5 w-3.5" />
                                </button>
                            )}
                        </div>

                        <Button
                            type="submit"
                            className="h-10 px-5 rounded-xl font-bold bg-gradient-to-r from-[#B91C1C] to-[#EA580C] text-white hover:brightness-105 shadow-sm"
                        >
                            <Search className="h-4 w-4 mr-1.5" />
                            <span>Search</span>
                        </Button>
                    </form>

                    {/* Secondary Filters Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-border/40 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                            {/* Filter by Job */}
                            <select
                                value={jobId}
                                onChange={(e) => {
                                    setJobId(e.target.value);
                                    applyFilters({ job_id: e.target.value });
                                }}
                                className="h-9 px-3 rounded-xl border border-input bg-background text-xs font-medium focus:ring-1 focus:ring-primary outline-none"
                            >
                                <option value="">All Connected Jobs ({jobs.length})</option>
                                {jobs.map((j) => (
                                    <option key={j.id} value={j.id}>
                                        {j.job_number} — {j.client_name}
                                    </option>
                                ))}
                            </select>

                            {/* Filter by Date Range */}
                            <select
                                value={dateRange}
                                onChange={(e) => {
                                    setDateRange(e.target.value);
                                    applyFilters({ date_range: e.target.value });
                                }}
                                className="h-9 px-3 rounded-xl border border-input bg-background text-xs font-medium focus:ring-1 focus:ring-primary outline-none"
                            >
                                <option value="all">All Dates</option>
                                <option value="today">Uploaded Today</option>
                                <option value="week">This Week</option>
                                <option value="month">This Month</option>
                                <option value="year">This Year</option>
                            </select>

                            {/* Filter by Uploader */}
                            {uploaders.length > 0 && (
                                <select
                                    value={userId}
                                    onChange={(e) => {
                                        setUserId(e.target.value);
                                        applyFilters({ user_id: e.target.value });
                                    }}
                                    className="h-9 px-3 rounded-xl border border-input bg-background text-xs font-medium focus:ring-1 focus:ring-primary outline-none"
                                >
                                    <option value="">All Uploaders ({uploaders.length})</option>
                                    {uploaders.map((u) => (
                                        <option key={u.id} value={u.id}>
                                            {u.name}
                                        </option>
                                    ))}
                                </select>
                            )}

                            {/* Sort selector */}
                            <select
                                value={sort}
                                onChange={(e) => {
                                    setSort(e.target.value);
                                    applyFilters({ sort: e.target.value });
                                }}
                                className="h-9 px-3 rounded-xl border border-input bg-background text-xs font-medium focus:ring-1 focus:ring-primary outline-none"
                            >
                                <option value="newest">Newest First</option>
                                <option value="oldest">Oldest First</option>
                                <option value="photo_number_asc">Photo ID (Low → High)</option>
                                <option value="photo_number_desc">Photo ID (High → Low)</option>
                                <option value="job_number_asc">Job # (Ascending)</option>
                                <option value="job_number_desc">Job # (Descending)</option>
                            </select>

                            {isFilterActive && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleClearFilters}
                                    className="h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground gap-1"
                                >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    <span>Reset</span>
                                </Button>
                            )}
                        </div>

                        {/* Layout View Mode Toggle */}
                        <div className="flex items-center gap-1 bg-muted/60 p-1 rounded-xl border border-border/60">
                            <button
                                type="button"
                                onClick={() => handleSetViewMode('cards')}
                                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                                    viewMode === 'cards'
                                        ? 'bg-background text-foreground shadow-2xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                                title="Detailed Card Grid"
                            >
                                <LayoutGrid className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">Cards</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => handleSetViewMode('compact')}
                                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                                    viewMode === 'compact'
                                        ? 'bg-background text-foreground shadow-2xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                                title="Compact Photo Grid"
                            >
                                <Grid3X3 className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">Compact</span>
                            </button>
                        </div>
                    </div>
                </div>

                {/* Copied toast notification */}
                <AnimatePresence>
                    {copiedId && (
                        <motion.div
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            className="fixed top-4 right-4 z-50 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold shadow-lg flex items-center gap-2"
                        >
                            <Check className="h-4 w-4" />
                            <span>Copied: {copiedId}</span>
                        </motion.div>
                    )}
                </AnimatePresence>

                {/* Photos Grid */}
                {photos.data.length === 0 ? (
                    <div className="py-16 text-center rounded-2xl border border-dashed border-border bg-card/40 space-y-3">
                        <div className="h-12 w-12 rounded-full bg-muted/80 text-muted-foreground mx-auto flex items-center justify-center">
                            <ImageIcon className="h-6 w-6" />
                        </div>
                        <h3 className="font-bold text-base text-foreground">No photos found</h3>
                        <p className="text-xs text-muted-foreground max-w-sm mx-auto">
                            {isFilterActive
                                ? 'No photos match your current search and filter criteria. Try resetting filters.'
                                : 'No photos have been uploaded to jobs or site updates yet.'}
                        </p>
                        {isFilterActive && (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={handleClearFilters}
                                className="mt-2 text-xs font-bold gap-1.5"
                            >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span>Reset All Filters</span>
                            </Button>
                        )}
                    </div>
                ) : viewMode === 'cards' ? (
                    /* Detailed Cards Layout */
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {photos.data.map((photo, index) => {
                            const photoNum = getFormattedPhotoId(photo);
                            const job = photo.job_ticket;
                            const jobUrl = getJobUrl(photo);

                            return (
                                <motion.div
                                    key={photo.id}
                                    layout
                                    initial={{ opacity: 0, scale: 0.98 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    transition={{ duration: 0.15 }}
                                    onContextMenu={(e) => {
                                        e.preventDefault();
                                        setContextMenu({
                                            x: e.clientX,
                                            y: e.clientY,
                                            photo,
                                        });
                                    }}
                                    className="group rounded-2xl bg-card border border-border hover:border-primary/50 shadow-xs hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col"
                                >
                                    {/* Image Container with Badges */}
                                    <div
                                        onClick={() => setActivePhotoIndex(index)}
                                        className="relative aspect-4/3 w-full bg-neutral-950 overflow-hidden cursor-pointer"
                                    >
                                        <img
                                            src={photo.url}
                                            alt={photo.caption || photo.file_name}
                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                        />

                                        {/* Top-Left: Photo Identifier Pill (e.g. 1050.1) */}
                                        <div className="absolute top-2.5 left-2.5 z-10">
                                            <span
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleCopy(photoNum, `Photo ID #${photoNum}`);
                                                }}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/85 backdrop-blur-md text-white font-mono text-xs font-black shadow-md border border-white/10 hover:border-primary/50 cursor-pointer transition-colors"
                                                title="Click to copy Photo ID"
                                            >
                                                <Hash className="h-3 w-3 text-orange-400" />
                                                <span>{photoNum}</span>
                                            </span>
                                        </div>

                                        {/* Top-Right: Job Number Badge Link */}
                                        {job && (
                                            <div className="absolute top-2.5 right-2.5 z-10">
                                                <Link
                                                    href={jobUrl}
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/85 backdrop-blur-md text-white font-mono text-[11px] font-bold shadow-md border border-white/10 hover:bg-primary transition-colors"
                                                    title={`Go to Job #${job.job_number}`}
                                                >
                                                    <Briefcase className="h-3 w-3 text-primary-foreground" />
                                                    <span>{job.job_number}</span>
                                                </Link>
                                            </div>
                                        )}

                                        {/* Hover Quick Actions Overlay */}
                                        <div
                                            onClick={() => setActivePhotoIndex(index)}
                                            className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-3 cursor-pointer"
                                        >
                                            <div className="flex-1 flex items-center justify-center pointer-events-none">
                                                <div className="h-10 w-10 rounded-full bg-black/60 backdrop-blur-md text-white flex items-center justify-center shadow-lg border border-white/20 transform scale-90 group-hover:scale-100 transition-transform">
                                                    <Maximize2 className="h-5 w-5" />
                                                </div>
                                            </div>
                                            <div className="flex items-end justify-between w-full" onClick={(e) => e.stopPropagation()}>
                                                <Link
                                                    href={jobUrl}
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#B91C1C] to-[#EA580C] text-white text-xs font-bold shadow-lg hover:brightness-110 transition-transform active:scale-95"
                                                    title="Show this photo directly inside the job work order (WhatsApp-style Show in conversation)"
                                                >
                                                    <ExternalLink className="h-3.5 w-3.5" />
                                                    <span>Show in Job</span>
                                                </Link>

                                            <div className="flex items-center gap-1">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <button
                                                            type="button"
                                                            onClick={(e) => e.stopPropagation()}
                                                            className="h-8 w-8 rounded-lg bg-black/70 hover:bg-black/90 text-white flex items-center justify-center backdrop-blur-md transition-colors"
                                                            title="More Options"
                                                        >
                                                            <MoreVertical className="h-4 w-4" />
                                                        </button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end" className="w-48">
                                                        <DropdownMenuItem asChild>
                                                            <Link href={jobUrl} className="flex items-center gap-2 cursor-pointer font-medium">
                                                                <ExternalLink className="h-4 w-4 text-primary" />
                                                                <span>Show in Job</span>
                                                            </Link>
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            onClick={() => setActivePhotoIndex(index)}
                                                            className="flex items-center gap-2 cursor-pointer"
                                                        >
                                                            <ImageIcon className="h-4 w-4" />
                                                            <span>Full Preview</span>
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            onClick={() => handleCopy(photoNum, `Photo #${photoNum}`)}
                                                            className="flex items-center gap-2 cursor-pointer"
                                                        >
                                                            <Copy className="h-4 w-4" />
                                                            <span>Copy Photo ID</span>
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            onClick={() => handleCopy(window.location.origin + jobUrl, `Job Link`)}
                                                            className="flex items-center gap-2 cursor-pointer"
                                                        >
                                                            <Briefcase className="h-4 w-4" />
                                                            <span>Copy Job Link</span>
                                                        </DropdownMenuItem>
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem asChild>
                                                            <a
                                                                href={photo.url}
                                                                download={`${photoNum}-${photo.file_name}`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="flex items-center gap-2 cursor-pointer"
                                                            >
                                                                <Download className="h-4 w-4" />
                                                                <span>Download Photo</span>
                                                            </a>
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </div>
                                        </div>
                                    </div>
                                    </div>

                                    {/* Card Content & Job Metadata */}
                                    <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2.5">
                                        <div className="space-y-1">
                                            {job && (
                                                <div className="flex items-center justify-between gap-1 text-xs">
                                                    <span className="font-bold text-foreground truncate" title={job.client_name}>
                                                        {job.client_name}
                                                    </span>
                                                    {job.current_stage && (
                                                        <span
                                                            className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white shrink-0 truncate max-w-[120px]"
                                                            style={{ backgroundColor: job.current_stage.color || '#EA580C' }}
                                                        >
                                                            {job.current_stage.name}
                                                        </span>
                                                    )}
                                                </div>
                                            )}

                                            <p className="text-xs text-muted-foreground line-clamp-1" title={job?.title}>
                                                {job?.title || photo.file_name}
                                            </p>

                                            {photo.caption && (
                                                <p className="text-[11px] text-foreground/80 italic line-clamp-2 pt-0.5" title={photo.caption}>
                                                    "{photo.caption}"
                                                </p>
                                            )}
                                        </div>

                                        {/* Footer: Uploader & Timestamp */}
                                        <div className="pt-2 border-t border-border/40 flex items-center justify-between text-[11px] text-muted-foreground">
                                            <span className="truncate flex items-center gap-1">
                                                <UserIcon className="h-3 w-3 text-primary/70 shrink-0" />
                                                <span className="truncate">{photo.user?.name || 'Staff'}</span>
                                            </span>
                                            <span className="shrink-0 font-medium">
                                                {formatTimeAgo(photo.created_at)}
                                            </span>
                                        </div>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>
                ) : (
                    /* Compact High-Density Grid */
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                        {photos.data.map((photo, index) => {
                            const photoNum = getFormattedPhotoId(photo);
                            const job = photo.job_ticket;
                            const jobUrl = getJobUrl(photo);

                            return (
                                <div
                                    key={photo.id}
                                    onClick={() => setActivePhotoIndex(index)}
                                    onContextMenu={(e) => {
                                        e.preventDefault();
                                        setContextMenu({
                                            x: e.clientX,
                                            y: e.clientY,
                                            photo,
                                        });
                                    }}
                                    className="group relative aspect-square rounded-xl bg-card border border-border overflow-hidden cursor-pointer shadow-2xs hover:border-primary transition-all"
                                >
                                    <img
                                        src={photo.url}
                                        alt={photo.caption || photo.file_name}
                                        className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300 pointer-events-none"
                                    />

                                    {/* Photo ID badge */}
                                    <div className="absolute top-1.5 left-1.5 z-10">
                                        <span
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleCopy(photoNum, `Photo ID #${photoNum}`);
                                            }}
                                            className="px-1.5 py-0.5 rounded bg-black/85 backdrop-blur-sm text-white font-mono text-[10px] font-black shadow-xs cursor-pointer hover:border-primary/50"
                                            title="Click to copy Photo ID"
                                        >
                                            #{photoNum}
                                        </span>
                                    </div>

                                    {/* Job # badge */}
                                    {job && (
                                        <div className="absolute top-1.5 right-1.5 z-10">
                                            <Link
                                                href={jobUrl}
                                                onClick={(e) => e.stopPropagation()}
                                                className="px-1.5 py-0.5 rounded bg-black/85 backdrop-blur-sm text-neutral-300 font-mono text-[9px] font-bold hover:text-white hover:bg-primary transition-colors"
                                                title={`Go to Job #${job.job_number}`}
                                            >
                                                {job.job_number}
                                            </Link>
                                        </div>
                                    )}

                                    {/* Hover overlay with preview icon and quick Show in Job button */}
                                    <div
                                        onClick={() => setActivePhotoIndex(index)}
                                        className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-2 gap-1 cursor-pointer"
                                    >
                                        <div className="flex-1 flex items-center justify-center pointer-events-none">
                                            <span className="p-1.5 rounded-full bg-black/50 text-white/95 backdrop-blur-xs border border-white/20 shadow-xs">
                                                <Maximize2 className="h-4 w-4" />
                                            </span>
                                        </div>
                                        <div className="space-y-1" onClick={(e) => e.stopPropagation()}>
                                            <p className="text-[10px] text-white font-bold truncate">
                                                {job?.client_name || photo.file_name}
                                            </p>
                                            <Link
                                                href={jobUrl}
                                                onClick={(e) => e.stopPropagation()}
                                                className="block w-full py-1 text-center rounded-lg bg-gradient-to-r from-[#B91C1C] to-[#EA580C] text-white text-[10px] font-bold hover:brightness-110"
                                            >
                                                Show in Job
                                            </Link>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Pagination Controls */}
                {photos.links && photos.links.length > 3 && (
                    <div className="flex items-center justify-center gap-1.5 pt-4">
                        {photos.links.map((link, idx) => (
                            <Link
                                key={idx}
                                href={link.url || '#'}
                                preserveScroll
                                preserveState
                                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                                    link.active
                                        ? 'bg-primary text-primary-foreground'
                                        : link.url
                                        ? 'bg-card border border-border hover:bg-accent text-foreground'
                                        : 'text-muted-foreground pointer-events-none opacity-40'
                                }`}
                                dangerouslySetInnerHTML={{ __html: link.label }}
                            />
                        ))}
                    </div>
                )}
            </div>

            {/* Custom Right-Click Context Menu */}
            {contextMenu && (
                <div
                    style={{ top: `${contextMenu.y}px`, left: `${contextMenu.x}px` }}
                    className="fixed z-50 min-w-[200px] rounded-xl bg-neutral-900 border border-neutral-800 text-white shadow-2xl p-1.5 text-xs space-y-1 animate-in fade-in-50 zoom-in-95 duration-100"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="px-2.5 py-1 text-[11px] text-neutral-400 border-b border-neutral-800 flex items-center justify-between">
                        <span className="font-mono font-bold text-orange-400">
                            #{getFormattedPhotoId(contextMenu.photo)}
                        </span>
                        {contextMenu.photo.job_ticket && (
                            <span className="font-mono text-neutral-400">
                                {contextMenu.photo.job_ticket.job_number}
                            </span>
                        )}
                    </div>

                    <Link
                        href={getJobUrl(contextMenu.photo)}
                        onClick={() => setContextMenu(null)}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-white hover:bg-primary font-bold transition-colors text-left"
                    >
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>Show in Job (WhatsApp-style)</span>
                    </Link>

                    <button
                        type="button"
                        onClick={() => {
                            const idx = photos.data.findIndex((p) => p.id === contextMenu.photo.id);
                            if (idx !== -1) setActivePhotoIndex(idx);
                            setContextMenu(null);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-neutral-200 hover:bg-neutral-800 transition-colors text-left"
                    >
                        <ImageIcon className="h-3.5 w-3.5" />
                        <span>Full Screen Preview</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            handleCopy(getFormattedPhotoId(contextMenu.photo), `Photo ID #${getFormattedPhotoId(contextMenu.photo)}`);
                            setContextMenu(null);
                        }}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-neutral-200 hover:bg-neutral-800 transition-colors text-left"
                    >
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Photo ID (#{getFormattedPhotoId(contextMenu.photo)})</span>
                    </button>

                    <a
                        href={contextMenu.photo.url}
                        download={`${getFormattedPhotoId(contextMenu.photo)}-${contextMenu.photo.file_name}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setContextMenu(null)}
                        className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-neutral-200 hover:bg-neutral-800 transition-colors text-left"
                    >
                        <Download className="h-3.5 w-3.5" />
                        <span>Download Photo</span>
                    </a>
                </div>
            )}

            {/* Photo Lightbox with Next/Previous Navigation */}
            <PhotoLightbox
                attachment={activePhoto}
                open={activePhoto !== null}
                onClose={() => setActivePhotoIndex(null)}
                hasPrev={activePhotoIndex !== null && activePhotoIndex > 0}
                hasNext={activePhotoIndex !== null && activePhotoIndex < photos.data.length - 1}
                onPrev={() => {
                    if (activePhotoIndex !== null && activePhotoIndex > 0) {
                        setActivePhotoIndex(activePhotoIndex - 1);
                    }
                }}
                onNext={() => {
                    if (activePhotoIndex !== null && activePhotoIndex < photos.data.length - 1) {
                        setActivePhotoIndex(activePhotoIndex + 1);
                    }
                }}
            />
        </AppLayout>
    );
}
