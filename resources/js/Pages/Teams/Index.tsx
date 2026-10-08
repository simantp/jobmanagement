import React, { useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps, PaginatedData, Team, TeamType, User, JobTicket } from '@/types';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { Label } from '@/Components/ui/label';
import { Textarea } from '@/Components/ui/textarea';
import { Avatar, AvatarFallback } from '@/Components/ui/avatar';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';
import {
    Users,
    Briefcase,
    Plus,
    Search,
    Shield,
    Sparkles,
    Edit2,
    Trash2,
    Archive,
    RotateCcw,
    CheckCircle2,
    AlertCircle,
    UserCheck,
    Check,
    ChevronRight,
    Wrench,
    Tag,
    Clock,
    Calendar,
    FolderKanban,
    Filter,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';

interface TeamsIndexProps {
    teams: PaginatedData<Team>;
    filters: {
        type?: string;
        search?: string;
        archived?: boolean;
    };
    counts: {
        total: number;
        job_specific: number;
        task_specific: number;
        archived: number;
    };
    teamTypes: {
        job_specific: string;
        task_specific: string;
    };
    defaultSpecialties: string[];
    availableStaff: User[];
    recentJobs: {
        id: number;
        job_number: string;
        title: string;
        client_name: string;
        status: string;
    }[];
}

const PRESET_COLORS = [
    '#EA580C', // vivid orange
    '#B91C1C', // crimson
    '#0284C7', // sky blue
    '#16A34A', // green
    '#7C3AED', // purple
    '#D97706', // amber
    '#0D9488', // teal
    '#E11D48', // rose
];

export default function TeamsIndex({
    teams,
    filters,
    counts,
    teamTypes,
    defaultSpecialties,
    availableStaff,
    recentJobs,
}: TeamsIndexProps) {
    const { auth } = usePage<PageProps>().props;
    const user = auth.user;

    const [search, setSearch] = useState(filters.search || '');
    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [editingTeam, setEditingTeam] = useState<Team | null>(null);
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [archiveModalOpen, setArchiveModalOpen] = useState(false);
    const [teamToArchive, setTeamToArchive] = useState<Team | null>(null);

    // Create Team Form
    const createForm = useForm({
        name: '',
        type: 'task_specific' as TeamType,
        specialty: defaultSpecialties[0] || 'Site Installation & Rigging',
        customSpecialty: '',
        description: '',
        leader_id: '' as string | number,
        job_ticket_id: '' as string | number,
        color: '#EA580C',
        member_ids: [] as number[],
    });

    // Edit Team Form
    const editForm = useForm({
        name: '',
        type: 'task_specific' as TeamType,
        specialty: '',
        customSpecialty: '',
        description: '',
        leader_id: '' as string | number,
        job_ticket_id: '' as string | number,
        color: '#EA580C',
        is_active: true,
        member_ids: [] as number[],
    });

    // Staff filter in modal
    const [staffSearch, setStaffSearch] = useState('');

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(
            route('teams.index'),
            {
                ...filters,
                search: search || undefined,
            },
            { preserveState: true }
        );
    };

    const handleTypeFilter = (typeVal: string) => {
        router.get(
            route('teams.index'),
            {
                ...filters,
                type: typeVal === 'all' ? undefined : typeVal,
            },
            { preserveState: true }
        );
    };

    const handleArchivedToggle = (archivedState: boolean) => {
        router.get(
            route('teams.index'),
            {
                ...filters,
                archived: archivedState ? '1' : undefined,
            },
            { preserveState: true }
        );
    };

    const handleOpenCreate = () => {
        createForm.reset();
        setStaffSearch('');
        setCreateModalOpen(true);
    };

    const handleCreateTeam = (e: React.FormEvent) => {
        e.preventDefault();
        const specialtyValue =
            createForm.data.specialty === '__custom__'
                ? createForm.data.customSpecialty
                : createForm.data.specialty;

        createForm.transform((data) => ({
            ...data,
            specialty: specialtyValue,
            leader_id: data.leader_id || null,
            job_ticket_id: data.type === 'job_specific' && data.job_ticket_id ? data.job_ticket_id : null,
        }));

        createForm.post(route('teams.store'), {
            onSuccess: () => {
                setCreateModalOpen(false);
                createForm.reset();
                confetti({
                    particleCount: 60,
                    spread: 70,
                    origin: { y: 0.6 },
                });
            },
        });
    };

    const handleOpenEdit = (team: Team) => {
        setEditingTeam(team);
        const memberIds = team.members ? team.members.map((m) => m.id) : [];
        const isPreset = defaultSpecialties.includes(team.specialty || '');

        editForm.setData({
            name: team.name,
            type: team.type,
            specialty: isPreset ? (team.specialty || '') : (team.specialty ? '__custom__' : ''),
            customSpecialty: isPreset ? '' : (team.specialty || ''),
            description: team.description || '',
            leader_id: team.leader_id || '',
            job_ticket_id: team.job_ticket_id || '',
            color: team.color || '#EA580C',
            is_active: team.is_active ?? true,
            member_ids: memberIds,
        });
        setStaffSearch('');
        setEditModalOpen(true);
    };

    const handleUpdateTeam = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingTeam) return;

        const specialtyValue =
            editForm.data.specialty === '__custom__'
                ? editForm.data.customSpecialty
                : editForm.data.specialty;

        editForm.transform((data) => ({
            ...data,
            specialty: specialtyValue,
            leader_id: data.leader_id || null,
            job_ticket_id: data.type === 'job_specific' && data.job_ticket_id ? data.job_ticket_id : null,
        }));

        editForm.patch(route('teams.update', editingTeam.id), {
            onSuccess: () => {
                setEditModalOpen(false);
                setEditingTeam(null);
            },
        });
    };

    const handleConfirmArchive = () => {
        if (!teamToArchive) return;
        router.delete(route('teams.destroy', teamToArchive.id), {
            onSuccess: () => {
                setArchiveModalOpen(false);
                setTeamToArchive(null);
            },
        });
    };

    const handleRestoreTeam = (team: Team) => {
        router.patch(route('teams.restore', team.id), {
            preserveScroll: true,
        });
    };

    const toggleMemberSelection = (
        currentIds: number[],
        setIds: (ids: number[]) => void,
        userId: number
    ) => {
        if (currentIds.includes(userId)) {
            setIds(currentIds.filter((id) => id !== userId));
        } else {
            setIds([...currentIds, userId]);
        }
    };

    const getInitials = (name?: string) => {
        if (!name) return 'TM';
        return name
            .split(' ')
            .map((n) => n[0])
            .join('')
            .toUpperCase()
            .substring(0, 2);
    };

    const filteredStaffForCreate = availableStaff.filter((staff) => {
        if (!staffSearch) return true;
        const q = staffSearch.toLowerCase();
        return (
            staff.name.toLowerCase().includes(q) ||
            staff.email.toLowerCase().includes(q) ||
            (staff.department && staff.department.toLowerCase().includes(q))
        );
    });

    const isArchivedView = Boolean(filters.archived);

    return (
        <AppLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2.5">
                            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
                                <span className="p-2 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400">
                                    <Briefcase className="h-5 w-5 sm:h-6 sm:w-6" />
                                </span>
                                Teams & Crews Management
                            </h1>
                            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                                {counts.total} Teams
                            </span>
                        </div>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                            Assemble specialized crews for installations, vehicle wraps, and dedicated project task squads.
                        </p>
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap">
                        <Link href={route('staff.index')}>
                            <Button variant="outline" className="gap-2 font-bold text-xs sm:text-sm h-10 border-border/80 hover:bg-accent/50 shadow-xs">
                                <Users className="h-4 w-4 text-primary" />
                                <span>Staff Directory</span>
                            </Button>
                        </Link>
                        <Button
                            variant="glow"
                            onClick={handleOpenCreate}
                            className="gap-2 shrink-0 font-bold text-xs sm:text-sm h-10 shadow-sm"
                        >
                            <Plus className="h-4 w-4" />
                            <span>Create New Team</span>
                        </Button>
                    </div>
                </div>
            }
        >
            <Head title="Teams & Crews Management - HS Creations" />

            <div className="space-y-6">
                {/* Navigation Tabs: Staff Members vs Teams & Crews */}
                <div className="flex items-center gap-2 border-b border-border/70 pb-3">
                    <Link
                        href={route('staff.index')}
                        className="px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 text-muted-foreground hover:text-foreground hover:bg-accent/40"
                    >
                        <Users className="h-4 w-4" />
                        <span>Staff Directory</span>
                    </Link>
                    <Link
                        href={route('teams.index')}
                        className="px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 bg-[#22396F] text-[#FCF1D0] shadow-sm"
                    >
                        <Briefcase className="h-4 w-4" />
                        <span>Teams & Crews</span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-black/20 text-white font-extrabold">{counts.total}</span>
                    </Link>
                </div>

                {/* Filter and Search Bar */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3 rounded-2xl border border-border/80 bg-card/60 backdrop-blur-md shadow-sm">
                    <div className="flex items-center gap-2 flex-wrap">
                        {/* Active vs Archived View Switcher */}
                        <div className="flex items-center gap-1 p-1 rounded-xl bg-secondary/80 border border-border/70">
                            <button
                                onClick={() => handleArchivedToggle(false)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                    !isArchivedView
                                        ? 'bg-card text-foreground shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                Active Teams ({counts.total})
                            </button>
                            <button
                                onClick={() => handleArchivedToggle(true)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                                    isArchivedView
                                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 font-extrabold shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                <Archive className="h-3.5 w-3.5" />
                                <span>Archived ({counts.archived})</span>
                            </button>
                        </div>

                        {/* Type Filters */}
                        {!isArchivedView && (
                            <div className="flex items-center gap-1 border-l border-border/60 pl-2">
                                <button
                                    onClick={() => handleTypeFilter('all')}
                                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                                        !filters.type || filters.type === 'all'
                                            ? 'bg-primary/10 text-primary font-bold'
                                            : 'text-muted-foreground hover:text-foreground hover:bg-accent/40'
                                    }`}
                                >
                                    All Types
                                </button>
                                <button
                                    onClick={() => handleTypeFilter('task_specific')}
                                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all flex items-center gap-1 ${
                                        filters.type === 'task_specific'
                                            ? 'bg-primary/10 text-primary font-bold'
                                            : 'text-muted-foreground hover:text-foreground hover:bg-accent/40'
                                    }`}
                                >
                                    <Wrench className="h-3 w-3" />
                                    <span>Task Crews ({counts.task_specific})</span>
                                </button>
                                <button
                                    onClick={() => handleTypeFilter('job_specific')}
                                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all flex items-center gap-1 ${
                                        filters.type === 'job_specific'
                                            ? 'bg-primary/10 text-primary font-bold'
                                            : 'text-muted-foreground hover:text-foreground hover:bg-accent/40'
                                    }`}
                                >
                                    <FolderKanban className="h-3 w-3" />
                                    <span>Job Squads ({counts.job_specific})</span>
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Search Form */}
                    <form onSubmit={handleSearchSubmit} className="relative w-full lg:w-72">
                        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            type="search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search teams, specialty, lead..."
                            className="pl-9 h-9 text-xs sm:text-sm rounded-xl bg-background/50"
                        />
                    </form>
                </div>

                {/* Teams Grid / Empty State */}
                {teams.data.length === 0 ? (
                    <div className="text-center py-16 px-4 rounded-2xl border border-dashed border-border/80 bg-card/40">
                        <div className="mx-auto w-14 h-14 rounded-2xl bg-[#22396F]/10 text-[#22396F] dark:text-[#FCF1D0] flex items-center justify-center mb-3">
                            <Briefcase className="h-7 w-7" />
                        </div>
                        <h3 className="text-base font-bold text-foreground">
                            {isArchivedView ? 'No Archived Teams' : 'No Teams or Crews Found'}
                        </h3>
                        <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto mt-1 mb-4">
                            {isArchivedView
                                ? 'No archived teams in history. Archived teams preserve all job assignment logs.'
                                : 'Create your first specialized team or task crew to streamline job assignment.'}
                        </p>
                        {!isArchivedView && (
                            <Button variant="glow" onClick={handleOpenCreate} className="gap-2 text-xs font-bold">
                                <Plus className="h-4 w-4" />
                                <span>Create First Team</span>
                            </Button>
                        )}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {teams.data.map((team) => {
                            const isJobSquad = team.type === 'job_specific';
                            const memberCount = team.members ? team.members.length : (team.members_count ?? 0);
                            const activeJobs = team.active_jobs ?? 0;
                            const totalJobs = team.total_jobs ?? 0;

                            return (
                                <motion.div
                                    key={team.id}
                                    layout
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className="group relative flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-5 shadow-sm hover:shadow-xl hover:border-primary/40 transition-all duration-300 overflow-hidden"
                                >
                                    {/* Top Color Accent Bar */}
                                    <div
                                        className="absolute top-0 left-0 right-0 h-1.5"
                                        style={{ backgroundColor: team.color || '#EA580C' }}
                                    />

                                    <div>
                                        {/* Header Row: Badge & Action Dropdown */}
                                        <div className="flex items-center justify-between gap-2 mb-3">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span
                                                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white shadow-xs"
                                                    style={{ backgroundColor: team.color || '#EA580C' }}
                                                >
                                                    {isJobSquad ? (
                                                        <FolderKanban className="h-3 w-3" />
                                                    ) : (
                                                        <Wrench className="h-3 w-3" />
                                                    )}
                                                    <span>{isJobSquad ? 'Job Squad' : 'Task Crew'}</span>
                                                </span>

                                                {team.specialty && (
                                                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-secondary text-secondary-foreground border border-border/60 truncate max-w-[150px]">
                                                        {team.specialty}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Action buttons */}
                                            <div className="flex items-center gap-1">
                                                {!team.is_archived && !team.deleted_at ? (
                                                    <>
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => handleOpenEdit(team)}
                                                            className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                                                            title="Edit Team"
                                                        >
                                                            <Edit2 className="h-3.5 w-3.5" />
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => {
                                                                setTeamToArchive(team);
                                                                setArchiveModalOpen(true);
                                                            }}
                                                            className="h-7 w-7 p-0 text-muted-foreground hover:text-amber-600 dark:hover:text-amber-400"
                                                            title="Archive Team"
                                                        >
                                                            <Archive className="h-3.5 w-3.5" />
                                                        </Button>
                                                    </>
                                                ) : (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => handleRestoreTeam(team)}
                                                        className="h-7 px-2 text-[11px] font-bold gap-1 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/10"
                                                    >
                                                        <RotateCcw className="h-3 w-3" />
                                                        <span>Restore</span>
                                                    </Button>
                                                )}
                                            </div>
                                        </div>

                                        {/* Team Title */}
                                        <Link href={route('teams.show', team.id)} className="block group-hover:text-primary transition-colors">
                                            <h3 className="text-base font-extrabold text-foreground tracking-tight leading-snug line-clamp-1 mb-1">
                                                {team.name}
                                            </h3>
                                        </Link>

                                        {/* Description */}
                                        <p className="text-xs text-muted-foreground line-clamp-2 min-h-[32px] mb-3 leading-relaxed">
                                            {team.description || 'No description provided for this crew.'}
                                        </p>

                                        {/* Job Ticket Link if Job Specific */}
                                        {isJobSquad && team.job_ticket && (
                                            <div className="p-2.5 rounded-xl bg-orange-500/10 border border-orange-500/20 mb-3 flex items-center justify-between">
                                                <div className="min-w-0">
                                                    <span className="text-[10px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400 block">
                                                        Assigned Work Order
                                                    </span>
                                                    <Link
                                                        href={route('jobs.show', team.job_ticket.id)}
                                                        className="text-xs font-bold text-foreground hover:text-primary truncate block hover:underline"
                                                    >
                                                        {team.job_ticket.job_number} - {team.job_ticket.client_name}
                                                    </Link>
                                                </div>
                                                <ChevronRight className="h-4 w-4 text-orange-500 shrink-0" />
                                            </div>
                                        )}

                                        {/* Leader Row */}
                                        <div className="p-2.5 rounded-xl bg-secondary/50 border border-border/60 mb-3 flex items-center justify-between">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <Avatar className="h-7 w-7 text-[10px] ring-1 ring-border">
                                                    <AvatarFallback className="bg-[#22396F] text-[#FCF1D0] font-bold">
                                                        {getInitials(team.leader?.name)}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div className="min-w-0">
                                                    <span className="text-[10px] text-muted-foreground block leading-tight font-medium">
                                                        Crew Leader
                                                    </span>
                                                    <p className="text-xs font-bold text-foreground truncate">
                                                        {team.leader?.name || 'Unassigned Leader'}
                                                    </p>
                                                </div>
                                            </div>

                                            {team.leader?.department && (
                                                <span className="text-[10px] font-medium text-muted-foreground px-1.5 py-0.5 rounded bg-card border border-border/60">
                                                    {team.leader.department}
                                                </span>
                                            )}
                                        </div>

                                        {/* Members Stack */}
                                        <div className="mb-4">
                                            <div className="flex items-center justify-between text-xs mb-1.5">
                                                <span className="text-[11px] font-semibold text-muted-foreground">
                                                    Roster ({memberCount} {memberCount === 1 ? 'member' : 'members'})
                                                </span>
                                                <span className="text-[11px] font-bold text-foreground">
                                                    {activeJobs} Active {activeJobs === 1 ? 'Job' : 'Jobs'}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-1.5 overflow-hidden">
                                                {team.members && team.members.length > 0 ? (
                                                    <>
                                                        {team.members.slice(0, 5).map((member) => (
                                                            <div
                                                                key={member.id}
                                                                title={`${member.name} (${member.department || 'Staff'})`}
                                                                className="relative"
                                                            >
                                                                <Avatar className="h-7 w-7 text-[10px] border border-card ring-1 ring-border">
                                                                    <AvatarFallback className="bg-secondary text-foreground font-bold">
                                                                        {getInitials(member.name)}
                                                                    </AvatarFallback>
                                                                </Avatar>
                                                            </div>
                                                        ))}
                                                        {team.members.length > 5 && (
                                                            <div className="h-7 w-7 rounded-full bg-accent text-accent-foreground text-[10px] font-bold flex items-center justify-center border border-border/80">
                                                                +{team.members.length - 5}
                                                            </div>
                                                        )}
                                                    </>
                                                ) : (
                                                    <span className="text-xs text-muted-foreground italic">
                                                        No members assigned yet
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Footer details & link */}
                                    <div className="pt-3 border-t border-border/60 flex items-center justify-between">
                                        <div className="text-[11px] text-muted-foreground">
                                            <span>Total Jobs: </span>
                                            <strong className="text-foreground">{totalJobs}</strong>
                                        </div>

                                        <Link href={route('teams.show', team.id)}>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="h-8 px-2.5 text-xs font-bold gap-1 text-primary hover:text-primary hover:bg-primary/10"
                                            >
                                                <span>Manage Team</span>
                                                <ChevronRight className="h-3.5 w-3.5" />
                                            </Button>
                                        </Link>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>
                )}

                {/* Pagination */}
                {teams.links && teams.links.length > 3 && (
                    <div className="flex items-center justify-center gap-1 pt-4">
                        {teams.links.map((link, idx) => (
                            <Link
                                key={idx}
                                href={link.url || '#'}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                                    link.active
                                        ? 'bg-primary text-primary-foreground font-bold shadow-xs'
                                        : !link.url
                                        ? 'text-muted-foreground/50 pointer-events-none'
                                        : 'hover:bg-accent text-muted-foreground hover:text-foreground'
                                }`}
                                dangerouslySetInnerHTML={{ __html: link.label }}
                            />
                        ))}
                    </div>
                )}
            </div>

            {/* Create Team Modal */}
            <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-lg font-black">
                            <span className="p-2 rounded-xl bg-[#22396F]/10 text-[#22396F] dark:text-[#FCF1D0]">
                                <Briefcase className="h-5 w-5" />
                            </span>
                            Create New Team / Squad
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Define team specialty, leader, and assign staff members to form a dedicated task crew or job squad.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleCreateTeam} className="space-y-4 pt-2">
                        {/* Name & Type */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="create_team_name" className="text-xs font-bold">Team Name *</Label>
                                <Input
                                    id="create_team_name"
                                    value={createForm.data.name}
                                    onChange={(e) => createForm.setData('name', e.target.value)}
                                    placeholder="e.g. Rapid Installation Crew Alpha"
                                    required
                                />
                                {createForm.errors.name && (
                                    <p className="text-xs text-destructive">{createForm.errors.name}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="create_team_type" className="text-xs font-bold">Team Type *</Label>
                                <select
                                    id="create_team_type"
                                    value={createForm.data.type}
                                    onChange={(e) => createForm.setData('type', e.target.value as TeamType)}
                                    className="h-10 w-full rounded-xl border border-input bg-card px-3 text-xs font-semibold"
                                >
                                    <option value="task_specific">Task Crew (Specialty / Skill Based)</option>
                                    <option value="job_specific">Job Squad (Dedicated to 1 Major Work Order)</option>
                                </select>
                                <p className="text-[10px] text-muted-foreground">
                                    {createForm.data.type === 'task_specific'
                                        ? 'Reusable team specializing in specific field operations (Rigging, Vinyl, CNC).'
                                        : 'Temporary squad assembled exclusively for one specific work order ticket.'}
                                </p>
                            </div>
                        </div>

                        {/* Specialty Preset */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="create_specialty" className="text-xs font-bold">Specialty / Discipline</Label>
                                <select
                                    id="create_specialty"
                                    value={createForm.data.specialty}
                                    onChange={(e) => createForm.setData('specialty', e.target.value)}
                                    className="h-10 w-full rounded-xl border border-input bg-card px-3 text-xs font-semibold"
                                >
                                    {defaultSpecialties.map((spec) => (
                                        <option key={spec} value={spec}>{spec}</option>
                                    ))}
                                    <option value="__custom__">Custom Specialty...</option>
                                </select>
                            </div>

                            {createForm.data.specialty === '__custom__' && (
                                <div className="space-y-1.5">
                                    <Label htmlFor="create_custom_specialty" className="text-xs font-bold">Custom Specialty Name</Label>
                                    <Input
                                        id="create_custom_specialty"
                                        value={createForm.data.customSpecialty}
                                        onChange={(e) => createForm.setData('customSpecialty', e.target.value)}
                                        placeholder="e.g. Neon Glass Bending"
                                        required
                                    />
                                </div>
                            )}

                            {/* Color Picker */}
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold">Accent Color</Label>
                                <div className="flex items-center gap-2 pt-1">
                                    {PRESET_COLORS.map((c) => (
                                        <button
                                            key={c}
                                            type="button"
                                            onClick={() => createForm.setData('color', c)}
                                            className={`h-7 w-7 rounded-full transition-transform ${
                                                createForm.data.color === c
                                                    ? 'scale-110 ring-2 ring-primary ring-offset-2 ring-offset-background'
                                                    : 'hover:scale-105 opacity-80'
                                            }`}
                                            style={{ backgroundColor: c }}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Leader Selection & Optional Job Ticket (if job specific) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="create_leader" className="text-xs font-bold">Team Leader / Foreperson</Label>
                                <select
                                    id="create_leader"
                                    value={createForm.data.leader_id}
                                    onChange={(e) => createForm.setData('leader_id', e.target.value)}
                                    className="h-10 w-full rounded-xl border border-input bg-card px-3 text-xs font-semibold"
                                >
                                    <option value="">No dedicated leader</option>
                                    {availableStaff.map((staff) => (
                                        <option key={staff.id} value={staff.id}>
                                            {staff.name} ({staff.department || staff.role})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {createForm.data.type === 'job_specific' && (
                                <div className="space-y-1.5">
                                    <Label htmlFor="create_job_ticket" className="text-xs font-bold">Linked Job Ticket</Label>
                                    <select
                                        id="create_job_ticket"
                                        value={createForm.data.job_ticket_id}
                                        onChange={(e) => createForm.setData('job_ticket_id', e.target.value)}
                                        className="h-10 w-full rounded-xl border border-input bg-card px-3 text-xs font-semibold"
                                    >
                                        <option value="">Select Target Job Order...</option>
                                        {recentJobs.map((job) => (
                                            <option key={job.id} value={job.id}>
                                                {job.job_number} - {job.client_name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                        </div>

                        {/* Description */}
                        <div className="space-y-1.5">
                            <Label htmlFor="create_desc" className="text-xs font-bold">Crew Description & Responsibilities</Label>
                            <Textarea
                                id="create_desc"
                                rows={2}
                                value={createForm.data.description}
                                onChange={(e) => createForm.setData('description', e.target.value)}
                                placeholder="Describe team scope, equipment capabilities, and operational role..."
                                className="text-xs rounded-xl resize-none"
                            />
                        </div>

                        {/* Assign Members Section */}
                        <div className="space-y-2 pt-2 border-t border-border/70">
                            <div className="flex items-center justify-between">
                                <div>
                                    <Label className="text-xs font-bold">Assign Team Members</Label>
                                    <p className="text-[11px] text-muted-foreground">
                                        Selected: <strong>{createForm.data.member_ids.length}</strong> staff
                                    </p>
                                </div>

                                <Input
                                    type="search"
                                    placeholder="Filter staff list..."
                                    value={staffSearch}
                                    onChange={(e) => setStaffSearch(e.target.value)}
                                    className="h-8 w-44 text-xs rounded-lg"
                                />
                            </div>

                            <div className="max-h-48 overflow-y-auto space-y-1 rounded-xl border border-border/80 p-2 bg-secondary/30">
                                {filteredStaffForCreate.map((staff) => {
                                    const isSelected = createForm.data.member_ids.includes(staff.id);
                                    const isLeader = Number(createForm.data.leader_id) === staff.id;

                                    return (
                                        <div
                                            key={staff.id}
                                            onClick={() =>
                                                toggleMemberSelection(
                                                    createForm.data.member_ids,
                                                    (ids) => createForm.setData('member_ids', ids),
                                                    staff.id
                                                )
                                            }
                                            className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors text-xs ${
                                                isSelected
                                                    ? 'bg-primary/10 border border-primary/30 font-bold text-foreground'
                                                    : 'hover:bg-accent/50 text-muted-foreground'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2">
                                                <div
                                                    className={`h-4 w-4 rounded flex items-center justify-center border ${
                                                        isSelected
                                                            ? 'bg-primary text-primary-foreground border-primary'
                                                            : 'border-muted-foreground/40 bg-card'
                                                    }`}
                                                >
                                                    {isSelected && <Check className="h-3 w-3" />}
                                                </div>
                                                <span className="text-foreground">{staff.name}</span>
                                                {isLeader && (
                                                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-orange-500/10 text-orange-600 font-bold">
                                                        Leader
                                                    </span>
                                                )}
                                            </div>

                                            <span className="text-[11px] text-muted-foreground">
                                                {staff.department || staff.role}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <DialogFooter className="pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setCreateModalOpen(false)}
                                disabled={createForm.processing}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                variant="glow"
                                disabled={createForm.processing}
                                className="gap-2 font-bold"
                            >
                                <CheckCircle2 className="h-4 w-4" />
                                <span>{createForm.processing ? 'Creating...' : 'Create Team'}</span>
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Edit Team Modal */}
            <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-lg font-black">
                            <span className="p-2 rounded-xl bg-primary/10 text-primary">
                                <Edit2 className="h-5 w-5" />
                            </span>
                            Edit Team: {editingTeam?.name}
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Update crew specialty, leader, description, and roster of active personnel.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdateTeam} className="space-y-4 pt-2">
                        {/* Name & Type */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit_team_name" className="text-xs font-bold">Team Name *</Label>
                                <Input
                                    id="edit_team_name"
                                    value={editForm.data.name}
                                    onChange={(e) => editForm.setData('name', e.target.value)}
                                    required
                                />
                                {editForm.errors.name && (
                                    <p className="text-xs text-destructive">{editForm.errors.name}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="edit_team_type" className="text-xs font-bold">Team Type *</Label>
                                <select
                                    id="edit_team_type"
                                    value={editForm.data.type}
                                    onChange={(e) => editForm.setData('type', e.target.value as TeamType)}
                                    className="h-10 w-full rounded-xl border border-input bg-card px-3 text-xs font-semibold"
                                >
                                    <option value="task_specific">Task Crew (Specialty / Skill Based)</option>
                                    <option value="job_specific">Job Squad (Dedicated to 1 Major Work Order)</option>
                                </select>
                            </div>
                        </div>

                        {/* Specialty & Color */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit_specialty" className="text-xs font-bold">Specialty</Label>
                                <select
                                    id="edit_specialty"
                                    value={editForm.data.specialty}
                                    onChange={(e) => editForm.setData('specialty', e.target.value)}
                                    className="h-10 w-full rounded-xl border border-input bg-card px-3 text-xs font-semibold"
                                >
                                    {defaultSpecialties.map((spec) => (
                                        <option key={spec} value={spec}>{spec}</option>
                                    ))}
                                    <option value="__custom__">Custom Specialty...</option>
                                </select>
                            </div>

                            {editForm.data.specialty === '__custom__' && (
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit_custom_specialty" className="text-xs font-bold">Custom Specialty</Label>
                                    <Input
                                        id="edit_custom_specialty"
                                        value={editForm.data.customSpecialty}
                                        onChange={(e) => editForm.setData('customSpecialty', e.target.value)}
                                        required
                                    />
                                </div>
                            )}

                            {/* Color Picker */}
                            <div className="space-y-1.5">
                                <Label className="text-xs font-bold">Accent Color</Label>
                                <div className="flex items-center gap-2 pt-1">
                                    {PRESET_COLORS.map((c) => (
                                        <button
                                            key={c}
                                            type="button"
                                            onClick={() => editForm.setData('color', c)}
                                            className={`h-7 w-7 rounded-full transition-transform ${
                                                editForm.data.color === c
                                                    ? 'scale-110 ring-2 ring-primary ring-offset-2 ring-offset-background'
                                                    : 'hover:scale-105 opacity-80'
                                            }`}
                                            style={{ backgroundColor: c }}
                                        />
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Leader & Linked Job */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit_leader" className="text-xs font-bold">Team Leader</Label>
                                <select
                                    id="edit_leader"
                                    value={editForm.data.leader_id}
                                    onChange={(e) => editForm.setData('leader_id', e.target.value)}
                                    className="h-10 w-full rounded-xl border border-input bg-card px-3 text-xs font-semibold"
                                >
                                    <option value="">No dedicated leader</option>
                                    {availableStaff.map((staff) => (
                                        <option key={staff.id} value={staff.id}>
                                            {staff.name} ({staff.department || staff.role})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {editForm.data.type === 'job_specific' && (
                                <div className="space-y-1.5">
                                    <Label htmlFor="edit_job_ticket" className="text-xs font-bold">Linked Job Ticket</Label>
                                    <select
                                        id="edit_job_ticket"
                                        value={editForm.data.job_ticket_id}
                                        onChange={(e) => editForm.setData('job_ticket_id', e.target.value)}
                                        className="h-10 w-full rounded-xl border border-input bg-card px-3 text-xs font-semibold"
                                    >
                                        <option value="">Select Target Job Order...</option>
                                        {recentJobs.map((job) => (
                                            <option key={job.id} value={job.id}>
                                                {job.job_number} - {job.client_name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                        </div>

                        {/* Description */}
                        <div className="space-y-1.5">
                            <Label htmlFor="edit_desc" className="text-xs font-bold">Description</Label>
                            <Textarea
                                id="edit_desc"
                                rows={2}
                                value={editForm.data.description}
                                onChange={(e) => editForm.setData('description', e.target.value)}
                                className="text-xs rounded-xl resize-none"
                            />
                        </div>

                        {/* Member Roster Multi-Select */}
                        <div className="space-y-2 pt-2 border-t border-border/70">
                            <div className="flex items-center justify-between">
                                <div>
                                    <Label className="text-xs font-bold">Team Members Roster</Label>
                                    <p className="text-[11px] text-muted-foreground">
                                        Selected: <strong>{editForm.data.member_ids.length}</strong> staff
                                    </p>
                                </div>

                                <Input
                                    type="search"
                                    placeholder="Filter staff list..."
                                    value={staffSearch}
                                    onChange={(e) => setStaffSearch(e.target.value)}
                                    className="h-8 w-44 text-xs rounded-lg"
                                />
                            </div>

                            <div className="max-h-48 overflow-y-auto space-y-1 rounded-xl border border-border/80 p-2 bg-secondary/30">
                                {filteredStaffForCreate.map((staff) => {
                                    const isSelected = editForm.data.member_ids.includes(staff.id);
                                    const isLeader = Number(editForm.data.leader_id) === staff.id;

                                    return (
                                        <div
                                            key={staff.id}
                                            onClick={() =>
                                                toggleMemberSelection(
                                                    editForm.data.member_ids,
                                                    (ids) => editForm.setData('member_ids', ids),
                                                    staff.id
                                                )
                                            }
                                            className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors text-xs ${
                                                isSelected
                                                    ? 'bg-primary/10 border border-primary/30 font-bold text-foreground'
                                                    : 'hover:bg-accent/50 text-muted-foreground'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2">
                                                <div
                                                    className={`h-4 w-4 rounded flex items-center justify-center border ${
                                                        isSelected
                                                            ? 'bg-primary text-primary-foreground border-primary'
                                                            : 'border-muted-foreground/40 bg-card'
                                                    }`}
                                                >
                                                    {isSelected && <Check className="h-3 w-3" />}
                                                </div>
                                                <span className="text-foreground">{staff.name}</span>
                                                {isLeader && (
                                                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-orange-500/10 text-orange-600 font-bold">
                                                        Leader
                                                    </span>
                                                )}
                                            </div>

                                            <span className="text-[11px] text-muted-foreground">
                                                {staff.department || staff.role}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <DialogFooter className="pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEditModalOpen(false)}
                                disabled={editForm.processing}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                variant="glow"
                                disabled={editForm.processing}
                                className="gap-2 font-bold"
                            >
                                <CheckCircle2 className="h-4 w-4" />
                                <span>{editForm.processing ? 'Saving...' : 'Save Changes'}</span>
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Archive Confirmation Modal (Zero Data Loss) */}
            <Dialog open={archiveModalOpen} onOpenChange={setArchiveModalOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                            <Archive className="h-5 w-5" />
                            Archive Team: {teamToArchive?.name}?
                        </DialogTitle>
                        <DialogDescription className="text-xs leading-relaxed pt-2">
                            Archiving this team safely deactivates it without deleting any data. All past job order assignments, history logs, and member records remain completely intact and can be restored at any time.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300">
                        <strong className="block mb-1">Zero Data Loss Guarantee:</strong>
                        Active jobs currently assigned to this team will keep their team association. You can unarchive this crew at any point with full roster recovery.
                    </div>

                    <DialogFooter className="gap-2">
                        <Button variant="outline" onClick={() => setArchiveModalOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={handleConfirmArchive}
                            className="bg-amber-600 hover:bg-amber-700 text-white gap-2 font-bold"
                        >
                            <Archive className="h-4 w-4" />
                            <span>Safely Archive Team</span>
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
