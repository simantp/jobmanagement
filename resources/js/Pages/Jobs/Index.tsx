import React, { useState, useMemo } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { JobTicket, PaginatedData, PageProps, User, JobPriority, JobStatus, Team, WorkflowStage } from '@/types';
import { JobCard } from '@/Components/JobCard';
import { CreateJobModal } from '@/Components/CreateJobModal';
import { StatusBadge, PriorityBadge } from '@/Components/ui/badge';
import { Avatar, AvatarFallback } from '@/Components/ui/avatar';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import {
    Search,
    Filter,
    Plus,
    Briefcase,
    List,
    LayoutGrid,
    Columns3,
    ArrowUpDown,
    CheckCircle2,
    Clock,
    AlertCircle,
    Sparkles,
    Calendar,
    MapPin,
    Wrench,
    ArrowRight,
    ArrowUpRight,
    Archive,
    RotateCcw,
    X,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatDate } from '@/lib/utils';

interface JobsIndexProps {
    jobs: PaginatedData<JobTicket>;
    filters: {
        search?: string;
        status?: string;
        priority?: string;
        stage_id?: string;
        team_id?: string;
        days_filter?: string;
        sort_by?: string;
        sort_dir?: string;
        assigned_to?: string;
        archived?: string;
        tab?: string;
    };
    scope: string;
    currentTab?: string;
    activeJobsCount?: number;
    completedJobsCount?: number;
    archivedJobsCount?: number;
    staffMembers: User[];
    workflowStages?: WorkflowStage[];
    teams?: Team[];
}

