import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { JobTicket, PaginatedData, PageProps, User, JobPriority, WorkflowStage } from '@/types';
import { PriorityBadge } from '@/Components/ui/badge';
import { CreateJobModal } from '@/Components/CreateJobModal';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import {
    Search,
    Plus,
    Sparkles,
    Phone,
    MapPin,
    Wrench,
    Clock,
    Camera,
    ArrowRight,
    Archive,
    RotateCcw,
} from 'lucide-react';
import { formatDate } from '@/lib/utils';

interface LeadsIndexProps {
    leads: PaginatedData<JobTicket>;
    filters: {
        search?: string;
        priority?: string;
        stage_id?: string;
        days_filter?: string;
        sort_by?: string;
        sort_dir?: string;
        archived?: string;
    };
    scope: string;
    leadsCount?: number;
    activeLeadsCount?: number;
    archivedLeadsCount?: number;
    staffMembers: User[];
    workflowStages?: WorkflowStage[];
}

export default function LeadsIndex({
    leads,
    filters,
    scope,
    leadsCount,
    activeLeadsCount,
    archivedLeadsCount,
    staffMembers,
    workflowStages = [],
}: LeadsIndexProps) {
    const { auth } = usePage<PageProps>().props;
    const currentUser = auth.user;

    const [search, setSearch] = useState(filters.search || '');

    const isArchived = filters.archived === '1' || filters.archived === 'true' || filters.archived === 'archived';

    const handleArchiveToggle = (archivedState: boolean) => {
        router.get(
            route('leads.index'),
            {
                ...filters,
                archived: archivedState ? '1' : undefined,
                scope,
            },
            { preserveState: true }
        );
    };

    const handleSearch = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(
            route('leads.index'),
            {
                ...filters,
                search: search || undefined,
                scope,
            },
            { preserveState: true }
        );
    };

    const handleScopeChange = (newScope: string) => {
        router.get(
            route('leads.index'),
            {
                ...filters,
                scope: newScope,
            },
            { preserveState: true }
        );
    };

    const handlePriorityDropdown = (value: string) => {
        if (value === 'sort_desc') {
            router.get(route('leads.index'), { ...filters, priority: undefined, sort_by: 'priority', sort_dir: 'desc', scope }, { preserveState: true });
        } else if (value === 'sort_asc') {
            router.get(route('leads.index'), { ...filters, priority: undefined, sort_by: 'priority', sort_dir: 'asc', scope }, { preserveState: true });
        } else if (value === 'all') {
            router.get(route('leads.index'), { ...filters, priority: undefined, sort_by: filters.sort_by === 'priority' ? undefined : filters.sort_by, scope }, { preserveState: true });
        } else {
            router.get(route('leads.index'), { ...filters, priority: value, sort_by: 'priority', sort_dir: 'desc', scope }, { preserveState: true });
        }
    };

    const handleStageDropdown = (value: string) => {
        if (value === 'sort_asc') {
            router.get(route('leads.index'), { ...filters, stage_id: undefined, sort_by: 'stage', sort_dir: 'asc', scope }, { preserveState: true });
        } else if (value === 'sort_desc') {
            router.get(route('leads.index'), { ...filters, stage_id: undefined, sort_by: 'stage', sort_dir: 'desc', scope }, { preserveState: true });
        } else if (value === 'all') {
            router.get(route('leads.index'), { ...filters, stage_id: undefined, sort_by: filters.sort_by === 'stage' ? undefined : filters.sort_by, scope }, { preserveState: true });
        } else {
            router.get(route('leads.index'), { ...filters, stage_id: value, sort_by: 'stage', sort_dir: 'asc', scope }, { preserveState: true });
        }
    };

    const handleDaysDropdown = (value: string) => {
        if (value === 'created_desc') {
            router.get(route('leads.index'), { ...filters, days_filter: undefined, sort_by: 'created_at', sort_dir: 'desc', scope }, { preserveState: true });
        } else if (value === 'created_asc') {
            router.get(route('leads.index'), { ...filters, days_filter: undefined, sort_by: 'created_at', sort_dir: 'asc', scope }, { preserveState: true });
        } else {
            router.get(route('leads.index'), { ...filters, days_filter: value, sort_by: 'created_at', sort_dir: 'desc', scope }, { preserveState: true });
        }
    };

    const handleClientTitleSort = (value: string) => {
        if (value === 'client_asc') {
            router.get(route('leads.index'), { ...filters, sort_by: 'client_name', sort_dir: 'asc', scope }, { preserveState: true });
        } else if (value === 'client_desc') {
            router.get(route('leads.index'), { ...filters, sort_by: 'client_name', sort_dir: 'desc', scope }, { preserveState: true });
        } else if (value === 'title_asc') {
            router.get(route('leads.index'), { ...filters, sort_by: 'title', sort_dir: 'asc', scope }, { preserveState: true });
        } else if (value === 'title_desc') {
            router.get(route('leads.index'), { ...filters, sort_by: 'title', sort_dir: 'desc', scope }, { preserveState: true });
        } else {
            router.get(route('leads.index'), { ...filters, sort_by: undefined, sort_dir: undefined, scope }, { preserveState: true });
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

    return (
        <AppLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-[#B91C1C] to-[#EA580C] text-white flex items-center justify-center shadow-sm shrink-0">
                                <Sparkles className="h-4 w-4" />
                            </div>
                            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground">
                                Leads Pipeline
                            </h1>
                            {/* Active vs Archived Toggle */}
                            <div className="flex items-center p-1 rounded-xl bg-secondary border border-border text-xs font-semibold">
                                <button
                                    onClick={() => handleArchiveToggle(false)}
                                    className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
                                        !isArchived ? 'bg-card text-foreground shadow-sm font-bold' : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    <span>Active</span>
                                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary/10 text-primary">
                                        {activeLeadsCount ?? (!isArchived ? leads.total : 0)}
                                    </span>
                                </button>
                                <button
                                    onClick={() => handleArchiveToggle(true)}
                                    className={`px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
                                        isArchived ? 'bg-card text-amber-600 dark:text-amber-400 shadow-sm font-bold' : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    <Archive className="h-3.5 w-3.5" />
                                    <span>Archived</span>
                                    {archivedLeadsCount !== undefined && archivedLeadsCount > 0 && (
                                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold">
                                            {archivedLeadsCount}
                                        </span>
                                    )}
                                </button>
                            </div>
                        </div>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                            {isArchived
                                ? 'Archived leads safely stored with notes and photos preserved.'
                                : 'New incoming on-site requests awaiting qualification and dispatch.'}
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
                                My Assigned
                            </button>
                            <button
                                onClick={() => handleScopeChange('all')}
                                className={`px-3 py-1.5 rounded-lg transition-colors ${
                                    scope === 'all' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                                }`}
                            >
                                All Leads
                            </button>
                        </div>

                        <CreateJobModal
                            staffMembers={staffMembers}
                            defaultStatus="lead"
                            trigger={
                                <Button variant="glow" className="h-10 text-xs sm:text-sm font-bold gap-2">
                                    <Plus className="h-4 w-4" />
                                    <span>Capture New Lead</span>
                                </Button>
                            }
                        />
                    </div>
                </div>
            }
        >
            <Head title="Leads Pipeline | HS Creations" />

            <div className="space-y-4">
                {/* Archived Banner Notice */}
                {isArchived && (
                    <div className="p-3.5 sm:p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
                        <div className="flex items-center gap-2.5">
                            <Archive className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span>
                                You are viewing <strong>Archived Leads</strong>. All inquiries, notes, and photos remain intact. Click "Restore" to unarchive any lead.
                            </span>
                        </div>
                        <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs border-amber-500/40 text-amber-800 dark:text-amber-300 shrink-0"
                            onClick={() => handleArchiveToggle(false)}
                        >
                            Back to Active Leads
                        </Button>
                    </div>
                )}
                {/* Search & Reset Bar (Assignees filter removed per requirement) */}
                <div className="rounded-2xl border border-border/80 bg-card p-3 sm:p-4 shadow-sm">
                    <form onSubmit={handleSearch} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                        <div className="relative flex-1">
                            <Search className="absolute left-3 top-3 sm:top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search leads by client, contact, phone, service, or location..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="pl-9 h-11 sm:h-10 text-base sm:text-sm rounded-xl"
                            />
                        </div>

                        {hasActiveFilters && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                    setSearch('');
                                    router.get(route('leads.index'), { scope });
                                }}
                                className="h-11 sm:h-10 text-xs text-muted-foreground hover:text-foreground shrink-0"
                            >
                                Reset Filters & Sort
                            </Button>
                        )}
                    </form>
                </div>

                {/* Leads Table View matching Job List Table */}
                {leads.data.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border bg-card/50 p-10 sm:p-14 text-center">
                        <div className="mx-auto h-14 w-14 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-4">
                            <Sparkles className="h-7 w-7" />
                        </div>
                        <h3 className="text-lg font-bold text-foreground">No Leads in Pipeline</h3>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-1 max-w-md mx-auto">
                            {hasActiveFilters
                                ? 'No leads matched your current filter/sort criteria. Reset filters to view all leads.'
                                : 'There are currently no unconfirmed leads. Use the button above to capture a new lead on-site.'}
                        </p>
                        <div className="mt-5 flex justify-center">
                            <CreateJobModal
                                staffMembers={staffMembers}
                                defaultStatus="lead"
                                trigger={
                                    <Button variant="glow" className="gap-2">
                                        <Plus className="h-4 w-4" />
                                        <span>Capture New Lead</span>
                                    </Button>
                                }
                            />
                        </div>
                    </div>
                ) : (
                    <div className="rounded-2xl border border-border/80 bg-card shadow-sm overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse min-w-[760px]">
                                <thead>
                                    <tr className="border-b border-border/80 bg-muted/40 text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                                        {/* Lead & Client Dropdown Header */}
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
                                                <option value="default">Lead & Client ▾</option>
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
                                    {leads.data.map((lead) => {
                                        const daysCreated = getDaysCreated(lead.created_at);
                                        const photoCount = (lead.attachments || []).filter((a) =>
                                            ['jpg', 'jpeg', 'png', 'webp', 'gif'].includes(a.file_type.toLowerCase())
                                        ).length;

                                        return (
                                            <tr
                                                key={lead.id}
                                                onClick={() => router.visit(route('leads.show', lead.id))}
                                                className="group cursor-pointer hover:bg-accent/40 transition-colors duration-150"
                                            >
                                                {/* Lead & Client Info */}
                                                <td className="py-3.5 px-4 sm:px-5 align-middle">
                                                    <div className="flex items-start gap-3">
                                                        <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-xl bg-accent text-accent-foreground flex items-center justify-center font-mono text-[11px] sm:text-xs font-bold shrink-0 border border-border/60 group-hover:border-primary/40 group-hover:text-primary transition-colors">
                                                            {lead.job_number.replace('JOB-', '#')}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <span className="font-bold text-sm text-foreground group-hover:text-primary transition-colors truncate">
                                                                    {lead.client_name}
                                                                </span>
                                                                {lead.is_archived && (
                                                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 shrink-0">
                                                                        Archived
                                                                    </span>
                                                                )}
                                                                {lead.contact_person && (
                                                                    <span className="text-xs text-muted-foreground truncate">
                                                                        ({lead.contact_person})
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground mt-0.5">
                                                                {lead.service_type && (
                                                                    <span className="inline-flex items-center gap-1 font-medium text-orange-600 dark:text-orange-400">
                                                                        <Wrench className="h-3 w-3 shrink-0" />
                                                                        <span>{lead.service_type}</span>
                                                                    </span>
                                                                )}

                                                                {lead.location && (
                                                                    <a
                                                                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lead.location)}`}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        onClick={(e) => e.stopPropagation()}
                                                                        className="inline-flex items-center gap-1 hover:text-primary transition-colors max-w-[160px] truncate"
                                                                        title="Open in Maps"
                                                                    >
                                                                        <MapPin className="h-3 w-3 shrink-0 text-primary" />
                                                                        <span className="truncate">{lead.location}</span>
                                                                    </a>
                                                                )}

                                                                {lead.client_phone && (
                                                                    <a
                                                                        href={`tel:${lead.client_phone}`}
                                                                        onClick={(e) => e.stopPropagation()}
                                                                        className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                                                                        title="Quick Call"
                                                                    >
                                                                        <Phone className="h-3 w-3" />
                                                                        <span>{lead.client_phone}</span>
                                                                    </a>
                                                                )}

                                                                {photoCount > 0 && (
                                                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary">
                                                                        <Camera className="h-3 w-3" />
                                                                        <span>{photoCount} {photoCount === 1 ? 'photo' : 'photos'}</span>
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* Priority Column */}
                                                <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                                                    <PriorityBadge priority={lead.priority} />
                                                </td>

                                                {/* Workflow Stage Column */}
                                                <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                                                    {lead.current_stage ? (
                                                        <span
                                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold text-white shadow-xs"
                                                            style={{ backgroundColor: lead.current_stage.color || '#EA580C' }}
                                                        >
                                                            <span className="h-1.5 w-1.5 rounded-full bg-white" />
                                                            {lead.current_stage.name}
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
                                                            New Lead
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
                                                            {formatDate(lead.created_at)}
                                                        </span>
                                                    </div>
                                                </td>

                                                {/* Actions */}
                                                <td className="py-3.5 px-4 align-middle text-right whitespace-nowrap">
                                                    <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                                                        {lead.is_archived && currentUser.role === 'admin' && (
                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                className="h-8 px-2.5 text-xs font-semibold gap-1 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/10"
                                                                onClick={() => router.patch(route('leads.restore', lead.id))}
                                                                title="Unarchive / Restore Lead"
                                                            >
                                                                <RotateCcw className="h-3.5 w-3.5" />
                                                                <span>Restore</span>
                                                            </Button>
                                                        )}
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            className="h-8 px-2.5 text-xs font-semibold gap-1 group-hover:bg-primary group-hover:text-primary-foreground transition-all"
                                                            onClick={() => router.visit(route('leads.show', lead.id))}
                                                        >
                                                            <span>Details</span>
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
                )}

                {/* Pagination */}
                {leads.last_page > 1 && (
                    <div className="flex items-center justify-center gap-1.5 pt-4">
                        {leads.links.map((link, idx) => (
                            <button
                                key={idx}
                                disabled={!link.url || link.active}
                                onClick={() => link.url && router.get(link.url, {}, { preserveState: true })}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                    link.active
                                        ? 'bg-primary text-primary-foreground shadow-sm'
                                        : link.url
                                        ? 'bg-card border border-border text-foreground hover:bg-accent'
                                        : 'text-muted-foreground/50 cursor-not-allowed'
                                }`}
                                dangerouslySetInnerHTML={{ __html: link.label }}
                            />
                        ))}
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
