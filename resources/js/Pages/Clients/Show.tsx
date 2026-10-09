import React, { useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps, PaginatedData, Client, JobTicket } from '@/types';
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
    Building2,
    ArrowLeft,
    Edit2,
    Archive,
    RotateCcw,
    Mail,
    Phone,
    MapPin,
    Briefcase,
    CheckCircle2,
    Calendar,
    Clock,
    UserCheck,
    Save,
    ArrowUpRight,
    User,
    FileText,
} from 'lucide-react';
import { formatDate } from '@/lib/utils';
import confetti from 'canvas-confetti';

interface ClientsShowProps {
    client: Client & {
        total_jobs?: number;
        active_jobs?: number;
        completed_jobs?: number;
    };
    jobs: PaginatedData<JobTicket>;
}

export default function ClientsShow({
    client,
    jobs,
}: ClientsShowProps) {
    const { auth } = usePage<PageProps>().props;
    const user = auth.user;

    const [editModalOpen, setEditModalOpen] = useState(false);
    const [archiveModalOpen, setArchiveModalOpen] = useState(false);

    const editForm = useForm({
        name: client.name,
        company_name: client.company_name || client.name,
        contact_person: client.contact_person || '',
        email: client.email || '',
        phone: client.phone || '',
        address: client.address || '',
        notes: client.notes || '',
        is_active: client.is_active ?? true,
    });

    const isArchived = Boolean(client.deleted_at || client.is_archived);

    const handleUpdateClient = (e: React.FormEvent) => {
        e.preventDefault();
        editForm.patch(route('clients.update', client.id), {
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
        router.delete(route('clients.destroy', client.id), {
            onSuccess: () => {
                setArchiveModalOpen(false);
            },
        });
    };

    const handleRestore = () => {
        router.patch(route('clients.restore', client.id), {
            preserveScroll: true,
        });
    };

    const getInitials = (name?: string) => {
        if (!name) return 'CL';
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
                    <div className="space-y-1">
                        <Link
                            href={route('clients.index')}
                            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-muted-foreground hover:text-foreground transition-colors group mb-1"
                        >
                            <ArrowLeft className="h-4 w-4 group-hover:-translate-x-0.5 transition-transform" />
                            <span>Back to Clients</span>
                        </Link>

                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground truncate max-w-xl">
                                {client.name}
                            </h1>

                            {client.company_name && client.company_name !== client.name && (
                                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-secondary text-secondary-foreground border border-border/60">
                                    {client.company_name}
                                </span>
                            )}

                            {isArchived && (
                                <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                                    Archived Account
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
                                    <span>Edit Client</span>
                                </Button>
                                <Button
                                    variant="ghost"
                                    onClick={() => setArchiveModalOpen(true)}
                                    className="gap-2 text-xs sm:text-sm font-bold h-10 text-amber-600 dark:text-amber-400 hover:bg-amber-500/10"
                                >
                                    <Archive className="h-4 w-4" />
                                    <span>Archive Client</span>
                                </Button>
                            </>
                        ) : (
                            <Button
                                variant="outline"
                                onClick={handleRestore}
                                className="gap-2 text-xs sm:text-sm font-bold h-10 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/10"
                            >
                                <RotateCcw className="h-4 w-4" />
                                <span>Restore Client</span>
                            </Button>
                        )}
                    </div>
                </div>
            }
        >
            <Head title={`${client.name} - Client Overview - HS Creations`} />

            <div className="space-y-6">
                {/* KPI Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                    <div className="p-4 rounded-2xl border border-border/80 bg-card shadow-xs">
                        <span className="text-xs text-muted-foreground font-semibold block">Total Work Orders</span>
                        <div className="text-2xl sm:text-3xl font-black text-foreground mt-1 flex items-center gap-2">
                            <Briefcase className="h-6 w-6 text-primary" />
                            <span>{client.total_jobs ?? 0}</span>
                        </div>
                        <span className="text-[11px] text-muted-foreground mt-0.5 block">Lifetime orders</span>
                    </div>

                    <div className="p-4 rounded-2xl border border-border/80 bg-card shadow-xs">
                        <span className="text-xs text-muted-foreground font-semibold block">Active Jobs</span>
                        <div className="text-2xl sm:text-3xl font-black text-[#22396F] dark:text-[#FCF1D0] mt-1 flex items-center gap-2">
                            <Clock className="h-6 w-6 text-[#22396F] dark:text-[#FCF1D0]" />
                            <span>{client.active_jobs ?? 0}</span>
                        </div>
                        <span className="text-[11px] text-muted-foreground mt-0.5 block">In production or dispatch</span>
                    </div>

                    <div className="p-4 rounded-2xl border border-border/80 bg-card shadow-xs">
                        <span className="text-xs text-muted-foreground font-semibold block">Completed Jobs</span>
                        <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-2">
                            <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                            <span>{client.completed_jobs ?? 0}</span>
                        </div>
                        <span className="text-[11px] text-muted-foreground mt-0.5 block">Successfully finalized</span>
                    </div>

                    <div className="p-4 rounded-2xl border border-border/80 bg-card shadow-xs">
                        <span className="text-xs text-muted-foreground font-semibold block">Account Status</span>
                        <div className="text-2xl sm:text-3xl font-black text-foreground mt-1 flex items-center gap-2">
                            <Building2 className="h-6 w-6 text-sky-500" />
                            <span className="capitalize">{client.is_active ? 'Active' : 'Inactive'}</span>
                        </div>
                        <span className="text-[11px] text-muted-foreground mt-0.5 block">Corporate client</span>
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Left Column: Client Details */}
                    <div className="space-y-6 lg:col-span-1">
                        <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm space-y-4">
                            <div className="flex items-center justify-between pb-3 border-b border-border/60">
                                <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                                    <Building2 className="h-4 w-4 text-primary" />
                                    <span>Client Profile</span>
                                </h3>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setEditModalOpen(true)}
                                    className="h-7 text-xs text-primary"
                                >
                                    <Edit2 className="h-3 w-3 mr-1" />
                                    Edit
                                </Button>
                            </div>

                            <div className="space-y-3 text-xs">
                                <div>
                                    <span className="text-muted-foreground block text-[11px] font-semibold">Account / Company Name:</span>
                                    <p className="font-bold text-foreground text-sm mt-0.5">
                                        {client.name}
                                    </p>
                                </div>

                                {client.contact_person && (
                                    <div>
                                        <span className="text-muted-foreground block text-[11px] font-semibold">Primary Contact:</span>
                                        <p className="font-bold text-foreground mt-0.5 flex items-center gap-1.5">
                                            <User className="h-3.5 w-3.5 text-primary" />
                                            <span>{client.contact_person}</span>
                                        </p>
                                    </div>
                                )}

                                {client.email && (
                                    <div>
                                        <span className="text-muted-foreground block text-[11px] font-semibold">Email:</span>
                                        <a
                                            href={`mailto:${client.email}`}
                                            className="font-medium text-primary hover:underline mt-0.5 inline-flex items-center gap-1.5"
                                        >
                                            <Mail className="h-3.5 w-3.5" />
                                            <span>{client.email}</span>
                                        </a>
                                    </div>
                                )}

                                {client.phone && (
                                    <div>
                                        <span className="text-muted-foreground block text-[11px] font-semibold">Phone:</span>
                                        <a
                                            href={`tel:${client.phone}`}
                                            className="font-medium text-foreground hover:text-primary mt-0.5 inline-flex items-center gap-1.5"
                                        >
                                            <Phone className="h-3.5 w-3.5 text-[#22396F] dark:text-[#FCF1D0]" />
                                            <span>{client.phone}</span>
                                        </a>
                                    </div>
                                )}

                                {client.address && (
                                    <div>
                                        <span className="text-muted-foreground block text-[11px] font-semibold">Billing / Site Address:</span>
                                        <p className="font-medium text-foreground mt-0.5 flex items-center gap-1.5">
                                            <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                            <span>{client.address}</span>
                                        </p>
                                    </div>
                                )}

                                {client.notes && (
                                    <div>
                                        <span className="text-muted-foreground block text-[11px] font-semibold">Account Notes:</span>
                                        <p className="text-muted-foreground mt-0.5 leading-relaxed bg-accent/20 p-2.5 rounded-xl border border-border/50">
                                            {client.notes}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Work Orders History */}
                    <div className="space-y-5 lg:col-span-2">
                        <div className="rounded-2xl border border-border/80 bg-card p-5 shadow-sm space-y-4">
                            <div className="flex items-center justify-between pb-3 border-b border-border/60">
                                <div>
                                    <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                                        <Briefcase className="h-4 w-4 text-primary" />
                                        <span>Order & Job History</span>
                                    </h3>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        All historical work orders, dispatches, and quotes for {client.name}.
                                    </p>
                                </div>
                                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                                    {jobs.total} Tickets
                                </span>
                            </div>

                            {jobs.data.length === 0 ? (
                                <div className="text-center py-12 px-4 rounded-xl border border-dashed border-border/70">
                                    <div className="mx-auto w-10 h-10 rounded-xl bg-muted text-muted-foreground flex items-center justify-center mb-2">
                                        <Briefcase className="h-5 w-5" />
                                    </div>
                                    <h4 className="text-sm font-bold text-foreground">No Jobs Recorded Yet</h4>
                                    <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1">
                                        New jobs created for this client will automatically appear here.
                                    </p>
                                </div>
                            ) : (
                                <div className="divide-y divide-border/60">
                                    {jobs.data.map((job) => (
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
                                                    {job.team && (
                                                        <span
                                                            className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white"
                                                            style={{ backgroundColor: job.team.color || '#EA580C' }}
                                                        >
                                                            {job.team.name}
                                                        </span>
                                                    )}
                                                </div>

                                                <h4 className="font-bold text-sm text-foreground group-hover:text-primary transition-colors truncate">
                                                    {job.title}
                                                </h4>

                                                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground mt-0.5">
                                                    {job.service_type && (
                                                        <span>{job.service_type}</span>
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

                            {/* Pagination */}
                            {jobs.links && jobs.links.length > 3 && (
                                <div className="flex items-center justify-center gap-1 pt-3">
                                    {jobs.links.map((link, idx) => (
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
                    </div>
                </div>
            </div>

            {/* Edit Client Modal */}
            <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
                <DialogContent className="max-w-xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-lg font-black">
                            <span className="p-2 rounded-xl bg-primary/10 text-primary">
                                <Edit2 className="h-5 w-5" />
                            </span>
                            Edit Client: {client.name}
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Update contact details, corporate billing address, and account notes.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdateClient} className="space-y-4 pt-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="show_edit_name" className="text-xs font-bold">Client / Company Name *</Label>
                                <Input
                                    id="show_edit_name"
                                    value={editForm.data.name}
                                    onChange={(e) => editForm.setData('name', e.target.value)}
                                    required
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="show_edit_contact" className="text-xs font-bold">Contact Person</Label>
                                <Input
                                    id="show_edit_contact"
                                    value={editForm.data.contact_person}
                                    onChange={(e) => editForm.setData('contact_person', e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="show_edit_email" className="text-xs font-bold">Email Address</Label>
                                <Input
                                    id="show_edit_email"
                                    type="email"
                                    value={editForm.data.email}
                                    onChange={(e) => editForm.setData('email', e.target.value)}
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="show_edit_phone" className="text-xs font-bold">Phone Number</Label>
                                <Input
                                    id="show_edit_phone"
                                    value={editForm.data.phone}
                                    onChange={(e) => editForm.setData('phone', e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="show_edit_address" className="text-xs font-bold">Address</Label>
                            <Input
                                id="show_edit_address"
                                value={editForm.data.address}
                                onChange={(e) => editForm.setData('address', e.target.value)}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="show_edit_notes" className="text-xs font-bold">Notes</Label>
                            <Textarea
                                id="show_edit_notes"
                                rows={2}
                                value={editForm.data.notes}
                                onChange={(e) => editForm.setData('notes', e.target.value)}
                                className="text-xs rounded-xl resize-none"
                            />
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
                            Archive Client: {client.name}?
                        </DialogTitle>
                        <DialogDescription className="text-xs leading-relaxed pt-2">
                            Archiving this client safely deactivates the profile without deleting any data. All past work orders, materials, photos, and quotes remain fully preserved.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300">
                        <strong className="block mb-1">Zero Data Loss:</strong>
                        All past and existing job tickets remain attached to this client. You can restore this account at any time.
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
                            <span>Safely Archive Client</span>
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
