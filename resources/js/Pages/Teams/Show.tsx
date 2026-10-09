import React, { useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps, Team, TeamType, User, JobTicket } from '@/types';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { Label } from '@/Components/ui/label';
import { Textarea } from '@/Components/ui/textarea';
import { Avatar, AvatarFallback } from '@/Components/ui/avatar';
import { StatusBadge, PriorityBadge } from '@/Components/ui/badge';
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
    ArrowLeft,
    Edit2,
    Archive,
    RotateCcw,
    CheckCircle2,
    UserCheck,
    Wrench,
    FolderKanban,
    Calendar,
    Clock,
    MapPin,
    ArrowUpRight,
    Save,
    Plus,
    Check,
    Layers,
    ChevronRight,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { formatDate } from '@/lib/utils';
import confetti from 'canvas-confetti';

interface TeamsShowProps {
    team: Team & {
        members_count?: number;
        total_jobs?: number;
        active_jobs?: number;
        completed_jobs?: number;
    };
    assignedJobs: JobTicket[];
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

export default function TeamsShow({
    team,
    assignedJobs = [],
    teamTypes,
    defaultSpecialties,
    availableStaff,
    recentJobs,
}: TeamsShowProps) {
    const { auth } = usePage<PageProps>().props;
    const user = auth.user;

    const [editModalOpen, setEditModalOpen] = useState(false);
    const [archiveModalOpen, setArchiveModalOpen] = useState(false);
    const [staffSearch, setStaffSearch] = useState('');

    const isPreset = defaultSpecialties.includes(team.specialty || '');
    const memberIds = team.members ? team.members.map((m) => m.id) : [];

    // Edit Team Form
    const editForm = useForm({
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

    const handleUpdateTeam = (e: React.FormEvent) => {
        e.preventDefault();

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

        editForm.patch(route('teams.update', team.id), {
            onSuccess: () => {
                setEditModalOpen(false);
                confetti({
                    particleCount: 50,
                    spread: 60,
                    origin: { y: 0.6 },
                });
            },
        });
    };

    const handleArchive = () => {
        router.delete(route('teams.destroy', team.id), {
            onSuccess: () => {
                setArchiveModalOpen(false);
            },
        });
    };

    const handleRestore = () => {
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

    const isJobSquad = team.type === 'job_specific';
    const isArchived = Boolean(team.deleted_at || team.is_archived);

    const filteredStaff = availableStaff.filter((staff) => {
        if (!staffSearch) return true;
        const q = staffSearch.toLowerCase();
        return (
            staff.name.toLowerCase().includes(q) ||
            staff.email.toLowerCase().includes(q) ||
            (staff.department && staff.department.toLowerCase().includes(q))
        );
    });

    return (
        <AppLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="space-y-1">
                        <Link
                            href={route('teams.index')}
                            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-muted-foreground hover:text-foreground transition-colors group mb-1"
                        >
                            <ArrowLeft className="h-4 w-4 group-hover:-translate-x-0.5 transition-transform" />
                            <span>Back to Teams & Crews</span>
                        </Link>

                        <div className="flex flex-wrap items-center gap-2">
                            <span
                                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold text-white shadow-xs"
                                style={{ backgroundColor: team.color || '#EA580C' }}
                            >
                                {isJobSquad ? <FolderKanban className="h-3.5 w-3.5" /> : <Wrench className="h-3.5 w-3.5" />}
                                <span>{isJobSquad ? 'Job Squad' : 'Task Crew'}</span>
                            </span>

                            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground truncate max-w-xl">
                                {team.name}
                            </h1>

                            {team.specialty && (
                                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-secondary text-secondary-foreground border border-border/60">
                                    {team.specialty}
                                </span>
                            )}

                            {isArchived && (
                                <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                                    Archived Team
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                        {!isArchived ? (
                            <>
                                <Button
                                    variant="outline"
                                    onClick={() => setEditModalOpen(true)}
                                    className="gap-2 text-xs sm:text-sm font-bold h-10 border-border/80"
                                >
                                    <Edit2 className="h-4 w-4 text-primary" />
                                    <span>Edit Crew Roster</span>
                                </Button>
                                <Button
                                    variant="ghost"
                                    onClick={() => setArchiveModalOpen(true)}
                                    className="gap-2 text-xs sm:text-sm font-bold h-10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10"
                                >
                                    <Archive className="h-4 w-4" />
                                    <span>Archive Team</span>
                                </Button>
                            </>
                        ) : (
                            <Button
                                variant="outline"
                                onClick={handleRestore}
                                className="gap-2 text-xs sm:text-sm font-bold h-10 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/10"
                            >
                                <RotateCcw className="h-4 w-4" />
                                <span>Restore Team</span>
                            </Button>
                        )}
                    </div>
                </div>
            }
        >
            <Head title={`${team.name} - Team Roster - HS Creations`} />

            <div className="space-y-6">
                {/* KPI Metrics Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                    <div className="p-4 rounded-2xl border border-border/80 bg-card shadow-xs">
                        <span className="text-xs text-muted-foreground font-semibold block">Team Members</span>
                        <div className="text-2xl sm:text-3xl font-black text-foreground mt-1 flex items-center gap-2">
                            <Users className="h-6 w-6 text-primary" />
                            <span>{team.members?.length ?? 0}</span>
                        </div>
                        <span className="text-[11px] text-muted-foreground mt-0.5 block">Active personnel</span>
                    </div>

                    <div className="p-4 rounded-2xl border border-border/80 bg-card shadow-xs">
                        <span className="text-xs text-muted-foreground font-semibold block">Active Jobs</span>
                        <div className="text-2xl sm:text-3xl font-black text-[#22396F] dark:text-[#FCF1D0] mt-1 flex items-center gap-2">
                            <Clock className="h-6 w-6 text-[#22396F] dark:text-[#FCF1D0]" />
                            <span>{team.active_jobs ?? 0}</span>
                        </div>
                        <span className="text-[11px] text-muted-foreground mt-0.5 block">In progress or pending</span>
                    </div>

                    <div className="p-4 rounded-2xl border border-border/80 bg-card shadow-xs">
                        <span className="text-xs text-muted-foreground font-semibold block">Completed Orders</span>
                        <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-2">
                            <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                            <span>{team.completed_jobs ?? 0}</span>
                        </div>
                        <span className="text-[11px] text-muted-foreground mt-0.5 block">Successfully finalized</span>
                    </div>

                    <div className="p-4 rounded-2xl border border-border/80 bg-card shadow-xs">
                        <span className="text-xs text-muted-foreground font-semibold block">Lifetime Job Count</span>
                        <div className="text-2xl sm:text-3xl font-black text-foreground mt-1 flex items-center gap-2">
                            <Briefcase className="h-6 w-6 text-sky-500" />
                            <span>{team.total_jobs ?? 0}</span>
                        </div>
                        <span className="text-[11px] text-muted-foreground mt-0.5 block">All work orders assigned</span>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left Column: Team Details, Leader & Full Personnel Roster */}
                    <div className="space-y-6 lg:col-span-1">
                        {/* Profile & Info Card */}
                        <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm space-y-4">
                            <div className="flex items-center justify-between pb-3 border-b border-border/60">
                                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                                    <Briefcase className="h-4 w-4 text-primary" />
                                    <span>Team Overview</span>
                                </h3>
                                <span
                                    className="h-3 w-3 rounded-full ring-2 ring-border"
                                    style={{ backgroundColor: team.color || '#EA580C' }}
                                />
                            </div>

                            <div className="space-y-3 text-xs">
                                <div>
                                    <span className="text-muted-foreground block text-[11px] font-semibold">Specialty / Discipline:</span>
                                    <p className="font-bold text-foreground text-sm mt-0.5">
                                        {team.specialty || 'General Operations'}
                                    </p>
                                </div>

                                <div>
                                    <span className="text-muted-foreground block text-[11px] font-semibold">Classification:</span>
                                    <p className="font-semibold text-foreground mt-0.5">
                                        {isJobSquad
                                            ? 'Job Squad (Dedicated to specific work order)'
                                            : 'Task Crew (Reusable specialized discipline)'}
                                    </p>
                                </div>

                                <div>
                                    <span className="text-muted-foreground block text-[11px] font-semibold">Description & Responsibilities:</span>
                                    <p className="text-muted-foreground mt-0.5 leading-relaxed bg-accent/20 p-2.5 rounded-xl border border-border/50">
                                        {team.description || 'No detailed scope provided.'}
                                    </p>
                                </div>

                                {isJobSquad && team.job_ticket && (
                                    <div className="pt-2 border-t border-border/50">
                                        <span className="text-[11px] font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider block">
                                            Linked Work Order
                                        </span>
                                        <Link
                                            href={route('jobs.show', team.job_ticket.id)}
                                            className="font-bold text-foreground hover:text-primary mt-1 block hover:underline"
                                        >
                                            {team.job_ticket.job_number} - {team.job_ticket.client_name}
                                        </Link>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Team Leader Card */}
                        <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm space-y-3">
                            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                                <UserCheck className="h-4 w-4 text-[#EA580C]" />
                                <span>Team Foreperson / Lead</span>
                            </h3>

                            {team.leader ? (
                                <div className="flex items-center gap-3 p-3 rounded-xl bg-secondary/50 border border-border/60">
                                    <Avatar className="h-10 w-10 ring-1 ring-border">
                                        <AvatarFallback className="bg-[#22396F] text-[#FCF1D0] font-bold">
                                            {getInitials(team.leader.name)}
                                        </AvatarFallback>
                                    </Avatar>
                                    <div className="min-w-0">
                                        <Link
                                            href={route('staff.show', team.leader.id)}
                                            className="font-bold text-sm text-foreground hover:text-primary transition-colors block truncate"
                                        >
                                            {team.leader.name}
                                        </Link>
                                        <p className="text-[11px] text-muted-foreground truncate">
                                            {team.leader.department || team.leader.role} • {team.leader.email}
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <p className="text-xs text-muted-foreground italic">
                                    No designated crew leader. You can set one via Edit Crew Roster.
                                </p>
                            )}
                        </div>

                        {/* Full Personnel Roster */}
                        <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm space-y-3">
                            <div className="flex items-center justify-between pb-2 border-b border-border/60">
                                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                                    <Users className="h-4 w-4 text-primary" />
                                    <span>Roster ({team.members?.length ?? 0})</span>
                                </h3>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setEditModalOpen(true)}
                                    className="h-7 text-xs text-primary"
                                >
                                    <Edit2 className="h-3 w-3 mr-1" />
                                    Manage
                                </Button>
                            </div>

                            <div className="space-y-2 max-h-96 overflow-y-auto">
                                {team.members && team.members.length > 0 ? (
                                    team.members.map((member) => (
                                        <div
                                            key={member.id}
                                            className="flex items-center justify-between p-2.5 rounded-xl bg-secondary/30 hover:bg-secondary/60 transition-colors border border-border/50 text-xs"
                                        >
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <Avatar className="h-8 w-8 text-xs ring-1 ring-border">
                                                    <AvatarFallback className="bg-secondary text-foreground font-bold">
                                                        {getInitials(member.name)}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div className="min-w-0">
                                                    <Link
                                                        href={route('staff.show', member.id)}
                                                        className="font-bold text-foreground hover:text-primary transition-colors block truncate"
                                                    >
                                                        {member.name}
                                                    </Link>
                                                    <span className="text-[10px] text-muted-foreground block truncate">
                                                        {member.department || 'Staff Member'}
                                                    </span>
                                                </div>
                                            </div>

                                            {member.id === team.leader_id && (
                                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20 shrink-0">
                                                    Lead
                                                </span>
                                            )}
                                        </div>
                                    ))
                                ) : (
                                    <p className="text-xs text-muted-foreground italic py-2">
                                        No members added to this team yet.
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Assigned Jobs History */}
                    <div className="space-y-5 lg:col-span-2">
                        <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm space-y-4">
                            <div className="flex items-center justify-between pb-3 border-b border-border/60">
                                <div>
                                    <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                                        <Briefcase className="h-4 w-4 text-primary" />
                                        <span>Assigned Work Orders & Jobs</span>
                                    </h3>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        Jobs and tasks actively or previously assigned to this crew.
                                    </p>
                                </div>
                                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                                    {assignedJobs.length} Orders
                                </span>
                            </div>

                            {assignedJobs.length === 0 ? (
                                <div className="text-center py-12 px-4 rounded-xl border border-dashed border-border/70">
                                    <div className="mx-auto w-10 h-10 rounded-xl bg-muted text-muted-foreground flex items-center justify-center mb-2">
                                        <Briefcase className="h-5 w-5" />
                                    </div>
                                    <h4 className="text-sm font-bold text-foreground">No Jobs Assigned Yet</h4>
                                    <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1">
                                        You can assign this team directly from any Job Ticket overview or dispatch modal.
                                    </p>
                                </div>
                            ) : (
                                <div className="divide-y divide-border/60">
                                    {assignedJobs.map((job) => (
                                        <div
                                            key={job.id}
                                            onClick={() => router.visit(route(job.status === 'lead' ? 'leads.show' : 'jobs.show', job.id))}
                                            className="py-3.5 flex items-center justify-between gap-3 group cursor-pointer hover:bg-accent/30 -mx-2 px-2 rounded-xl transition-colors"
                                        >
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2 mb-1 flex-wrap">
                                                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-accent text-accent-foreground border border-border/60">
                                                        {job.job_number}
                                                    </span>
                                                    <PriorityBadge priority={job.priority} />
                                                    <StatusBadge status={job.status} />
                                                    {job.current_stage && (
                                                        <span
                                                            className="text-[10px] font-semibold px-2 py-0.5 rounded-full text-white"
                                                            style={{ backgroundColor: job.current_stage.color || '#EA580C' }}
                                                        >
                                                            {job.current_stage.name}
                                                        </span>
                                                    )}
                                                </div>

                                                <h4 className="font-bold text-sm text-foreground group-hover:text-primary transition-colors truncate">
                                                    {job.title}
                                                </h4>

                                                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground mt-0.5">
                                                    <span className="font-semibold text-foreground">{job.client_name}</span>
                                                    {job.service_type && (
                                                        <span>• {job.service_type}</span>
                                                    )}
                                                    {job.due_date && (
                                                        <span className="flex items-center gap-1">
                                                            <Calendar className="h-3 w-3" />
                                                            <span>Due: {formatDate(job.due_date)}</span>
                                                        </span>
                                                    )}
                                                    {job.assigned_user && (
                                                        <span className="flex items-center gap-1 text-primary">
                                                            <UserCheck className="h-3 w-3" />
                                                            <span>{job.assigned_user.name}</span>
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                className="h-8 px-2 text-xs font-bold gap-1 text-primary shrink-0 group-hover:bg-primary group-hover:text-primary-foreground transition-all"
                                            >
                                                <span>View</span>
                                                <ArrowUpRight className="h-3.5 w-3.5" />
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Edit Team Modal */}
            <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-lg font-black">
                            <span className="p-2 rounded-xl bg-primary/10 text-primary">
                                <Edit2 className="h-5 w-5" />
                            </span>
                            Edit Crew: {team.name}
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Update crew name, specialty, designated lead foreperson, and assigned roster.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdateTeam} className="space-y-4 pt-2">
                        {/* Name & Type */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="show_edit_team_name" className="text-xs font-bold">Team Name *</Label>
                                <Input
                                    id="show_edit_team_name"
                                    value={editForm.data.name}
                                    onChange={(e) => editForm.setData('name', e.target.value)}
                                    required
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="show_edit_team_type" className="text-xs font-bold">Team Type *</Label>
                                <select
                                    id="show_edit_team_type"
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
                                <Label htmlFor="show_edit_specialty" className="text-xs font-bold">Specialty</Label>
                                <select
                                    id="show_edit_specialty"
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
                                    <Label htmlFor="show_edit_custom_specialty" className="text-xs font-bold">Custom Specialty</Label>
                                    <Input
                                        id="show_edit_custom_specialty"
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

                        {/* Leader Selection */}
                        <div className="space-y-1.5">
                            <Label htmlFor="show_edit_leader" className="text-xs font-bold">Team Leader / Foreperson</Label>
                            <select
                                id="show_edit_leader"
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

                        {/* Description */}
                        <div className="space-y-1.5">
                            <Label htmlFor="show_edit_desc" className="text-xs font-bold">Crew Description</Label>
                            <Textarea
                                id="show_edit_desc"
                                rows={2}
                                value={editForm.data.description}
                                onChange={(e) => editForm.setData('description', e.target.value)}
                                className="text-xs rounded-xl resize-none"
                            />
                        </div>

                        {/* Assign Members Section */}
                        <div className="space-y-2 pt-2 border-t border-border/70">
                            <div className="flex items-center justify-between">
                                <div>
                                    <Label className="text-xs font-bold">Team Personnel Roster</Label>
                                    <p className="text-[11px] text-muted-foreground">
                                        Selected: <strong>{editForm.data.member_ids.length}</strong> members
                                    </p>
                                </div>

                                <Input
                                    type="search"
                                    placeholder="Filter staff..."
                                    value={staffSearch}
                                    onChange={(e) => setStaffSearch(e.target.value)}
                                    className="h-8 w-44 text-xs rounded-lg"
                                />
                            </div>

                            <div className="max-h-48 overflow-y-auto space-y-1 rounded-xl border border-border/80 p-2 bg-secondary/30">
                                {filteredStaff.map((staff) => {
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
                                <Save className="h-4 w-4" />
                                <span>{editForm.processing ? 'Saving...' : 'Save Changes'}</span>
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Archive Confirmation Modal */}
            <Dialog open={archiveModalOpen} onOpenChange={setArchiveModalOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
                            <Archive className="h-5 w-5" />
                            Archive Crew: {team.name}?
                        </DialogTitle>
                        <DialogDescription className="text-xs leading-relaxed pt-2">
                            Archiving this team safely deactivates it without deleting any data. All past job order assignments and history logs are preserved.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300">
                        <strong className="block mb-1">Zero Data Loss:</strong>
                        Active jobs currently assigned to this team will keep their team association. You can restore this team at any time.
                    </div>

                    <DialogFooter className="gap-2">
                        <Button variant="outline" onClick={() => setArchiveModalOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            onClick={handleArchive}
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
