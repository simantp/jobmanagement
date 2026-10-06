import React, { useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps, PaginatedData, User, PermissionDefinition } from '@/types';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { Label } from '@/Components/ui/label';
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
    UserPlus,
    Mail,
    Briefcase,
    Shield,
    Sparkles,
    Search,
    Edit2,
    Trash2,
    Archive,
    ArchiveRestore,
    KeyRound,
    AlertCircle,
    UserCheck,
    Check,
    CheckSquare,
    Square,
    RotateCcw,
    Layers,
    Lock,
    Eye,
    ChevronRight,
    Building2,
    Calendar,
    Activity,
    CheckCircle2,
    XCircle,
    List,
    LayoutGrid,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';

interface StaffIndexProps {
    staffMembers: PaginatedData<User & { total_jobs?: number; active_jobs?: number; completed_jobs?: number }>;
    filters?: {
        role?: string;
        search?: string;
        archived?: boolean;
    };
    counts?: {
        total: number;
        admins: number;
        staff: number;
        active: number;
        archived?: number;
    };
    availablePermissions?: PermissionDefinition[];
    defaultPermissions?: string[];
    departmentPresets?: string[];
}

export default function StaffIndex({
    staffMembers,
    filters = { role: 'all', search: '', archived: false },
    counts = { total: staffMembers.total, admins: 0, staff: staffMembers.total, active: 0, archived: 0 },
    availablePermissions = [],
    defaultPermissions = [],
    departmentPresets = [],
}: StaffIndexProps) {
    const { auth } = usePage<PageProps>().props;
    const currentUser = auth.user;

    const [addModalOpen, setAddModalOpen] = useState(false);
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<User | null>(null);
    const [detailModalOpen, setDetailModalOpen] = useState(false);
    const [selectedUser, setSelectedUser] = useState<User | null>(null);
    const [archiveModalOpen, setArchiveModalOpen] = useState(false);
    const [userToArchive, setUserToArchive] = useState<User | null>(null);

    const [searchTerm, setSearchTerm] = useState(filters.search || '');
    const currentRole = filters.role || 'all';
    const isArchivedView = Boolean(filters.archived);

    // Group available permissions by group
    const permissionGroups = availablePermissions.reduce<Record<string, PermissionDefinition[]>>((acc, perm) => {
        if (!acc[perm.group]) {
            acc[perm.group] = [];
        }
        acc[perm.group].push(perm);
        return acc;
    }, {});

    // Add User Form (phone removed)
    const addForm = useForm({
        name: '',
        email: '',
        password: '',
        role: 'staff' as 'admin' | 'staff',
        department: '',
        permissions: defaultPermissions.length > 0 ? defaultPermissions : [] as string[],
    });

    // Edit User Form (phone and password reset removed)
    const editForm = useForm({
        name: '',
        email: '',
        role: 'staff' as 'admin' | 'staff',
        department: '',
        is_active: true,
        permissions: [] as string[],
    });

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(
            route('staff.index'),
            {
                role: currentRole !== 'all' ? currentRole : undefined,
                search: searchTerm || undefined,
                archived: isArchivedView ? 'true' : undefined,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleRoleChange = (newRole: string) => {
        router.get(
            route('staff.index'),
            {
                role: newRole,
                search: searchTerm || undefined,
                archived: isArchivedView ? 'true' : undefined,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleArchiveToggle = (showArchived: boolean) => {
        router.get(
            route('staff.index'),
            {
                role: currentRole !== 'all' ? currentRole : undefined,
                search: searchTerm || undefined,
                archived: showArchived ? 'true' : undefined,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleCreateUser = (e: React.FormEvent) => {
        e.preventDefault();
        addForm.post(route('staff.store'), {
            onSuccess: () => {
                setAddModalOpen(false);
                addForm.reset();
                addForm.setData('permissions', defaultPermissions);
                confetti({
                    particleCount: 40,
                    spread: 60,
                    origin: { y: 0.6 },
                });
            },
        });
    };

    const handleOpenEdit = (user: User) => {
        setEditingUser(user);
        const userPerms = Array.isArray(user.permissions)
            ? user.permissions
            : (user.role === 'admin'
                ? availablePermissions.map((p) => p.key)
                : defaultPermissions);

        editForm.setData({
            name: user.name,
            email: user.email,
            role: (user.role as 'admin' | 'staff') || 'staff',
            department: user.department || '',
            is_active: Boolean(user.is_active),
            permissions: userPerms,
        });
        setEditModalOpen(true);
    };

    const handleOpenDetail = (user: User) => {
        setSelectedUser(user);
        setDetailModalOpen(true);
    };

    const handleUpdateUser = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingUser) return;

        editForm.patch(route('staff.update', editingUser.id), {
            onSuccess: () => {
                setEditModalOpen(false);
                setEditingUser(null);
                // Also update selectedUser if viewing details
                if (selectedUser?.id === editingUser.id) {
                    setSelectedUser({
                        ...selectedUser,
                        name: editForm.data.name,
                        email: editForm.data.email,
                        role: editForm.data.role,
                        department: editForm.data.department,
                        is_active: editForm.data.is_active,
                        permissions: editForm.data.permissions,
                    });
                }
            },
        });
    };

    // Permission toggle helper for forms
    const togglePermission = (
        currentList: string[],
        setList: (perms: string[]) => void,
        key: string
    ) => {
        if (currentList.includes(key)) {
            setList(currentList.filter((k) => k !== key));
        } else {
            setList([...currentList, key]);
        }
    };

    const handleToggleStatus = (member: User) => {
        router.patch(
            route('staff.toggle', member.id),
            {},
            { preserveScroll: true }
        );
    };

    const handleConfirmArchive = () => {
        if (!userToArchive) return;
        router.delete(route('staff.destroy', userToArchive.id), {
            onSuccess: () => {
                setArchiveModalOpen(false);
                setUserToArchive(null);
            },
        });
    };

    const handleRestore = (member: User) => {
        router.patch(
            route('staff.restore', member.id),
            {},
            { preserveScroll: true }
        );
    };

    const getInitials = (name: string) => {
        return name
            .split(' ')
            .map((n) => n[0])
            .join('')
            .toUpperCase()
            .substring(0, 2);
    };

    return (
        <AppLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2.5">
                            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
                                <span className="p-2 rounded-xl bg-primary/10 text-primary">
                                    <Users className="h-5 w-5 sm:h-6 sm:w-6" />
                                </span>
                                Team & User Directory
                            </h1>
                            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                                {counts.total} Members
                            </span>
                        </div>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                            Full administrative management of administrators, field technicians, credentials, and access roles.
                        </p>
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap">
                        <Link href={route('teams.index')}>
                            <Button variant="outline" className="gap-2 font-bold text-xs sm:text-sm h-10 border-border/80 hover:bg-[#85ABAB]/10 shadow-xs">
                                <Briefcase className="h-4 w-4 text-[#C78F57]" />
                                <span>Teams & Crews</span>
                            </Button>
                        </Link>
                        <Button
                            variant="glow"
                            onClick={() => {
                                addForm.reset();
                                setAddModalOpen(true);
                            }}
                            className="gap-2 shrink-0 font-bold text-xs sm:text-sm h-10 shadow-sm"
                        >
                            <UserPlus className="h-4 w-4" />
                            <span>Add Team Member</span>
                        </Button>
                    </div>
                </div>
            }
        >
            <Head title="Team & User Management - HS Creations" />

            <div className="space-y-6">
                {/* Section Navigation Tabs: Staff Members vs Teams & Crews */}
                <div className="flex items-center gap-2 border-b border-border/70 pb-3">
                    <Link
                        href={route('staff.index')}
                        className="px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 bg-[#1F3345] text-[#F0EDE5] shadow-sm"
                    >
                        <Users className="h-4 w-4 text-[#85ABAB]" />
                        <span>Staff Directory</span>
                        <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-[#B54745] text-white font-extrabold">{counts.total}</span>
                    </Link>
                    <Link
                        href={route('teams.index')}
                        className="px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 text-muted-foreground hover:text-foreground hover:bg-[#85ABAB]/10"
                    >
                        <Briefcase className="h-4 w-4 text-[#C78F57]" />
                        <span>Teams & Crews</span>
                    </Link>
                </div>

                {/* Filter and Search Bar */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3 rounded-2xl border border-border/80 bg-card/60 backdrop-blur-md shadow-sm">
                    <div className="flex items-center gap-2 flex-wrap">
                        {/* Active vs Archived View Switcher */}
                        <div className="flex items-center gap-1 p-1 rounded-xl bg-secondary/80 border border-border/70">
                            <button
                                type="button"
                                onClick={() => handleArchiveToggle(false)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
                                    !isArchivedView
                                        ? 'bg-card text-foreground shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                <Users className="h-3.5 w-3.5 text-primary" />
                                <span>Active Team ({counts.total})</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => handleArchiveToggle(true)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
                                    isArchivedView
                                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                <Archive className="h-3.5 w-3.5 text-amber-500" />
                                <span>Archived ({counts.archived ?? 0})</span>
                            </button>
                        </div>

                        {/* Role Filter Tabs */}
                        <div className="flex items-center gap-1 p-1 rounded-xl bg-secondary/80 border border-border/70 overflow-x-auto">
                            <button
                                type="button"
                                onClick={() => handleRoleChange('all')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                                    currentRole === 'all'
                                        ? 'bg-card text-foreground shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                All
                            </button>
                            <button
                                type="button"
                                onClick={() => handleRoleChange('admin')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
                                    currentRole === 'admin'
                                        ? 'bg-card text-[#B91C1C] dark:text-red-400 shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                <Shield className="h-3.5 w-3.5" />
                                <span>Admins</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => handleRoleChange('staff')}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap ${
                                    currentRole === 'staff'
                                        ? 'bg-card text-[#EA580C] dark:text-orange-400 shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                            >
                                <UserCheck className="h-3.5 w-3.5" />
                                <span>Staff</span>
                            </button>
                        </div>
                    </div>

                    {/* Search Field */}
                    <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            type="text"
                            placeholder="Search by name, email, department..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="pl-9 pr-20 h-9 rounded-xl text-xs bg-background/50 border-border/70"
                        />
                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchTerm('');
                                    router.get(
                                        route('staff.index'),
                                        {
                                            role: currentRole !== 'all' ? currentRole : undefined,
                                            archived: isArchivedView ? 'true' : undefined,
                                        },
                                        { replace: true }
                                    );
                                }}
                                className="absolute right-12 top-1/2 -translate-y-1/2 text-[11px] text-muted-foreground hover:text-foreground font-semibold px-1"
                            >
                                Clear
                            </button>
                        )}
                        <Button
                            type="submit"
                            size="sm"
                            variant="secondary"
                            className="absolute right-1 top-1/2 -translate-y-1/2 h-7 px-2.5 text-xs font-bold rounded-lg"
                        >
                            Search
                        </Button>
                    </form>
                </div>

                {/* ARCHIVED VAULT BANNER */}
                {isArchivedView && (
                    <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-3 text-amber-900 dark:text-amber-200">
                        <div className="flex items-center gap-2.5">
                            <Archive className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                            <p className="text-xs">
                                <strong className="font-semibold">Archived Staff Vault:</strong> Accounts are archived safely with zero data loss. All historical job records, notes, and permissions are preserved and can be unarchived at any time.
                            </p>
                        </div>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => handleArchiveToggle(false)}
                            className="text-xs font-bold text-amber-700 dark:text-amber-300 border-amber-500/30 hover:bg-amber-500/10 shrink-0"
                        >
                            Back to Active Team
                        </Button>
                    </div>
                )}

                {/* Team Members List */}
                {staffMembers.data.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border/80 p-12 text-center bg-card/40">
                        {isArchivedView ? (
                            <Archive className="h-10 w-10 text-amber-500/60 mx-auto mb-3" />
                        ) : (
                            <Users className="h-10 w-10 text-muted-foreground/60 mx-auto mb-3" />
                        )}
                        <h3 className="text-base font-bold text-foreground">
                            {isArchivedView ? 'No archived team members' : 'No users found'}
                        </h3>
                        <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                            {isArchivedView
                                ? 'There are currently no archived team members. All accounts are active.'
                                : 'No team members match your current role filter or search criteria.'}
                        </p>
                        {isArchivedView && (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleArchiveToggle(false)}
                                className="mt-4 text-xs font-bold gap-1.5"
                            >
                                <Users className="h-3.5 w-3.5 text-primary" />
                                <span>View Active Directory</span>
                            </Button>
                        )}
                    </div>
                ) : (
                    <div className="rounded-2xl border border-border/80 bg-card overflow-hidden shadow-sm">
                        <div className="p-4 border-b border-border/60 bg-muted/20 flex items-center justify-between">
                            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                                <List className="h-4 w-4 text-primary" />
                                Staff Members Directory ({staffMembers.data.length})
                            </span>
                            <span className="text-xs text-muted-foreground hidden sm:inline">
                                Click any team member to view full details & authorized duties
                            </span>
                        </div>

                        <div className="divide-y divide-border/60">
                            {staffMembers.data.map((member, idx) => {
                                const isMe = currentUser?.id === member.id;
                                const initials = getInitials(member.name);
                                const isAdminRole = member.role === 'admin';

                                return (
                                    <motion.div
                                        key={member.id}
                                        initial={{ opacity: 0, y: 6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: idx * 0.02, duration: 0.15 }}
                                        onClick={() => router.visit(route('staff.show', member.id))}
                                        className="group p-4 hover:bg-accent/40 cursor-pointer transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
                                    >
                                        {/* Member Identity & Department */}
                                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                                            <Avatar
                                                className={`h-11 w-11 text-xs font-bold ring-2 shrink-0 ${
                                                    isAdminRole
                                                        ? 'ring-[#B91C1C]/40 text-white'
                                                        : 'ring-[#EA580C]/40 text-white'
                                                }`}
                                            >
                                                <AvatarFallback
                                                    className={
                                                        isAdminRole
                                                            ? 'bg-gradient-to-tr from-[#991B1B] to-[#DC2626] text-white font-bold'
                                                            : 'bg-gradient-to-tr from-[#B91C1C] to-[#EA580C] text-white font-bold'
                                                    }
                                                >
                                                    {initials}
                                                </AvatarFallback>
                                            </Avatar>

                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <h3 className="font-bold text-sm text-foreground group-hover:text-primary transition-colors truncate">
                                                        {member.name}
                                                    </h3>
                                                    {isMe && (
                                                        <span className="text-[9px] px-1.5 py-0.2 rounded font-black uppercase bg-primary/20 text-primary">
                                                            You
                                                        </span>
                                                    )}
                                                    <span
                                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                                            isAdminRole
                                                                ? 'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20'
                                                                : 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20'
                                                        }`}
                                                    >
                                                        {isAdminRole ? <Shield className="h-3 w-3" /> : <UserCheck className="h-3 w-3" />}
                                                        <span>{isAdminRole ? 'Admin' : 'Staff'}</span>
                                                    </span>
                                                    {member.is_archived ? (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                                            <Archive className="h-3 w-3" />
                                                            <span>Archived</span>
                                                        </span>
                                                    ) : (
                                                        <span
                                                            className={`inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-semibold uppercase ${
                                                                member.is_active
                                                                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                                                    : 'bg-muted text-muted-foreground'
                                                            }`}
                                                        >
                                                            {member.is_active ? 'Active' : 'Inactive'}
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1 flex-wrap">
                                                    <div className="flex items-center gap-1.5 truncate">
                                                        <Mail className="h-3.5 w-3.5 text-primary/70 shrink-0" />
                                                        <span className="truncate">{member.email}</span>
                                                    </div>
                                                    <span className="text-border hidden sm:inline">•</span>
                                                    <div className="flex items-center gap-1.5 truncate">
                                                        <Building2 className="h-3.5 w-3.5 text-primary/70 shrink-0" />
                                                        <span className="truncate">
                                                            {member.department || (isAdminRole ? 'System Administration' : 'Field Operations')}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Work Stats & Duties Badges */}
                                        <div className="flex items-center gap-5 shrink-0 justify-between md:justify-end">
                                            {/* Duties summary */}
                                            <div className="hidden lg:flex items-center gap-1.5 text-xs">
                                                <KeyRound className="h-3.5 w-3.5 text-primary/70 shrink-0" />
                                                {isAdminRole ? (
                                                    <span className="font-semibold text-[11px] text-red-600 dark:text-red-400 bg-red-500/10 px-2 py-0.5 rounded-md">
                                                        All Privileges
                                                    </span>
                                                ) : (
                                                    <span className="font-semibold text-[11px] text-orange-600 dark:text-orange-400 bg-orange-500/10 px-2 py-0.5 rounded-md">
                                                        {Array.isArray(member.permissions) ? member.permissions.length : (defaultPermissions?.length || 0)} Duties
                                                    </span>
                                                )}
                                            </div>

                                            {/* Jobs KPI */}
                                            <div className="flex items-center gap-3 text-xs bg-accent/20 px-3 py-1.5 rounded-xl border border-border/50">
                                                <div>
                                                    <span className="font-bold text-foreground text-xs block text-center leading-none">
                                                        {member.active_jobs || 0}
                                                    </span>
                                                    <span className="text-[9px] text-muted-foreground uppercase font-semibold">Active</span>
                                                </div>
                                                <div className="h-4 w-px bg-border/80" />
                                                <div>
                                                    <span className="font-bold text-foreground text-xs block text-center leading-none">
                                                        {member.completed_jobs || 0}
                                                    </span>
                                                    <span className="text-[9px] text-muted-foreground uppercase font-semibold">Done</span>
                                                </div>
                                            </div>

                                            {/* Action buttons (Row click stops propagation so buttons execute directly) */}
                                            {isArchivedView ? (
                                                <div
                                                    className="flex items-center gap-1.5"
                                                    onClick={(e) => e.stopPropagation()}
                                                >
                                                    <Button
                                                        variant="secondary"
                                                        size="sm"
                                                        onClick={() => router.visit(route('staff.show', member.id))}
                                                        className="h-8 px-2.5 text-xs font-semibold rounded-lg gap-1.5"
                                                        title="Inspect archived details & history"
                                                    >
                                                        <Eye className="h-3.5 w-3.5 text-primary" />
                                                        <span className="hidden sm:inline">Details</span>
                                                    </Button>

                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => handleRestore(member)}
                                                        className="h-8 px-3 text-xs font-bold rounded-lg gap-1.5 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 shadow-xs"
                                                        title="Unarchive staff member and restore account"
                                                    >
                                                        <RotateCcw className="h-3.5 w-3.5" />
                                                        <span>Unarchive</span>
                                                    </Button>

                                                    <ChevronRight className="h-4 w-4 text-muted-foreground/50 group-hover:text-primary transition-colors shrink-0 ml-1 hidden sm:block" />
                                                </div>
                                            ) : (
                                                <div
                                                    className="flex items-center gap-1.5"
                                                    onClick={(e) => e.stopPropagation()}
                                                >
                                                    <Button
                                                        variant="secondary"
                                                        size="sm"
                                                        onClick={() => router.visit(route('staff.show', member.id))}
                                                        className="h-8 px-2.5 text-xs font-semibold rounded-lg gap-1.5"
                                                        title="Manage staff details"
                                                    >
                                                        <Eye className="h-3.5 w-3.5 text-primary" />
                                                        <span className="hidden sm:inline">Manage</span>
                                                    </Button>

                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => handleOpenEdit(member)}
                                                        className="h-8 px-2.5 text-xs font-semibold rounded-lg gap-1 border-border/80 hover:bg-accent"
                                                        title="Edit user details and permissions"
                                                    >
                                                        <Edit2 className="h-3 w-3" />
                                                        <span className="hidden sm:inline">Edit</span>
                                                    </Button>

                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => handleToggleStatus(member)}
                                                        disabled={isMe}
                                                        className={`h-8 px-2 text-[11px] font-semibold rounded-lg ${
                                                            member.is_active
                                                                ? 'text-muted-foreground hover:text-destructive'
                                                                : 'text-emerald-600 hover:text-emerald-700'
                                                        }`}
                                                        title={isMe ? 'Cannot deactivate yourself' : member.is_active ? 'Deactivate account' : 'Activate account'}
                                                    >
                                                        {member.is_active ? 'Deactivate' : 'Activate'}
                                                    </Button>

                                                    {!isMe && (
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => {
                                                                setUserToArchive(member);
                                                                setArchiveModalOpen(true);
                                                            }}
                                                            className="h-8 w-8 text-muted-foreground hover:text-amber-600 hover:bg-amber-500/10 rounded-lg"
                                                            title="Archive staff member (Safe)"
                                                        >
                                                            <Archive className="h-3.5 w-3.5" />
                                                        </Button>
                                                    )}

                                                    <ChevronRight className="h-4 w-4 text-muted-foreground/50 group-hover:text-primary transition-colors shrink-0 ml-1 hidden sm:block" />
                                                </div>
                                            )}
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* Pagination */}
                {staffMembers.links && staffMembers.links.length > 3 && (
                    <div className="flex items-center justify-center gap-1.5 pt-2">
                        {staffMembers.links.map((link, idx) => (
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

            {/* MODAL 1: ADD TEAM MEMBER */}
            <Dialog open={addModalOpen} onOpenChange={setAddModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-lg font-bold">
                            <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                                <UserPlus className="h-4 w-4" />
                            </div>
                            Register Team Member
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Create an account with either full Administrator privileges or Field Staff specialist access.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleCreateUser} className="space-y-4 pt-2">
                        {/* Role selection radio buttons */}
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold">Access Role</Label>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => addForm.setData('role', 'admin')}
                                    className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2 ${
                                        addForm.data.role === 'admin'
                                            ? 'border-[#B91C1C] bg-[#B91C1C]/10 text-foreground ring-1 ring-[#B91C1C]'
                                            : 'border-border/80 bg-accent/20 text-muted-foreground hover:bg-accent/40'
                                    }`}
                                >
                                    <Shield className="h-4 w-4 text-[#B91C1C]" />
                                    <div>
                                        <p className="text-xs font-bold leading-tight">Administrator</p>
                                        <p className="text-[10px] text-muted-foreground">Full access</p>
                                    </div>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => addForm.setData('role', 'staff')}
                                    className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2 ${
                                        addForm.data.role === 'staff'
                                            ? 'border-[#EA580C] bg-[#EA580C]/10 text-foreground ring-1 ring-[#EA580C]'
                                            : 'border-border/80 bg-accent/20 text-muted-foreground hover:bg-accent/40'
                                    }`}
                                >
                                    <UserCheck className="h-4 w-4 text-[#EA580C]" />
                                    <div>
                                        <p className="text-xs font-bold leading-tight">Staff Specialist</p>
                                        <p className="text-[10px] text-muted-foreground">Field technician</p>
                                    </div>
                                </button>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="add_name" className="text-xs font-bold">Full Name</Label>
                            <Input
                                id="add_name"
                                value={addForm.data.name}
                                onChange={(e) => addForm.setData('name', e.target.value)}
                                placeholder="e.g. Alex Morgan"
                                required
                            />
                            {addForm.errors.name && (
                                <p className="text-xs text-destructive">{addForm.errors.name}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="add_email" className="text-xs font-bold">Email Address (Login)</Label>
                            <Input
                                id="add_email"
                                type="email"
                                value={addForm.data.email}
                                onChange={(e) => addForm.setData('email', e.target.value)}
                                placeholder="alex@hscreations.com.au"
                                required
                            />
                            {addForm.errors.email && (
                                <p className="text-xs text-destructive">{addForm.errors.email}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="add_password" className="text-xs font-bold">Initial Password</Label>
                            <Input
                                id="add_password"
                                type="password"
                                value={addForm.data.password}
                                onChange={(e) => addForm.setData('password', e.target.value)}
                                placeholder="Minimum 8 characters"
                                required
                            />
                            {addForm.errors.password && (
                                <p className="text-xs text-destructive">{addForm.errors.password}</p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="add_dept" className="text-xs font-bold">Department</Label>
                                <Input
                                    id="add_dept"
                                    value={addForm.data.department}
                                    onChange={(e) => addForm.setData('department', e.target.value)}
                                    placeholder="e.g. Signage Production"
                                />
                            </div>

                            {/* Department Quick Presets */}
                            {departmentPresets.length > 0 && (
                                <div className="pt-0.5">
                                    <p className="text-[10px] font-semibold text-muted-foreground mb-1.5">Quick Department Presets:</p>
                                    <div className="flex flex-wrap gap-1.5">
                                        {departmentPresets.map((preset) => {
                                            const isSelected = addForm.data.department === preset;
                                            return (
                                                <button
                                                    key={preset}
                                                    type="button"
                                                    onClick={() => addForm.setData('department', preset)}
                                                    className={`px-2 py-0.5 text-[11px] rounded-md border transition-all ${
                                                        isSelected
                                                            ? 'border-primary bg-primary/10 text-primary font-bold'
                                                            : 'border-border/60 bg-accent/20 text-muted-foreground hover:bg-accent hover:text-foreground'
                                                    }`}
                                                >
                                                    {preset}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* PERMISSION ALLOCATION / DUTIES MANAGEMENT */}
                        <div className="pt-2 border-t border-border/80 space-y-2.5">
                            <div className="flex items-center justify-between">
                                <div>
                                    <Label className="text-xs font-bold flex items-center gap-1.5">
                                        <Shield className="h-3.5 w-3.5 text-primary" />
                                        <span>Duties & Permissions Management</span>
                                    </Label>
                                    <p className="text-[11px] text-muted-foreground">
                                        Select the specific duties this member can perform.
                                    </p>
                                </div>

                                {addForm.data.role !== 'admin' && (
                                    <div className="flex items-center gap-1 text-[11px]">
                                        <button
                                            type="button"
                                            onClick={() => addForm.setData('permissions', availablePermissions.map((p) => p.key))}
                                            className="px-2 py-0.5 rounded text-primary hover:bg-primary/10 font-semibold"
                                        >
                                            Select All
                                        </button>
                                        <span className="text-muted-foreground">|</span>
                                        <button
                                            type="button"
                                            onClick={() => addForm.setData('permissions', [])}
                                            className="px-2 py-0.5 rounded text-muted-foreground hover:bg-muted font-semibold"
                                        >
                                            Clear
                                        </button>
                                        <span className="text-muted-foreground">|</span>
                                        <button
                                            type="button"
                                            onClick={() => addForm.setData('permissions', defaultPermissions)}
                                            className="px-2 py-0.5 rounded text-muted-foreground hover:bg-muted font-semibold flex items-center gap-1"
                                            title="Reset to default staff permissions"
                                        >
                                            <RotateCcw className="h-2.5 w-2.5" />
                                            <span>Default</span>
                                        </button>
                                    </div>
                                )}
                            </div>

                            {addForm.data.role === 'admin' ? (
                                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs flex items-center gap-2.5 text-red-700 dark:text-red-300">
                                    <Lock className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                                    <span>
                                        <strong>Full Administrator Privileges:</strong> Administrators have unrestricted access to all actions, quotes, leads, settings, and staff management automatically.
                                    </span>
                                </div>
                            ) : (
                                <div className="max-h-56 overflow-y-auto space-y-3 pr-1 border border-border/60 rounded-xl p-2.5 bg-accent/10">
                                    {Object.entries(permissionGroups).map(([groupName, perms]) => (
                                        <div key={groupName} className="space-y-1.5">
                                            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground px-1 flex items-center gap-1">
                                                <Layers className="h-3 w-3 text-primary/70" />
                                                <span>{groupName}</span>
                                            </div>
                                            <div className="grid grid-cols-1 gap-1.5">
                                                {perms.map((perm) => {
                                                    const isChecked = addForm.data.permissions.includes(perm.key);
                                                    return (
                                                        <label
                                                            key={perm.key}
                                                            onClick={() =>
                                                                togglePermission(
                                                                    addForm.data.permissions,
                                                                    (next) => addForm.setData('permissions', next),
                                                                    perm.key
                                                                )
                                                            }
                                                            className={`flex items-start gap-2.5 p-2 rounded-lg border text-left cursor-pointer transition-all select-none ${
                                                                isChecked
                                                                    ? 'border-primary/50 bg-primary/5 text-foreground'
                                                                    : 'border-border/50 bg-card/60 text-muted-foreground hover:bg-accent/40'
                                                            }`}
                                                        >
                                                            <div className="pt-0.5">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={isChecked}
                                                                    onChange={() => {}} // handled by label onClick
                                                                    className="h-4 w-4 rounded border-border text-primary focus:ring-primary cursor-pointer"
                                                                />
                                                            </div>
                                                            <div className="min-w-0 flex-1">
                                                                <p className="text-xs font-bold leading-snug text-foreground flex items-center justify-between">
                                                                    <span>{perm.label}</span>
                                                                </p>
                                                                <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                                                                    {perm.description}
                                                                </p>
                                                            </div>
                                                        </label>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <DialogFooter className="pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setAddModalOpen(false)}
                                disabled={addForm.processing}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" variant="glow" disabled={addForm.processing}>
                                {addForm.processing ? 'Registering...' : 'Register User'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* MODAL 2: EDIT USER DETAILS & PERMISSIONS */}
            <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-lg font-bold">
                            <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                                <Edit2 className="h-4 w-4" />
                            </div>
                            Edit User & Permissions
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Modify credentials, access role, or set a new password for {editingUser?.name}.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdateUser} className="space-y-4 pt-2">
                        {/* Role selection radio buttons */}
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold">Assigned Role</Label>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => editForm.setData('role', 'admin')}
                                    className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2 ${
                                        editForm.data.role === 'admin'
                                            ? 'border-[#B91C1C] bg-[#B91C1C]/10 text-foreground ring-1 ring-[#B91C1C]'
                                            : 'border-border/80 bg-accent/20 text-muted-foreground hover:bg-accent/40'
                                    }`}
                                >
                                    <Shield className="h-4 w-4 text-[#B91C1C]" />
                                    <div>
                                        <p className="text-xs font-bold leading-tight">Administrator</p>
                                        <p className="text-[10px] text-muted-foreground">Full access</p>
                                    </div>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => editForm.setData('role', 'staff')}
                                    className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-2 ${
                                        editForm.data.role === 'staff'
                                            ? 'border-[#EA580C] bg-[#EA580C]/10 text-foreground ring-1 ring-[#EA580C]'
                                            : 'border-border/80 bg-accent/20 text-muted-foreground hover:bg-accent/40'
                                    }`}
                                >
                                    <UserCheck className="h-4 w-4 text-[#EA580C]" />
                                    <div>
                                        <p className="text-xs font-bold leading-tight">Staff Specialist</p>
                                        <p className="text-[10px] text-muted-foreground">Field technician</p>
                                    </div>
                                </button>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit_name" className="text-xs font-bold">Full Name</Label>
                            <Input
                                id="edit_name"
                                value={editForm.data.name}
                                onChange={(e) => editForm.setData('name', e.target.value)}
                                required
                            />
                            {editForm.errors.name && (
                                <p className="text-xs text-destructive">{editForm.errors.name}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit_email" className="text-xs font-bold">Email Address</Label>
                            <Input
                                id="edit_email"
                                type="email"
                                value={editForm.data.email}
                                onChange={(e) => editForm.setData('email', e.target.value)}
                                required
                            />
                            {editForm.errors.email && (
                                <p className="text-xs text-destructive">{editForm.errors.email}</p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit_dept" className="text-xs font-bold">Department</Label>
                                <Input
                                    id="edit_dept"
                                    value={editForm.data.department}
                                    onChange={(e) => editForm.setData('department', e.target.value)}
                                    placeholder="e.g. Signage Production"
                                />
                            </div>

                            {/* Department Quick Presets */}
                            {departmentPresets.length > 0 && (
                                <div className="pt-0.5">
                                    <p className="text-[10px] font-semibold text-muted-foreground mb-1.5">Quick Department Presets:</p>
                                    <div className="flex flex-wrap gap-1.5">
                                        {departmentPresets.map((preset) => {
                                            const isSelected = editForm.data.department === preset;
                                            return (
                                                <button
                                                    key={preset}
                                                    type="button"
                                                    onClick={() => editForm.setData('department', preset)}
                                                    className={`px-2 py-0.5 text-[11px] rounded-md border transition-all ${
                                                        isSelected
                                                            ? 'border-primary bg-primary/10 text-primary font-bold'
                                                            : 'border-border/60 bg-accent/20 text-muted-foreground hover:bg-accent hover:text-foreground'
                                                    }`}
                                                >
                                                    {preset}
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* PERMISSION ALLOCATION / DUTIES MANAGEMENT */}
                        <div className="pt-2 border-t border-border/80 space-y-2.5">
                            <div className="flex items-center justify-between">
                                <div>
                                    <Label className="text-xs font-bold flex items-center gap-1.5">
                                        <Shield className="h-3.5 w-3.5 text-primary" />
                                        <span>Duties & Permissions Management</span>
                                    </Label>
                                    <p className="text-[11px] text-muted-foreground">
                                        Tick the specific duties this member can perform.
                                    </p>
                                </div>

                                {editForm.data.role !== 'admin' && (
                                    <div className="flex items-center gap-1 text-[11px]">
                                        <button
                                            type="button"
                                            onClick={() => editForm.setData('permissions', availablePermissions.map((p) => p.key))}
                                            className="px-2 py-0.5 rounded text-primary hover:bg-primary/10 font-semibold"
                                        >
                                            Select All
                                        </button>
                                        <span className="text-muted-foreground">|</span>
                                        <button
                                            type="button"
                                            onClick={() => editForm.setData('permissions', [])}
                                            className="px-2 py-0.5 rounded text-muted-foreground hover:bg-muted font-semibold"
                                        >
                                            Clear
                                        </button>
                                        <span className="text-muted-foreground">|</span>
                                        <button
                                            type="button"
                                            onClick={() => editForm.setData('permissions', defaultPermissions)}
                                            className="px-2 py-0.5 rounded text-muted-foreground hover:bg-muted font-semibold flex items-center gap-1"
                                            title="Reset to default staff permissions"
                                        >
                                            <RotateCcw className="h-2.5 w-2.5" />
                                            <span>Default</span>
                                        </button>
                                    </div>
                                )}
                            </div>

                            {editForm.data.role === 'admin' ? (
                                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs flex items-center gap-2.5 text-red-700 dark:text-red-300">
                                    <Lock className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                                    <span>
                                        <strong>Full Administrator Privileges:</strong> Administrators have unrestricted access to all actions, quotes, leads, settings, and staff management automatically.
                                    </span>
                                </div>
                            ) : (
                                <div className="max-h-56 overflow-y-auto space-y-3 pr-1 border border-border/60 rounded-xl p-2.5 bg-accent/10">
                                    {Object.entries(permissionGroups).map(([groupName, perms]) => (
                                        <div key={groupName} className="space-y-1.5">
                                            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground px-1 flex items-center gap-1">
                                                <Layers className="h-3 w-3 text-primary/70" />
                                                <span>{groupName}</span>
                                            </div>
                                            <div className="grid grid-cols-1 gap-1.5">
                                                {perms.map((perm) => {
                                                    const isChecked = editForm.data.permissions.includes(perm.key);
                                                    return (
                                                        <label
                                                            key={perm.key}
                                                            onClick={() =>
                                                                togglePermission(
                                                                    editForm.data.permissions,
                                                                    (next) => editForm.setData('permissions', next),
                                                                    perm.key
                                                                )
                                                            }
                                                            className={`flex items-start gap-2.5 p-2 rounded-lg border text-left cursor-pointer transition-all select-none ${
                                                                isChecked
                                                                    ? 'border-primary/50 bg-primary/5 text-foreground'
                                                                    : 'border-border/50 bg-card/60 text-muted-foreground hover:bg-accent/40'
                                                            }`}
                                                        >
                                                            <div className="pt-0.5">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={isChecked}
                                                                    onChange={() => {}} // handled by label onClick
                                                                    className="h-4 w-4 rounded border-border text-primary focus:ring-primary cursor-pointer"
                                                                />
                                                            </div>
                                                            <div className="min-w-0 flex-1">
                                                                <p className="text-xs font-bold leading-snug text-foreground flex items-center justify-between">
                                                                    <span>{perm.label}</span>
                                                                </p>
                                                                <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                                                                    {perm.description}
                                                                </p>
                                                            </div>
                                                        </label>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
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
                            <Button type="submit" variant="glow" disabled={editForm.processing}>
                                {editForm.processing ? 'Saving Changes...' : 'Save Changes'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* MODAL 3: ARCHIVE CONFIRMATION */}
            <Dialog open={archiveModalOpen} onOpenChange={setArchiveModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400 text-lg font-bold">
                            <Archive className="h-5 w-5" />
                            Archive Team Member
                        </DialogTitle>
                        <DialogDescription className="text-xs space-y-2 pt-1">
                            <p>
                                Are you sure you want to archive <strong>{userToArchive?.name}</strong>?
                            </p>
                            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-foreground text-xs space-y-1">
                                <p className="font-semibold flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                    Zero Data Loss Guarantee
                                </p>
                                <p className="text-muted-foreground text-[11px] leading-relaxed">
                                    All job history, client notes, logged hours, uploaded photos, and permissions will remain 100% preserved. The account can be unarchived at any time from the Archived tab.
                                </p>
                            </div>
                        </DialogDescription>
                    </DialogHeader>

                    <DialogFooter className="pt-3">
                        <Button
                            variant="outline"
                            onClick={() => {
                                setArchiveModalOpen(false);
                                setUserToArchive(null);
                            }}
                        >
                            Cancel
                        </Button>
                        <Button
                            className="bg-amber-600 hover:bg-amber-700 text-white font-bold gap-1.5"
                            onClick={handleConfirmArchive}
                        >
                            <Archive className="h-4 w-4" />
                            Archive Team Member
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            {/* MODAL 4: STAFF MEMBER DETAILS */}
            <Dialog open={detailModalOpen} onOpenChange={setDetailModalOpen}>
                <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
                    {selectedUser && (() => {
                        const isMe = currentUser?.id === selectedUser.id;
                        const initials = getInitials(selectedUser.name);
                        const isAdminRole = selectedUser.role === 'admin';
                        const userPerms = Array.isArray(selectedUser.permissions)
                            ? selectedUser.permissions
                            : (isAdminRole ? availablePermissions.map((p) => p.key) : defaultPermissions);

                        return (
                            <>
                                <DialogHeader className="border-b border-border/60 pb-4">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex items-center gap-3">
                                            <Avatar
                                                className={`h-14 w-14 text-sm font-bold ring-2 shrink-0 ${
                                                    isAdminRole
                                                        ? 'ring-[#B91C1C]/40 text-white'
                                                        : 'ring-[#EA580C]/40 text-white'
                                                }`}
                                            >
                                                <AvatarFallback
                                                    className={
                                                        isAdminRole
                                                            ? 'bg-gradient-to-tr from-[#991B1B] to-[#DC2626] text-white font-black text-base'
                                                            : 'bg-gradient-to-tr from-[#B91C1C] to-[#EA580C] text-white font-black text-base'
                                                    }
                                                >
                                                    {initials}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div>
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <DialogTitle className="text-xl font-bold text-foreground">
                                                        {selectedUser.name}
                                                    </DialogTitle>
                                                    {isMe && (
                                                        <span className="text-[10px] px-2 py-0.5 rounded font-black uppercase bg-primary/20 text-primary">
                                                            You
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-muted-foreground mt-0.5">
                                                    {selectedUser.department || (isAdminRole ? 'System Administration' : 'Field Operations')}
                                                </p>
                                            </div>
                                        </div>

                                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                                            <span
                                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                                                    isAdminRole
                                                        ? 'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20'
                                                        : 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20'
                                                }`}
                                            >
                                                {isAdminRole ? <Shield className="h-3.5 w-3.5" /> : <UserCheck className="h-3.5 w-3.5" />}
                                                <span>{isAdminRole ? 'Administrator' : 'Staff Specialist'}</span>
                                            </span>
                                            <span
                                                className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                                                    selectedUser.is_active
                                                        ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                                        : 'bg-muted text-muted-foreground'
                                                }`}
                                            >
                                                {selectedUser.is_active ? 'Active Account' : 'Inactive'}
                                            </span>
                                        </div>
                                    </div>
                                </DialogHeader>

                                <div className="space-y-5 py-3">
                                    {/* Contact & Organization Information */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-accent/20 border border-border/60">
                                        <div className="space-y-1">
                                            <span className="text-[11px] font-bold text-muted-foreground uppercase flex items-center gap-1.5">
                                                <Mail className="h-3.5 w-3.5 text-primary" />
                                                Email Address
                                            </span>
                                            <p className="text-xs font-semibold text-foreground truncate">
                                                {selectedUser.email}
                                            </p>
                                        </div>

                                        <div className="space-y-1">
                                            <span className="text-[11px] font-bold text-muted-foreground uppercase flex items-center gap-1.5">
                                                <Building2 className="h-3.5 w-3.5 text-primary" />
                                                Assigned Department
                                            </span>
                                            <p className="text-xs font-semibold text-foreground">
                                                {selectedUser.department || 'Not Assigned'}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Work Orders Statistics KPI */}
                                    <div className="grid grid-cols-3 gap-3">
                                        <div className="p-3 rounded-xl border border-border/60 bg-card text-center space-y-1">
                                            <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                                                Active Jobs
                                            </span>
                                            <span className="text-xl font-black text-foreground">
                                                {selectedUser.active_jobs || 0}
                                            </span>
                                        </div>

                                        <div className="p-3 rounded-xl border border-border/60 bg-card text-center space-y-1">
                                            <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                                                Completed Jobs
                                            </span>
                                            <span className="text-xl font-black text-foreground">
                                                {selectedUser.completed_jobs || 0}
                                            </span>
                                        </div>

                                        <div className="p-3 rounded-xl border border-border/60 bg-card text-center space-y-1">
                                            <span className="text-[10px] uppercase font-bold text-muted-foreground block">
                                                Total Assigned
                                            </span>
                                            <span className="text-xl font-black text-primary">
                                                {(selectedUser.active_jobs || 0) + (selectedUser.completed_jobs || 0)}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Authorized Duties & Permissions List */}
                                    <div className="space-y-2.5">
                                        <div className="flex items-center justify-between">
                                            <h4 className="text-xs font-bold text-foreground flex items-center gap-2">
                                                <KeyRound className="h-4 w-4 text-primary" />
                                                Authorized Duties & Capabilities
                                            </h4>
                                            <span className="text-[11px] text-muted-foreground font-mono">
                                                {isAdminRole
                                                    ? 'All System Privileges'
                                                    : `${userPerms.length} of ${availablePermissions.length} Granted`}
                                            </span>
                                        </div>

                                        {isAdminRole ? (
                                            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-700 dark:text-red-300 flex items-start gap-3">
                                                <Shield className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
                                                <div>
                                                    <p className="font-bold">Unrestricted Administrator Access</p>
                                                    <p className="text-[11px] text-red-600/90 dark:text-red-400/90 mt-0.5">
                                                        This account has full root administrative access to manage quotes, leads, workflow stages, company settings, staff permissions, and archives.
                                                    </p>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="max-h-60 overflow-y-auto space-y-3 pr-1 border border-border/60 rounded-xl p-3 bg-accent/10">
                                                {Object.entries(permissionGroups).map(([groupName, perms]) => (
                                                    <div key={groupName} className="space-y-1.5">
                                                        <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground px-1 flex items-center gap-1">
                                                            <Layers className="h-3 w-3 text-primary/70" />
                                                            <span>{groupName}</span>
                                                        </div>
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                                            {perms.map((perm) => {
                                                                const isAllowed = userPerms.includes(perm.key);
                                                                return (
                                                                    <div
                                                                        key={perm.key}
                                                                        className={`p-2 rounded-lg border text-xs flex items-start gap-2 ${
                                                                            isAllowed
                                                                                ? 'bg-card border-border/80 text-foreground'
                                                                                : 'bg-muted/30 border-border/40 text-muted-foreground opacity-60'
                                                                        }`}
                                                                    >
                                                                        {isAllowed ? (
                                                                            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                                                                        ) : (
                                                                            <XCircle className="h-4 w-4 text-muted-foreground shrink-0 mt-0.5" />
                                                                        )}
                                                                        <div className="min-w-0">
                                                                            <p className="font-semibold text-xs leading-snug">
                                                                                {perm.label}
                                                                            </p>
                                                                            <p className="text-[10px] text-muted-foreground leading-tight mt-0.5 truncate">
                                                                                {perm.description}
                                                                            </p>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <DialogFooter className="pt-2 border-t border-border/60 flex items-center justify-between sm:justify-between w-full">
                                    <Button
                                        variant="outline"
                                        onClick={() => setDetailModalOpen(false)}
                                    >
                                        Close
                                    </Button>

                                    <Button
                                        variant="glow"
                                        onClick={() => {
                                            setDetailModalOpen(false);
                                            handleOpenEdit(selectedUser);
                                        }}
                                        className="gap-2"
                                    >
                                        <Edit2 className="h-3.5 w-3.5" />
                                        <span>Edit Team Member</span>
                                    </Button>
                                </DialogFooter>
                            </>
                        );
                    })()}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
