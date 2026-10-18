import React, { useState, useRef } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps, User, JobTicket, PermissionDefinition } from '@/types';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { Label } from '@/Components/ui/label';
import { Avatar, AvatarFallback, AvatarImage } from '@/Components/ui/avatar';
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
    ArrowLeft,
    Shield,
    UserCheck,
    Mail,
    Building2,
    Calendar,
    Briefcase,
    Save,
    RotateCcw,
    Trash2,
    Archive,
    AlertCircle,
    CheckCircle2,
    XCircle,
    Layers,
    Lock,
    KeyRound,
    Check,
    Sparkles,
    Activity,
    Clock,
    ExternalLink,
    Camera,
    Upload,
    Phone,
    Eye,
    Loader2,
    EyeOff,
} from 'lucide-react';
import { motion } from 'framer-motion';

interface StaffShowProps {
    staffMember: User & {
        total_jobs?: number;
        active_jobs?: number;
        completed_jobs?: number;
    };
    assignedJobs?: JobTicket[];
    availablePermissions?: PermissionDefinition[];
    defaultPermissions?: string[];
    departmentPresets?: string[];
}

export default function StaffShow({
    staffMember,
    assignedJobs = [],
    availablePermissions = [],
    defaultPermissions = [],
    departmentPresets = [],
}: StaffShowProps) {
    const { auth } = usePage<PageProps>().props;
    const currentUser = auth.user;
    const isMe = currentUser?.id === staffMember.id;
    const isAdminRole = staffMember.role === 'admin';
    const isArchived = Boolean(staffMember.is_archived || staffMember.deleted_at);

    // Archive user modal state
    const [archiveModalOpen, setArchiveModalOpen] = useState(false);

    // Staff Avatar Upload state
    const avatarInputRef = useRef<HTMLInputElement>(null);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);

    const handleStaffAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setUploadingAvatar(true);
        router.post(
            route('staff.update', staffMember.id),
            {
                _method: 'patch',
                avatar: file,
                name: form.data.name,
                email: form.data.email,
                role: form.data.role,
            },
            {
                preserveScroll: true,
                onFinish: () => setUploadingAvatar(false),
            }
        );
    };

    const handleRemoveStaffAvatar = () => {
        setUploadingAvatar(true);
        router.post(
            route('staff.update', staffMember.id),
            {
                _method: 'patch',
                remove_avatar: true,
                name: form.data.name,
                email: form.data.email,
                phone: form.data.phone,
                role: form.data.role,
            },
            {
                preserveScroll: true,
                onFinish: () => setUploadingAvatar(false),
            }
        );
    };

    // Group available permissions by group
    const permissionGroups = availablePermissions.reduce<Record<string, PermissionDefinition[]>>((acc, perm) => {
        if (!acc[perm.group]) {
            acc[perm.group] = [];
        }
        acc[perm.group].push(perm);
        return acc;
    }, {});

    // Compute existing permissions
    const existingPerms = Array.isArray(staffMember.permissions)
        ? staffMember.permissions
        : (staffMember.role === 'admin'
            ? availablePermissions.map((p) => p.key)
            : defaultPermissions);

    // Password toggle state
    const [showPassword, setShowPassword] = useState(false);

    // Editable form state for staff member details & permissions
    const form = useForm({
        name: staffMember.name || '',
        email: staffMember.email || '',
        phone: staffMember.phone || '',
        password: '',
        role: (staffMember.role as 'admin' | 'staff') || 'staff',
        department: staffMember.department || '',
        is_active: Boolean(staffMember.is_active),
        permissions: existingPerms,
    });

    const togglePermission = (key: string) => {
        if (form.data.permissions.includes(key)) {
            form.setData('permissions', form.data.permissions.filter((k) => k !== key));
        } else {
            form.setData('permissions', [...form.data.permissions, key]);
        }
    };

    const handleSelectAllPermissions = () => {
        form.setData('permissions', availablePermissions.map((p) => p.key));
    };

    const handleClearPermissions = () => {
        form.setData('permissions', []);
    };

    const handleResetDefaultPermissions = () => {
        form.setData('permissions', defaultPermissions);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        form.patch(route('staff.update', staffMember.id), {
            preserveScroll: true,
            onSuccess: () => {
                form.reset('password');
            },
        });
    };

    const handleToggleActive = () => {
        if (isMe) return;
        router.patch(
            route('staff.toggle', staffMember.id),
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    form.setData('is_active', !form.data.is_active);
                },
            }
        );
    };

    const handleConfirmArchive = () => {
        if (isMe) return;
        router.delete(route('staff.destroy', staffMember.id), {
            onSuccess: () => {
                router.visit(route('staff.index'));
            },
        });
    };

    const handleRestoreUser = () => {
        router.patch(
            route('staff.restore', staffMember.id),
            {},
            {
                preserveScroll: true,
            }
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

    const initials = getInitials(form.data.name || staffMember.name);

    return (
        <AppLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <Link
                            href={route('staff.index')}
                            className="p-2 rounded-xl bg-card border border-border/80 text-muted-foreground hover:text-foreground hover:bg-accent/40 transition-all shadow-xs"
                            title="Back to Staff Directory"
                        >
                            <ArrowLeft className="h-5 w-5" />
                        </Link>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
                                    {staffMember.name}
                                </h1>
                                {isMe && (
                                    <span className="text-[10px] px-2 py-0.5 rounded font-black uppercase bg-primary/20 text-primary">
                                        You
                                    </span>
                                )}
                                {isArchived && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                                        <Archive className="h-3 w-3" />
                                        <span>Archived</span>
                                    </span>
                                )}
                                <span
                                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                        form.data.role === 'admin'
                                            ? 'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20'
                                            : 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20'
                                    }`}
                                >
                                    {form.data.role === 'admin' ? <Shield className="h-3 w-3" /> : <UserCheck className="h-3 w-3" />}
                                    <span>{form.data.role === 'admin' ? 'Administrator' : 'Staff Specialist'}</span>
                                </span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                Edit staff profile, assigned department, access role, and operational duty authorizations.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        {!isArchived && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={handleToggleActive}
                                disabled={isMe}
                                className={`h-9 px-3 text-xs font-semibold rounded-xl ${
                                    form.data.is_active
                                        ? 'text-muted-foreground hover:text-destructive'
                                        : 'text-emerald-600 hover:text-emerald-700'
                                }`}
                                title={isMe ? 'Cannot deactivate your own account' : form.data.is_active ? 'Deactivate account' : 'Activate account'}
                            >
                                {form.data.is_active ? 'Deactivate Account' : 'Activate Account'}
                            </Button>
                        )}

                        {isArchived ? (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={handleRestoreUser}
                                className="h-9 px-3.5 text-xs font-bold rounded-xl gap-1.5 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 shadow-xs"
                            >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span>Unarchive & Restore Account</span>
                            </Button>
                        ) : (
                            !isMe && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setArchiveModalOpen(true)}
                                    className="h-9 px-3 text-xs font-bold rounded-xl gap-1.5 text-amber-600 hover:text-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/30 border-amber-300 dark:border-amber-800"
                                    title="Archive staff member safely"
                                >
                                    <Archive className="h-3.5 w-3.5" />
                                    <span className="hidden sm:inline">Archive Member</span>
                                </Button>
                            )
                        )}
                    </div>
                </div>
            }
        >
            <Head title={`Manage ${staffMember.name} - Staff Details`} />

            {/* ARCHIVE NOTICE BANNER (when user is archived) */}
            {isArchived && (
                <div className="max-w-6xl mx-auto mb-6 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-900 dark:text-amber-200 shadow-sm">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0">
                            <Archive className="h-5 w-5" />
                        </div>
                        <div>
                            <p className="text-sm font-bold flex items-center gap-2">
                                This team member is currently archived
                                <span className="text-[10px] uppercase px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-bold">
                                    Zero Data Loss
                                </span>
                            </p>
                            <p className="text-xs text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                                Account is stored safely in the vault. All past jobs, notes, logged hours, site photos, and duties remain 100% intact.
                            </p>
                        </div>
                    </div>
                    <Button
                        type="button"
                        size="sm"
                        onClick={handleRestoreUser}
                        className="bg-amber-600 hover:bg-amber-700 text-white font-bold shrink-0 gap-1.5 shadow-sm"
                    >
                        <RotateCcw className="h-4 w-4" />
                        <span>Unarchive & Restore Account</span>
                    </Button>
                </div>
            )}

            <form onSubmit={handleSubmit} className="max-w-6xl mx-auto space-y-6">
                {/* TOP SUMMARY & WORK KPI CARDS */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    {/* User Identity Card */}
                    <div className="md:col-span-2 p-5 rounded-2xl bg-card border border-border/80 shadow-sm flex items-center gap-4">
                        <input
                            ref={avatarInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
                            className="hidden"
                            onChange={handleStaffAvatarUpload}
                        />
                        <div className="relative group shrink-0 h-16 w-16 overflow-hidden rounded-full">
                            <Avatar
                                className={`h-16 w-16 text-lg font-black ring-2 shrink-0 overflow-hidden rounded-full ${
                                    form.data.role === 'admin'
                                        ? 'ring-[#010736]/40 text-[#FCF1D0]'
                                        : 'ring-[#22396F]/40 text-[#FCF1D0]'
                                }`}
                            >
                                <AvatarImage
                                    src={staffMember.avatar || undefined}
                                    alt={staffMember.name}
                                    className="object-cover h-full w-full"
                                />
                                <AvatarFallback
                                    className={
                                        form.data.role === 'admin'
                                            ? 'bg-[#010736] text-[#FCF1D0] font-black'
                                            : 'bg-[#22396F] text-[#FCF1D0] font-black'
                                    }
                                >
                                    {initials}
                                </AvatarFallback>
                            </Avatar>
                            <button
                                type="button"
                                onClick={() => avatarInputRef.current?.click()}
                                disabled={uploadingAvatar}
                                className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white cursor-pointer"
                                title="Change photo"
                            >
                                <Camera className="h-5 w-5 text-[#FCF1D0]" />
                            </button>
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                                <h2 className="text-base font-bold text-foreground truncate">
                                    {form.data.name || staffMember.name}
                                </h2>
                                <div className="flex items-center gap-1.5 shrink-0">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        disabled={uploadingAvatar}
                                        onClick={() => avatarInputRef.current?.click()}
                                        className="h-7 px-2 text-[10px] rounded-lg gap-1 border-border"
                                    >
                                        <Upload className="h-3 w-3" />
                                        <span>{staffMember.avatar ? 'Change Photo' : 'Upload Photo'}</span>
                                    </Button>
                                    {staffMember.avatar && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            disabled={uploadingAvatar}
                                            onClick={handleRemoveStaffAvatar}
                                            className="h-7 px-1.5 text-[10px] rounded-lg text-destructive hover:bg-destructive/10"
                                            title="Remove photo"
                                        >
                                            <Trash2 className="h-3 w-3" />
                                        </Button>
                                    )}
                                </div>
                            </div>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground truncate">
                                <Mail className="h-3.5 w-3.5 text-primary shrink-0" />
                                <span className="truncate">{form.data.email || staffMember.email}</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <Building2 className="h-3.5 w-3.5 text-primary shrink-0" />
                                <span className="truncate">
                                    {form.data.department || (form.data.role === 'admin' ? 'System Administration' : 'Field Operations')}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Active Jobs KPI */}
                    <div className="p-5 rounded-2xl bg-card border border-border/80 shadow-sm flex items-center justify-between">
                        <div>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                                Active Jobs
                            </span>
                            <span className="text-2xl font-black text-foreground mt-1 block">
                                {staffMember.active_jobs || 0}
                            </span>
                            <span className="text-[10px] text-muted-foreground">Currently in progress</span>
                        </div>
                        <div className="h-10 w-10 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                            <Activity className="h-5 w-5" />
                        </div>
                    </div>

                    {/* Completed Jobs KPI */}
                    <div className="p-5 rounded-2xl bg-card border border-border/80 shadow-sm flex items-center justify-between">
                        <div>
                            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                                Completed Jobs
                            </span>
                            <span className="text-2xl font-black text-foreground mt-1 block">
                                {staffMember.completed_jobs || 0}
                            </span>
                            <span className="text-[10px] text-muted-foreground">Successfully finalized</span>
                        </div>
                        <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                            <CheckCircle2 className="h-5 w-5" />
                        </div>
                    </div>
                </div>

                {/* EDITABLE PROFILE & ROLE SETTINGS CARD */}
                <div className="bg-card rounded-2xl border border-border/80 p-5 sm:p-6 shadow-sm space-y-6">
                    <div className="flex items-center justify-between pb-3 border-b border-border/60">
                        <div className="flex items-center gap-2.5">
                            <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                <Users className="h-4 w-4" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-foreground">
                                    Staff Member Details & Role Configuration
                                </h3>
                                <p className="text-xs text-muted-foreground">
                                    All fields below are directly editable. Make changes and click 'Save Changes' to update.
                                </p>
                            </div>
                        </div>

                        <Button
                            type="submit"
                            variant="glow"
                            disabled={form.processing}
                            className="gap-2 font-bold text-xs h-9 px-4 shadow-sm"
                        >
                            {form.processing ? (
                                <Loader2 className="h-4 w-4 animate-spin text-[#FCF1D0]" />
                            ) : (
                                <Save className="h-4 w-4" />
                            )}
                            <span>{form.processing ? 'Saving Changes...' : 'Save Changes'}</span>
                        </Button>
                    </div>

                    {/* Role Selector Radio Blocks */}
                    <div className="space-y-2">
                        <Label className="text-xs font-bold text-foreground">Assigned Role</Label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
                            <button
                                type="button"
                                onClick={() => form.setData('role', 'admin')}
                                className={`p-3 rounded-xl border text-left transition-all flex items-center gap-3 ${
                                    form.data.role === 'admin'
                                        ? 'border-[#010736] dark:border-[#22396F] bg-[#010736]/10 text-foreground ring-1 ring-[#010736]'
                                        : 'border-border/80 bg-accent/20 text-muted-foreground hover:bg-accent/40'
                                }`}
                            >
                                <div className="p-2 rounded-lg bg-[#010736]/10 text-[#010736] dark:text-[#FCF1D0]">
                                    <Shield className="h-5 w-5" />
                                </div>
                                <div>
                                    <p className="text-xs font-bold leading-tight text-foreground">Administrator</p>
                                    <p className="text-[11px] text-muted-foreground mt-0.5">
                                        Full unrestricted access to all operations, settings & staff
                                    </p>
                                </div>
                            </button>

                            <button
                                type="button"
                                onClick={() => form.setData('role', 'staff')}
                                className={`p-3 rounded-xl border text-left transition-all flex items-center gap-3 ${
                                    form.data.role === 'staff'
                                        ? 'border-[#22396F] bg-[#22396F]/10 text-foreground ring-1 ring-[#22396F]'
                                        : 'border-border/80 bg-accent/20 text-muted-foreground hover:bg-accent/40'
                                }`}
                            >
                                <div className="p-2 rounded-lg bg-[#22396F]/10 text-[#22396F] dark:text-[#FCF1D0]">
                                    <UserCheck className="h-5 w-5" />
                                </div>
                                <div>
                                    <p className="text-xs font-bold leading-tight text-foreground">Staff Specialist</p>
                                    <p className="text-[11px] text-muted-foreground mt-0.5">
                                        Operations technician with customizable tick-mark duties
                                    </p>
                                </div>
                            </button>
                        </div>
                    </div>

                    {/* Name, Email, Phone Fields */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="staff_name" className="text-xs font-bold">
                                Full Name *
                            </Label>
                            <Input
                                id="staff_name"
                                value={form.data.name}
                                onChange={(e) => form.setData('name', e.target.value)}
                                placeholder="e.g. Alex Morgan"
                                className="h-10 text-xs rounded-xl"
                                required
                            />
                            {form.errors.name && (
                                <p className="text-xs text-destructive">{form.errors.name}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="staff_email" className="text-xs font-bold">
                                Email Address (Login) *
                            </Label>
                            <Input
                                id="staff_email"
                                type="email"
                                value={form.data.email}
                                onChange={(e) => form.setData('email', e.target.value)}
                                placeholder="alex@hscreations.com.au"
                                className="h-10 text-xs rounded-xl"
                                required
                            />
                            {form.errors.email && (
                                <p className="text-xs text-destructive">{form.errors.email}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="staff_phone" className="text-xs font-bold">
                                Phone Number *
                            </Label>
                            <div className="relative">
                                <Input
                                    id="staff_phone"
                                    type="tel"
                                    value={form.data.phone}
                                    onChange={(e) => form.setData('phone', e.target.value)}
                                    placeholder="e.g. 0412 345 678"
                                    className="h-10 text-xs rounded-xl pl-9"
                                    required
                                />
                                <Phone className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            </div>
                            {form.errors.phone && (
                                <p className="text-xs text-destructive">{form.errors.phone}</p>
                            )}
                        </div>
                    </div>

                    {/* Department Configuration */}
                    <div className="space-y-2">
                        <div className="max-w-md space-y-1.5">
                            <Label htmlFor="staff_dept" className="text-xs font-bold">
                                Assigned Department
                            </Label>
                            <Input
                                id="staff_dept"
                                value={form.data.department}
                                onChange={(e) => form.setData('department', e.target.value)}
                                placeholder="e.g. Signage & Fabrication"
                                className="h-10 text-xs rounded-xl"
                            />
                            {form.errors.department && (
                                <p className="text-xs text-destructive">{form.errors.department}</p>
                            )}
                        </div>

                        {/* Quick Presets */}
                        {departmentPresets.length > 0 && (
                            <div className="pt-1">
                                <p className="text-[10px] font-bold text-muted-foreground mb-1.5 uppercase tracking-wider">
                                    Quick Department Presets:
                                </p>
                                <div className="flex flex-wrap gap-1.5">
                                    {departmentPresets.map((preset) => {
                                        const isSelected = form.data.department === preset;
                                        return (
                                            <button
                                                key={preset}
                                                type="button"
                                                onClick={() => form.setData('department', preset)}
                                                className={`px-2.5 py-1 text-xs rounded-lg border transition-all ${
                                                    isSelected
                                                        ? 'border-primary bg-primary/10 text-primary font-bold shadow-xs'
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

                    {/* Security & Password Reset Section */}
                    <div className="pt-4 border-t border-border/60">
                        <div className="max-w-md space-y-1.5">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="staff_password" className="text-xs font-bold text-foreground flex items-center gap-1.5">
                                    <KeyRound className="h-3.5 w-3.5 text-primary" />
                                    <span>Reset Password</span>
                                    <span className="text-muted-foreground font-normal text-[11px]">(Optional)</span>
                                </Label>
                                <span className="text-[10px] text-muted-foreground font-semibold">
                                    Leave blank to keep current
                                </span>
                            </div>
                            <div className="relative">
                                <Input
                                    id="staff_password"
                                    type={showPassword ? 'text' : 'password'}
                                    value={form.data.password}
                                    onChange={(e) => form.setData('password', e.target.value)}
                                    placeholder="Enter new password (min 8 characters)"
                                    className={`h-10 text-xs rounded-xl pr-10 ${form.errors.password ? 'border-destructive' : ''}`}
                                    autoComplete="new-password"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                    tabIndex={-1}
                                    title={showPassword ? 'Hide password' : 'Show password'}
                                >
                                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                            </div>
                            {form.errors.password ? (
                                <p className="text-xs text-destructive font-medium">{form.errors.password}</p>
                            ) : (
                                <p className="text-[11px] text-muted-foreground">
                                    Set or change this user's password directly. Must be at least 8 characters.
                                </p>
                            )}
                        </div>
                    </div>
                </div>

                {/* DUTIES & PERMISSIONS MANAGEMENT CHECKLIST */}
                <div className="bg-card rounded-2xl border border-border/80 p-5 sm:p-6 shadow-sm space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border/60">
                        <div className="flex items-center gap-3">
                            <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                <Shield className="h-4 w-4" />
                            </div>
                            <div>
                                <h3 className="text-base font-bold text-foreground">
                                    Operational Duties & Permissions Management
                                </h3>
                                <p className="text-xs text-muted-foreground">
                                    Tick or untick specific duties to control what actions this staff specialist can perform.
                                </p>
                            </div>
                        </div>

                        {form.data.role !== 'admin' && (
                            <div className="flex items-center gap-1.5 text-xs bg-muted/40 p-1 rounded-xl border border-border/60 self-start sm:self-auto">
                                <button
                                    type="button"
                                    onClick={handleSelectAllPermissions}
                                    className="px-2.5 py-1 rounded-lg text-primary hover:bg-primary/10 font-bold transition-colors"
                                >
                                    Select All
                                </button>
                                <span className="text-muted-foreground">•</span>
                                <button
                                    type="button"
                                    onClick={handleClearPermissions}
                                    className="px-2.5 py-1 rounded-lg text-muted-foreground hover:bg-muted font-bold transition-colors"
                                >
                                    Clear
                                </button>
                                <span className="text-muted-foreground">•</span>
                                <button
                                    type="button"
                                    onClick={handleResetDefaultPermissions}
                                    className="px-2.5 py-1 rounded-lg text-muted-foreground hover:bg-muted font-bold transition-colors flex items-center gap-1"
                                    title="Reset to default staff permissions"
                                >
                                    <RotateCcw className="h-3 w-3" />
                                    <span>Default Duties</span>
                                </button>
                            </div>
                        )}
                    </div>

                    {form.data.role === 'admin' ? (
                        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-xs flex items-center gap-3 text-red-700 dark:text-red-300">
                            <Lock className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
                            <div>
                                <strong className="font-bold">Full Administrator Privileges Unlocked:</strong>
                                <p className="text-[11px] text-red-600/90 dark:text-red-400/90 mt-0.5">
                                    Administrators automatically retain unrestricted access to all capabilities, work orders, leads, settings, and staff management without requiring individual ticks.
                                </p>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {Object.entries(permissionGroups).map(([groupName, perms]) => (
                                <div key={groupName} className="space-y-2">
                                    <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 px-0.5">
                                        <Layers className="h-3.5 w-3.5 text-primary" />
                                        <span>{groupName}</span>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                        {perms.map((perm) => {
                                            const isChecked = form.data.permissions.includes(perm.key);
                                            return (
                                                <label
                                                    key={perm.key}
                                                    onClick={() => togglePermission(perm.key)}
                                                    className={`p-3 rounded-xl border text-left cursor-pointer transition-all select-none flex items-start gap-3 ${
                                                        isChecked
                                                            ? 'border-primary/50 bg-primary/5 text-foreground shadow-xs'
                                                            : 'border-border/60 bg-card/60 text-muted-foreground hover:bg-accent/40'
                                                    }`}
                                                >
                                                    <div className="pt-0.5">
                                                        <input
                                                            type="checkbox"
                                                            checked={isChecked}
                                                            onChange={() => {}} // Handled by container onClick
                                                            className="h-4 w-4 rounded border-border text-primary focus:ring-primary cursor-pointer"
                                                        />
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <p className="text-xs font-bold leading-snug text-foreground">
                                                            {perm.label}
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

                {/* ASSIGNED JOBS LIST MODULE */}
                <div className="bg-card rounded-2xl border border-border/80 p-5 sm:p-6 shadow-sm space-y-4">
                    <div className="flex items-center justify-between pb-3 border-b border-border/60">
                        <div className="flex items-center gap-2.5">
                            <Briefcase className="h-4 w-4 text-primary" />
                            <h3 className="text-base font-bold text-foreground">
                                Recently Assigned Work Orders ({assignedJobs.length})
                            </h3>
                        </div>

                        <Link
                            href={route('jobs.index', { assigned_to: staffMember.id })}
                            className="text-xs text-primary font-bold hover:underline flex items-center gap-1"
                        >
                            <span>View All in Jobs</span>
                            <ExternalLink className="h-3 w-3" />
                        </Link>
                    </div>

                    {assignedJobs.length === 0 ? (
                        <div className="p-8 text-center rounded-xl border border-dashed border-border/80 bg-accent/10">
                            <Briefcase className="h-8 w-8 text-muted-foreground/60 mx-auto mb-2" />
                            <p className="text-xs font-semibold text-foreground">No jobs currently assigned</p>
                            <p className="text-[11px] text-muted-foreground mt-0.5">
                                Work orders assigned to this team member will appear here.
                            </p>
                        </div>
                    ) : (
                        <div className="divide-y divide-border/60 border border-border/60 rounded-xl overflow-hidden">
                            {assignedJobs.map((job) => (
                                <Link
                                    key={job.id}
                                    href={route(job.status === 'lead' ? 'leads.show' : 'jobs.show', job.id)}
                                    className="p-3.5 hover:bg-accent/40 flex items-center justify-between gap-4 transition-colors block"
                                >
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="font-mono text-xs font-bold text-primary">
                                                {job.job_number}
                                            </span>
                                            <span className="font-bold text-xs text-foreground truncate">
                                                {job.title}
                                            </span>
                                            <StatusBadge status={job.status} />
                                            <PriorityBadge priority={job.priority} />
                                        </div>
                                        <p className="text-[11px] text-muted-foreground mt-1 truncate">
                                            Client: <strong className="text-foreground">{job.client_name}</strong>
                                            {(job.current_stage || job.workflowStage) && (
                                                <span className="ml-2">
                                                    • Stage: <span className="font-semibold text-foreground">{(job.current_stage || job.workflowStage)?.name}</span>
                                                </span>
                                            )}
                                        </p>
                                    </div>

                                    <div className="shrink-0 text-right text-xs text-muted-foreground">
                                        <ExternalLink className="h-4 w-4 text-muted-foreground hover:text-primary transition-colors inline" />
                                    </div>
                                </Link>
                            ))}
                        </div>
                    )}
                </div>

                {/* BOTTOM FLOATING SAVE BAR */}
                <div className="sticky bottom-4 z-20 p-3.5 rounded-2xl bg-card/90 backdrop-blur-md border border-border/80 shadow-lg flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                        <span>Ready to update <strong>{form.data.name}</strong></span>
                    </div>

                    <div className="flex items-center gap-2">
                        <Link href={route('staff.index')}>
                            <Button type="button" variant="outline" size="sm">
                                Cancel
                            </Button>
                        </Link>
                        <Button
                            type="submit"
                            variant="glow"
                            size="sm"
                            disabled={form.processing}
                            className="gap-2 font-bold px-4"
                        >
                            {form.processing ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FCF1D0]" />
                            ) : (
                                <Save className="h-3.5 w-3.5" />
                            )}
                            <span>{form.processing ? 'Saving Changes...' : 'Save All Changes'}</span>
                        </Button>
                    </div>
                </div>
            </form>

            {/* ARCHIVE USER CONFIRMATION DIALOG */}
            <Dialog open={archiveModalOpen} onOpenChange={setArchiveModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400 text-lg font-bold">
                            <Archive className="h-5 w-5" />
                            Archive Team Member
                        </DialogTitle>
                        <DialogDescription className="text-xs space-y-2 pt-1">
                            <p>
                                Are you sure you want to archive <strong>{staffMember.name}</strong>?
                            </p>
                            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-foreground text-xs space-y-1">
                                <p className="font-semibold flex items-center gap-1.5 text-amber-700 dark:text-amber-300">
                                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                    Zero Data Loss Guarantee
                                </p>
                                <p className="text-muted-foreground text-[11px] leading-relaxed">
                                    All past job orders, notes, logged work hours, site photos, and permission configurations will remain 100% intact. The member will simply be removed from active job assignment dropdowns and can be unarchived at any time.
                                </p>
                            </div>
                        </DialogDescription>
                    </DialogHeader>

                    <DialogFooter className="pt-3">
                        <Button
                            variant="outline"
                            onClick={() => setArchiveModalOpen(false)}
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
        </AppLayout>
    );
}