export default function Index({
    jobs,
    filters,
    scope,
    currentTab,
    activeJobsCount,
    completedJobsCount,
    archivedJobsCount,
    staffMembers,
    workflowStages = [],
    teams = [],
}: JobsIndexProps) {
    const { auth } = usePage<PageProps>().props;
    const user = auth.user;

    const [search, setSearch] = useState(filters.search || '');
    const [viewMode, setViewMode] = useState<'list' | 'grid' | 'kanban'>('list');

    const activeTab = currentTab || (
        filters.tab === 'completed' || filters.status === 'completed'
            ? 'completed'
            : filters.tab === 'archived' || filters.archived === '1' || filters.archived === 'true' || filters.archived === 'archived'
            ? 'archived'
            : 'active'
    );
    const isArchived = activeTab === 'archived';

    const handleTabChange = (newTab: 'active' | 'completed' | 'archived') => {
        router.get(
            route('jobs.index'),
            {
                ...filters,
                tab: newTab,
                archived: newTab === 'archived' ? '1' : undefined,
                status: undefined,
                stage_id: undefined,
                scope,
            },
            { preserveState: true }
        );
    };

    const currentFilteredStage = useMemo(() => {
        if (!filters.stage_id || filters.stage_id === 'all') return null;
        return workflowStages.find((s) => String(s.id) === String(filters.stage_id)) || null;
    }, [filters.stage_id, workflowStages]);

    const handleArchiveToggle = (archivedState: boolean) => {
        handleTabChange(archivedState ? 'archived' : 'active');
    };

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(
            route('jobs.index'),
            {
                ...filters,
                search: search || undefined,
                scope,
            },
            { preserveState: true }
        );
    };

    const handleFilterChange = (key: string, value: string) => {
        router.get(
            route('jobs.index'),
            {
                ...filters,
                [key]: value === 'all' ? undefined : value,
                scope,
            },
            { preserveState: true }
        );
    };

    const handleScopeChange = (newScope: string) => {
        router.get(
            route('jobs.index'),
            {
                ...filters,
                scope: newScope,
            },
            { preserveState: true }
        );
    };

    const handlePriorityDropdown = (value: string) => {
        if (value === 'sort_desc') {
            router.get(route('jobs.index'), { ...filters, priority: undefined, sort_by: 'priority', sort_dir: 'desc', scope }, { preserveState: true });
        } else if (value === 'sort_asc') {
            router.get(route('jobs.index'), { ...filters, priority: undefined, sort_by: 'priority', sort_dir: 'asc', scope }, { preserveState: true });
        } else if (value === 'all') {
            router.get(route('jobs.index'), { ...filters, priority: undefined, sort_by: filters.sort_by === 'priority' ? undefined : filters.sort_by, scope }, { preserveState: true });
        } else {
            router.get(route('jobs.index'), { ...filters, priority: value, sort_by: 'priority', sort_dir: 'desc', scope }, { preserveState: true });
        }
    };

    const handleStageDropdown = (value: string) => {
        if (value === 'sort_asc') {
            router.get(route('jobs.index'), { ...filters, stage_id: undefined, sort_by: 'stage', sort_dir: 'asc', scope }, { preserveState: true });
        } else if (value === 'sort_desc') {
            router.get(route('jobs.index'), { ...filters, stage_id: undefined, sort_by: 'stage', sort_dir: 'desc', scope }, { preserveState: true });
        } else if (value === 'all') {
            router.get(route('jobs.index'), { ...filters, stage_id: undefined, sort_by: filters.sort_by === 'stage' ? undefined : filters.sort_by, scope }, { preserveState: true });
        } else {
            router.get(route('jobs.index'), { ...filters, stage_id: value, sort_by: 'stage', sort_dir: 'asc', scope }, { preserveState: true });
        }
    };

    const handleDaysDropdown = (value: string) => {
        if (value === 'created_desc') {
            router.get(route('jobs.index'), { ...filters, days_filter: undefined, sort_by: 'created_at', sort_dir: 'desc', scope }, { preserveState: true });
        } else if (value === 'created_asc') {
            router.get(route('jobs.index'), { ...filters, days_filter: undefined, sort_by: 'created_at', sort_dir: 'asc', scope }, { preserveState: true });
        } else {
            router.get(route('jobs.index'), { ...filters, days_filter: value, sort_by: 'created_at', sort_dir: 'desc', scope }, { preserveState: true });
        }
    };

    const handleClientTitleSort = (value: string) => {
        if (value === 'client_asc') {
            router.get(route('jobs.index'), { ...filters, sort_by: 'client_name', sort_dir: 'asc', scope }, { preserveState: true });
        } else if (value === 'client_desc') {
            router.get(route('jobs.index'), { ...filters, sort_by: 'client_name', sort_dir: 'desc', scope }, { preserveState: true });
        } else if (value === 'title_asc') {
            router.get(route('jobs.index'), { ...filters, sort_by: 'title', sort_dir: 'asc', scope }, { preserveState: true });
        } else if (value === 'title_desc') {
            router.get(route('jobs.index'), { ...filters, sort_by: 'title', sort_dir: 'desc', scope }, { preserveState: true });
        } else {
            router.get(route('jobs.index'), { ...filters, sort_by: undefined, sort_dir: undefined, scope }, { preserveState: true });
        }
    };

    const hasActiveFilters = Boolean(
        filters.search ||
        (filters.priority && filters.priority !== 'all') ||
        (filters.stage_id && filters.stage_id !== 'all') ||
        (filters.days_filter && filters.days_filter !== 'all') ||
        filters.sort_by
    );

    const getDaysCreated = (dateStr?: string | null) => {
        if (!dateStr) return 'Today';
        const created = new Date(dateStr);
        const now = new Date();
        const diffTime = Math.max(0, now.getTime() - created.getTime());
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays === 0) return 'Today';
        if (diffDays === 1) return '1 day';
        return `${diffDays} days`;
    };

    // Kanban columns grouping
    const kanbanColumns: { status: JobStatus; title: string; color: string }[] = [
        { status: 'pending', title: 'Pending Dispatch', color: 'border-amber-500/40' },
        { status: 'in_progress', title: 'In Progress', color: 'border-blue-500/40' },
        { status: 'on_hold', title: 'On Hold', color: 'border-orange-500/40' },
        { status: 'completed', title: 'Completed', color: 'border-emerald-500/40' },
    ];

    return (
        <AppLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground">
                                Jobs
                            </h1>
                            {/* Active vs Job Completed vs Archived Tabs */}
                            <div className="flex items-center p-1 rounded-xl bg-secondary border border-border text-xs font-semibold">
                                <button
                                    onClick={() => handleTabChange('active')}
                                    className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
                                        activeTab === 'active'
                                            ? 'bg-card text-foreground shadow-sm font-bold'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    <span>Active</span>
                                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary">
                                        {activeJobsCount ?? (activeTab === 'active' ? jobs.total : 0)}
                                    </span>
                                </button>
                                <button
                                    onClick={() => handleTabChange('completed')}
                                    className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
                                        activeTab === 'completed'
                                            ? 'bg-card text-emerald-600 dark:text-emerald-400 shadow-sm font-bold'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                    <span>Job Completed</span>
                                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold">
                                        {completedJobsCount ?? (activeTab === 'completed' ? jobs.total : 0)}
                                    </span>
                                </button>
                                <button
                                    onClick={() => handleTabChange('archived')}
                                    className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
                                        activeTab === 'archived'
                                            ? 'bg-card text-amber-600 dark:text-amber-400 shadow-sm font-bold'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    <Archive className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                                    <span>Archived</span>
                                    {archivedJobsCount !== undefined && archivedJobsCount > 0 && (
                                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold">
                                            {archivedJobsCount}
                                        </span>
                                    )}
                                </button>
                            </div>
                        </div>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                            {activeTab === 'archived'
                                ? 'Archived work orders safely stored with full history, materials, and photos preserved.'
                                : activeTab === 'completed'
                                ? 'Finished and delivered work orders with completed sign-offs.'
                                : 'Manage active work orders, track job progression, and field dispatch.'}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        {/* Scope Toggle for Admin and Staff */}
                        <div className="flex items-center p-1 rounded-xl bg-secondary border border-border text-xs font-semibold">
                            <button
                                onClick={() => handleScopeChange('mine')}
                                className={`px-3 py-1.5 rounded-lg transition-colors ${
                                    scope === 'mine' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                                }`}
                            >
                                My Jobs
                            </button>
                            <button
                                onClick={() => handleScopeChange('all')}
                                className={`px-3 py-1.5 rounded-lg transition-colors ${
                                    scope === 'all' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                                }`}
                            >
                                All Jobs
                            </button>
                        </div>

                        {/* View Switcher (List is default!) */}
                        <div className="flex items-center p-1 rounded-xl bg-secondary border border-border">
                            <button
                                onClick={() => setViewMode('list')}
                                className={`p-1.5 rounded-lg transition-colors ${
                                    viewMode === 'list' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                                }`}
                                title="Table View"
                            >
                                <List className="h-4 w-4" />
                            </button>
                            <button
                                onClick={() => setViewMode('grid')}
                                className={`p-1.5 rounded-lg transition-colors ${
                                    viewMode === 'grid' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                                }`}
                                title="Grid View"
                            >
                                <LayoutGrid className="h-4 w-4" />
                            </button>
                            <button
                                onClick={() => setViewMode('kanban')}
                                className={`p-1.5 rounded-lg transition-colors ${
                                    viewMode === 'kanban' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                                }`}
                                title="Kanban Board View"
                            >
                                <Columns3 className="h-4 w-4" />
                            </button>
                        </div>

                        {/* Both Admin and Staff can immediately create a lead/job */}
                        <CreateJobModal staffMembers={staffMembers} teams={teams} />
                    </div>
                </div>
            }
        >
            <Head title="Jobs | HS Creations" />

            <div className="space-y-5">
                {/* Archived Banner Notice */}
                {isArchived && (
                    <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
                        <div className="flex items-center gap-2.5">
                            <Archive className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span>
                                You are viewing <strong>Archived Jobs</strong>. All work orders, materials, notes, and photos remain intact. Click "Restore" to unarchive any ticket.
                            </span>
                        </div>
                        <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs border-amber-500/40 text-amber-800 dark:text-amber-300 shrink-0"
                            onClick={() => handleTabChange('active')}
                        >
                            Back to Active Jobs
                        </Button>
                    </div>
                )}

                {/* Completed Jobs Banner Notice */}
                {activeTab === 'completed' && (
                    <div className="p-3.5 sm:p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-3 text-xs sm:text-sm text-emerald-900 dark:text-emerald-200">
                        <div className="flex items-center gap-2.5">
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span>
                                You are viewing <strong>Completed Jobs</strong>. All finalized, delivered, and signed-off job orders are safely stored here.
                            </span>
                        </div>
                        <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs border-emerald-500/40 text-emerald-800 dark:text-emerald-300 shrink-0"
                            onClick={() => handleTabChange('active')}
                        >
                            Back to Active Jobs
                        </Button>
                    </div>
                )}

                {/* Search & Filter Toolbar */}
                <div className="p-3 sm:p-4 rounded-2xl border border-border/80 bg-card/60 backdrop-blur-md shadow-sm space-y-3">
                    <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
                        {/* Search Bar */}
                        <form onSubmit={handleSearch} className="flex-1 relative">
                            <Search className="absolute left-3 top-3 sm:top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                type="text"
                                placeholder="Search by job #, title, client name, contact person, or address..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="pl-9 h-11 sm:h-10 text-base sm:text-sm bg-background rounded-xl"
                            />
                        </form>

                        {hasActiveFilters && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                    setSearch('');
                                    router.get(route('jobs.index'), { scope });
                                }}
                                className="h-11 sm:h-10 text-xs text-muted-foreground hover:text-foreground shrink-0"
                            >
                                Reset Filters & Sort
                            </Button>
                        )}
                    </div>
                </div>

                {/* Active Stage Filter Banner */}
                {currentFilteredStage && (
                    <div className="flex items-center justify-between p-3.5 px-4 rounded-2xl bg-primary/10 border border-primary/30 text-xs text-foreground">
                        <div className="flex items-center gap-2.5">
                            <span
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: currentFilteredStage.color || '#22396F' }}
                            />
                            <span>
                                Filtered by Workflow Stage: <strong className="font-extrabold text-foreground">{currentFilteredStage.name}</strong> ({jobs.total} {jobs.total === 1 ? 'job' : 'jobs'})
                            </span>
                        </div>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleStageDropdown('all')}
                            className="h-7 text-xs font-bold text-primary hover:text-primary hover:bg-primary/10 gap-1 px-2 cursor-pointer"
                        >
                            <X className="h-3.5 w-3.5" />
                            <span>Clear Filter</span>
                        </Button>
                    </div>
                )}

                {/* Main Content: Table vs Grid vs Kanban */}
                {jobs.data.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border p-12 sm:p-16 text-center bg-card/30">
                        <div className="h-14 w-14 rounded-2xl bg-secondary mx-auto flex items-center justify-center text-muted-foreground mb-4">
                            <Briefcase className="h-7 w-7" />
                        </div>
                        <h3 className="text-base font-bold text-foreground">
                            {activeTab === 'completed'
                                ? 'No completed jobs found'
                                : activeTab === 'archived'
                                ? 'No archived jobs found'
                                : 'No active jobs found'}
                        </h3>
                        <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                            {activeTab === 'completed'
                                ? 'Work orders finalized and moved to the Job Completed stage will appear here.'
                                : activeTab === 'archived'
                                ? 'Jobs archived in the system will appear here.'
                                : 'No work orders match your current filters. Create a new job using the button above.'}
                        </p>
                        <div className="mt-5">
                            <CreateJobModal staffMembers={staffMembers} />
                        </div>
                    </div>
                ) : viewMode === 'list' ? (
                    /* Default Table View with Interactive Dropdown Headers */
                    <div className="rounded-2xl border border-border/80 bg-card shadow-sm overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse min-w-[760px]">
                                <thead>
                                    <tr className="border-b border-border/80 bg-muted/40 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                                        {/* Job & Client Dropdown Header */}
                                        <th className="py-2.5 px-3 sm:px-5">
                                            <select
                                                value={
                                                    filters.sort_by === 'client_name' && filters.sort_dir === 'asc'
                                                        ? 'client_asc'
                                                        : filters.sort_by === 'client_name' && filters.sort_dir === 'desc'
                                                        ? 'client_desc'
                                                        : filters.sort_by === 'title' && filters.sort_dir === 'asc'
                                                        ? 'title_asc'
                                                        : filters.sort_by === 'title' && filters.sort_dir === 'desc'
                                                        ? 'title_desc'
                                                        : 'default'
                                                }
                                                onChange={(e) => handleClientTitleSort(e.target.value)}
                                                className="h-8 text-[11px] font-bold uppercase tracking-wider bg-background/90 hover:bg-background border border-border/80 rounded-lg pl-2 pr-7 text-foreground focus:outline-none focus:ring-2 focus:ring-primary shadow-xs cursor-pointer"
                                            >
                                                <option value="default">Job & Client ▾</option>
                                                <option value="client_asc">Sort: Client (A → Z)</option>
                                                <option value="client_desc">Sort: Client (Z → A)</option>
                                                <option value="title_asc">Sort: Title (A → Z)</option>
                                                <option value="title_desc">Sort: Title (Z → A)</option>
                                            </select>
                                        </th>

                                        {/* Priority Dropdown Header */}
                                        <th className="py-2.5 px-3 sm:px-4 whitespace-nowrap">
                                            <select
                                                value={
                                                    filters.sort_by === 'priority'
                                                        ? `sort_${filters.sort_dir || 'desc'}`
                                                        : filters.priority || 'all'
                                                }
                                                onChange={(e) => handlePriorityDropdown(e.target.value)}
                                                className={`h-8 text-[11px] font-bold uppercase tracking-wider rounded-lg pl-2 pr-7 shadow-xs cursor-pointer border transition-colors focus:outline-none focus:ring-2 focus:ring-primary ${
                                                    filters.priority && filters.priority !== 'all'
                                                        ? 'bg-primary/10 border-primary text-primary font-black'
                                                        : 'bg-background/90 hover:bg-background border-border/80 text-foreground'
                                                }`}
                                            >
                                                <option value="all">Priority (All) ▾</option>
                                                <option value="urgent">🔥 Urgent Only</option>
                                                <option value="high">High Only</option>
                                                <option value="medium">Medium Only</option>
                                                <option value="low">Low Only</option>
                                                <option value="sort_desc">Sort: Highest First</option>
                                                <option value="sort_asc">Sort: Lowest First</option>
                                            </select>
                                        </th>

                                        {/* Workflow Stage Dropdown Header */}
                                        <th className="py-2.5 px-3 sm:px-4 whitespace-nowrap">
                                            <select
                                                value={
                                                    filters.sort_by === 'stage'
                                                        ? `sort_${filters.sort_dir || 'asc'}`
                                                        : filters.stage_id || 'all'
                                                }
                                                onChange={(e) => handleStageDropdown(e.target.value)}
                                                className={`h-8 text-[11px] font-bold uppercase tracking-wider rounded-lg pl-2 pr-7 shadow-xs cursor-pointer border transition-colors focus:outline-none focus:ring-2 focus:ring-primary max-w-[200px] ${
                                                    filters.stage_id && filters.stage_id !== 'all'
                                                        ? 'bg-primary/10 border-primary text-primary font-black'
                                                        : 'bg-background/90 hover:bg-background border-border/80 text-foreground'
                                                }`}
                                            >
                                                <option value="all">Workflow Stage (All) ▾</option>
                                                {workflowStages && workflowStages.length > 0 && (
                                                    <optgroup label="Filter by Stage">
                                                        {workflowStages.map((stage) => (
                                                            <option key={stage.id} value={stage.id}>
                                                                {stage.name}
                                                            </option>
                                                        ))}
                                                    </optgroup>
                                                )}
                                                <optgroup label="Sort Stages">
                                                    <option value="sort_asc">Sort: Pipeline Order</option>
                                                    <option value="sort_desc">Sort: Reverse Pipeline</option>
                                                </optgroup>
                                            </select>
                                        </th>

                                        {/* Days Created Dropdown Header */}
                                        <th className="py-2.5 px-3 sm:px-4 whitespace-nowrap">
                                            <select
                                                value={
                                                    filters.days_filter && filters.days_filter !== 'all'
                                                        ? filters.days_filter
                                                        : filters.sort_by === 'created_at' && filters.sort_dir === 'asc'
                                                        ? 'created_asc'
                                                        : 'created_desc'
                                                }
                                                onChange={(e) => handleDaysDropdown(e.target.value)}
                                                className={`h-8 text-[11px] font-bold uppercase tracking-wider rounded-lg pl-2 pr-7 shadow-xs cursor-pointer border transition-colors focus:outline-none focus:ring-2 focus:ring-primary ${
                                                    filters.days_filter && filters.days_filter !== 'all'
                                                        ? 'bg-primary/10 border-primary text-primary font-black'
                                                        : 'bg-background/90 hover:bg-background border-border/80 text-foreground'
                                                }`}
                                            >
                                                <option value="created_desc">Age (Newest First) ▾</option>
                                                <option value="created_asc">Age (Oldest First) ▾</option>
                                                <optgroup label="Filter by Age">
                                                    <option value="today">Today (≤ 24h)</option>
                                                    <option value="week">Past 7 Days</option>
                                                    <option value="month">Past 30 Days</option>
                                                </optgroup>
                                            </select>
                                        </th>

                                        {/* Actions */}
                                        <th className="py-2.5 px-3 sm:px-4 text-right whitespace-nowrap">
                                            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-2">
                                                Actions
                                            </span>
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60 text-xs sm:text-sm">
                                    {jobs.data.map((job) => {
                                        const daysCreated = getDaysCreated(job.created_at);

                                        return (
                                            <tr
                                                key={job.id}
                                                onClick={() => router.visit(route('jobs.show', job.id))}
                                                className="group cursor-pointer hover:bg-accent/40 transition-colors duration-150"
                                            >
                                                {/* Job & Client Info */}
                                                <td className="py-3.5 px-4 sm:px-5 align-middle">
                                                    <div className="flex items-start gap-3">
                                                        <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-accent text-accent-foreground flex items-center justify-center font-mono text-[11px] sm:text-xs font-bold shrink-0 border border-border/60 group-hover:border-primary/40 group-hover:text-primary transition-colors">
                                                            {job.job_number.replace('JOB-', '#')}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-2 font-bold text-sm text-foreground group-hover:text-primary transition-colors">
                                                                <span className="line-clamp-1">{job.title}</span>
                                                                {job.team && (
                                                                    <span
                                                                        className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white shadow-xs inline-flex items-center gap-1 shrink-0"
                                                                        style={{ backgroundColor: job.team.color || '#EA580C' }}
                                                                        title={`Assigned Team: ${job.team.name}`}
                                                                    >
                                                                        <span className="h-1.5 w-1.5 rounded-full bg-white" />
                                                                        <span>{job.team.name}</span>
                                                                    </span>
                                                                )}
                                                                {job.is_archived && (
                                                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 shrink-0">
                                                                        Archived
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground mt-0.5">
                                                                <span className="font-semibold text-foreground">{job.client_name}</span>
                                                                {job.service_type && (
                                                                    <span className="inline-flex items-center gap-1 font-medium text-[#C78F57] dark:text-[#D8A46E]">
                                                                        <Wrench className="h-3 w-3 shrink-0" />
                                                                        <span>{job.service_type}</span>
                                                                    </span>
                                                                )}
                                                                {job.location && (
                                                                    <a
                                                                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(job.location)}`}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        onClick={(e) => e.stopPropagation()}
                                                                        className="inline-flex items-center gap-1 hover:text-[#B54745] transition-colors max-w-[160px] truncate"
                                                                        title="Open in Maps"
                                                                    >
                                                                        <MapPin className="h-3 w-3 shrink-0 text-[#85ABAB]" />
                                                                        <span className="truncate">{job.location}</span>
                                                                    </a>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* Priority Column */}
                                                <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                                                    <PriorityBadge priority={job.priority} />
                                                </td>

                                                {/* Workflow Stage Column */}
                                                <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                                                    {job.current_stage ? (
                                                        <span
                                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold text-white shadow-xs"
                                                            style={{ backgroundColor: job.current_stage.color || '#EA580C' }}
                                                        >
                                                            <span className="h-1.5 w-1.5 rounded-full bg-white" />
                                                            {job.current_stage.name}
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-muted text-muted-foreground">
                                                            Pending Stage
                                                        </span>
                                                    )}
                                                </td>

                                                {/* Number of Days Created Column */}
                                                <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                                                    <div className="flex flex-col">
                                                        <span className="inline-flex items-center gap-1.5 font-bold text-xs text-foreground">
                                                            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                                                            {daysCreated}
                                                        </span>
                                                        <span className="text-[11px] text-muted-foreground pl-5">
                                                            {formatDate(job.created_at)}
                                                        </span>
                                                    </div>
                                                </td>

                                                {/* Actions */}
                                                <td className="py-3.5 px-4 align-middle text-right whitespace-nowrap">
                                                    <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                                                        {job.is_archived && user.role === 'admin' && (
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                className="h-8 px-2.5 text-xs font-semibold gap-1 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/10"
                                                                onClick={() => router.patch(route('jobs.restore', job.id))}
                                                                title="Unarchive / Restore Job"
                                                            >
                                                                <RotateCcw className="h-3.5 w-3.5" />
                                                                <span>Restore</span>
                                                            </Button>
                                                        )}
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            className="h-8 px-2.5 text-xs font-semibold gap-1 group-hover:bg-primary group-hover:text-primary-foreground transition-all"
                                                            onClick={() => router.visit(route('jobs.show', job.id))}
                                                        >
                                                            <span>View</span>
                                                            <ArrowRight className="h-3.5 w-3.5" />
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                ) : viewMode === 'grid' ? (
                    /* Grid Cards View */
                    <motion.div
                        layout
                        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
                    >
                        <AnimatePresence>
                            {jobs.data.map((job) => (
                                <JobCard key={job.id} job={job} canQuickUpdateStatus={true} />
                            ))}
                        </AnimatePresence>
                    </motion.div>
                ) : (
                    /* Kanban Board View */
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 items-start">
                        {kanbanColumns.map((col) => {
                            const colJobs = jobs.data.filter((j) => j.status === col.status);
                            return (
                                <div
                                    key={col.status}
                                    className="rounded-2xl border border-border/80 bg-secondary/30 p-4 space-y-4"
                                >
                                    <div className="flex items-center justify-between pb-2 border-b border-border/60">
                                        <div className="flex items-center gap-2">
                                            <span className={`h-2.5 w-2.5 rounded-full ${
                                                col.status === 'completed'
                                                    ? 'bg-emerald-500'
                                                    : col.status === 'in_progress'
                                                    ? 'bg-blue-500'
                                                    : col.status === 'on_hold'
                                                    ? 'bg-orange-500'
                                                    : 'bg-amber-500'
                                            }`} />
                                            <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                                                {col.title}
                                            </h3>
                                        </div>
                                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-card border border-border text-muted-foreground">
                                            {colJobs.length}
                                        </span>
                                    </div>

                                    <div className="space-y-3 min-h-[250px]">
                                        {colJobs.length === 0 ? (
                                            <div className="h-28 rounded-xl border border-dashed border-border/60 flex items-center justify-center text-xs text-muted-foreground">
                                                No tickets
                                            </div>
                                        ) : (
                                            colJobs.map((job) => (
                                                <JobCard
                                                    key={job.id}
                                                    job={job}
                                                    canQuickUpdateStatus={true}
                                                />
                                            ))
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* Pagination */}
                {jobs.links && jobs.links.length > 3 && (
                    <div className="flex items-center justify-center gap-1.5 pt-4">
                        {jobs.links.map((link, idx) => (
                            <Link
                                key={idx}
                                href={link.url || '#'}
                                preserveScroll
                                dangerouslySetInnerHTML={{ __html: link.label }}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                    link.active
                                        ? 'bg-primary text-primary-foreground shadow-sm'
                                        : link.url
                                        ? 'bg-card border border-border text-foreground hover:bg-accent'
                                        : 'text-muted-foreground/50 cursor-not-allowed'
                                }`}
                            />
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
