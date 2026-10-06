import React, { useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { PageProps, PaginatedData, Client } from '@/types';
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
    Building2,
    Plus,
    Search,
    Mail,
    Phone,
    MapPin,
    Briefcase,
    Edit2,
    Archive,
    RotateCcw,
    CheckCircle2,
    ChevronRight,
    ArrowUpRight,
    User,
    Clock,
    FileText,
    List,
    LayoutGrid,
} from 'lucide-react';
import { motion } from 'framer-motion';
import confetti from 'canvas-confetti';

interface ClientsIndexProps {
    clients: PaginatedData<Client>;
    filters: {
        search?: string;
        archived?: boolean;
    };
    counts: {
        total: number;
        active: number;
        archived: number;
    };
}

export default function ClientsIndex({
    clients,
    filters,
    counts,
}: ClientsIndexProps) {
    const { auth } = usePage<PageProps>().props;
    const user = auth.user;

    const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
    const [search, setSearch] = useState(filters.search || '');
    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [editingClient, setEditingClient] = useState<Client | null>(null);
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [archiveModalOpen, setArchiveModalOpen] = useState(false);
    const [clientToArchive, setClientToArchive] = useState<Client | null>(null);

    // Create Form
    const createForm = useForm({
        name: '',
        company_name: '',
        contact_person: '',
        email: '',
        phone: '',
        address: '',
        notes: '',
    });

    // Edit Form
    const editForm = useForm({
        name: '',
        company_name: '',
        contact_person: '',
        email: '',
        phone: '',
        address: '',
        notes: '',
        is_active: true,
    });

    const isArchivedView = Boolean(filters.archived);

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        router.get(
            route('clients.index'),
            {
                ...filters,
                search: search || undefined,
            },
            { preserveState: true }
        );
    };

    const handleArchivedToggle = (archivedState: boolean) => {
        router.get(
            route('clients.index'),
            {
                ...filters,
                archived: archivedState ? '1' : undefined,
            },
            { preserveState: true }
        );
    };

    const handleOpenCreate = () => {
        createForm.reset();
        setCreateModalOpen(true);
    };

    const handleCreateClient = (e: React.FormEvent) => {
        e.preventDefault();
        createForm.post(route('clients.store'), {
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

    const handleOpenEdit = (client: Client, e?: React.MouseEvent) => {
        if (e) e.stopPropagation();
        setEditingClient(client);
        editForm.setData({
            name: client.name,
            company_name: client.company_name || client.name,
            contact_person: client.contact_person || '',
            email: client.email || '',
            phone: client.phone || '',
            address: client.address || '',
            notes: client.notes || '',
            is_active: client.is_active ?? true,
        });
        setEditModalOpen(true);
    };

    const handleUpdateClient = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingClient) return;

        editForm.patch(route('clients.update', editingClient.id), {
            onSuccess: () => {
                setEditModalOpen(false);
                setEditingClient(null);
            },
        });
    };

    const handleConfirmArchive = () => {
        if (!clientToArchive) return;
        router.delete(route('clients.destroy', clientToArchive.id), {
            onSuccess: () => {
                setArchiveModalOpen(false);
                setClientToArchive(null);
            },
        });
    };

    const handleRestoreClient = (client: Client, e?: React.MouseEvent) => {
        if (e) e.stopPropagation();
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
                    <div>
                        <div className="flex items-center gap-2.5">
                            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground flex items-center gap-2">
                                <span className="p-2 rounded-xl bg-primary/10 text-primary">
                                    <Building2 className="h-5 w-5 sm:h-6 sm:w-6" />
                                </span>
                                Client Management
                            </h1>
                            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                                {counts.total} Accounts
                            </span>
                        </div>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                            Manage client profiles, corporate accounts, site addresses, and inspect full order histories.
                        </p>
                    </div>

                    <div className="flex items-center gap-2.5 flex-wrap">
                        <Button
                            variant="glow"
                            onClick={handleOpenCreate}
                            className="gap-2 shrink-0 font-bold text-xs sm:text-sm h-10 shadow-sm"
                        >
                            <Plus className="h-4 w-4" />
                            <span>Add New Client</span>
                        </Button>
                    </div>
                </div>
            }
        >
            <Head title="Client Management - HS Creations" />

            <div className="space-y-6">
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
                                Active Clients ({counts.active})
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

                        {/* View Style Switcher (List is default) */}
                        <div className="flex items-center p-1 rounded-xl bg-secondary/80 border border-border/70">
                            <button
                                type="button"
                                onClick={() => setViewMode('list')}
                                className={`p-1.5 rounded-lg transition-colors flex items-center gap-1 text-xs font-bold ${
                                    viewMode === 'list'
                                        ? 'bg-card text-foreground shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                                title="List Style View"
                            >
                                <List className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">List</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setViewMode('grid')}
                                className={`p-1.5 rounded-lg transition-colors flex items-center gap-1 text-xs font-bold ${
                                    viewMode === 'grid'
                                        ? 'bg-card text-foreground shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground'
                                }`}
                                title="Grid View"
                            >
                                <LayoutGrid className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">Grid</span>
                            </button>
                        </div>
                    </div>

                    {/* Search Form */}
                    <form onSubmit={handleSearchSubmit} className="relative w-full lg:w-80">
                        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            type="search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Search client name, email, phone, address..."
                            className="pl-9 h-9 text-xs sm:text-sm rounded-xl bg-background/50"
                        />
                    </form>
                </div>

                {/* Clients Directory */}
                {clients.data.length === 0 ? (
                    <div className="text-center py-16 px-4 rounded-2xl border border-dashed border-border/80 bg-card/40">
                        <div className="mx-auto w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-3">
                            <Building2 className="h-7 w-7" />
                        </div>
                        <h3 className="text-base font-bold text-foreground">
                            {isArchivedView ? 'No Archived Clients' : 'No Clients Found'}
                        </h3>
                        <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto mt-1 mb-4">
                            {isArchivedView
                                ? 'No archived clients in history. Archiving safely keeps all work orders and invoice records.'
                                : 'Add your first client profile to organize company accounts and job orders.'}
                        </p>
                        {!isArchivedView && (
                            <Button variant="glow" onClick={handleOpenCreate} className="gap-2 text-xs font-bold">
                                <Plus className="h-4 w-4" />
                                <span>Add First Client</span>
                            </Button>
                        )}
                    </div>
                ) : viewMode === 'list' ? (
                    /* LIST STYLE DIRECTORY VIEW */
                    <div className="rounded-2xl border border-border/80 bg-card overflow-hidden shadow-sm">
                        <div className="p-4 border-b border-border/60 bg-muted/20 flex items-center justify-between">
                            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                                <List className="h-4 w-4 text-primary" />
                                Client Directory ({clients.data.length})
                            </span>
                            <span className="text-xs text-muted-foreground hidden sm:inline">
                                Click any client row to view work orders, billing address, and dispatch records
                            </span>
                        </div>

                        <div className="divide-y divide-border/60">
                            {clients.data.map((client, idx) => {
                                const activeJobs = client.active_jobs ?? 0;
                                const totalJobs = client.total_jobs ?? 0;
                                const completedJobs = client.completed_jobs ?? 0;

                                return (
                                    <motion.div
                                        key={client.id}
                                        initial={{ opacity: 0, y: 6 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: idx * 0.02, duration: 0.15 }}
                                        onClick={() => router.visit(route('clients.show', client.id))}
                                        className="group p-4 hover:bg-accent/40 cursor-pointer transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
                                    >
                                        {/* Client Identity & Primary Contact */}
                                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                                            <Avatar className="h-11 w-11 ring-2 ring-primary/30 shrink-0">
                                                <AvatarFallback className="bg-gradient-to-tr from-[#B91C1C] to-[#EA580C] text-white font-extrabold text-xs">
                                                    {getInitials(client.name)}
                                                </AvatarFallback>
                                            </Avatar>

                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <h3 className="font-bold text-sm text-foreground group-hover:text-primary transition-colors truncate">
                                                        {client.name}
                                                    </h3>
                                                    {client.contact_person && (
                                                        <span className="text-xs text-muted-foreground flex items-center gap-1 font-medium truncate">
                                                            <User className="h-3 w-3 text-muted-foreground/70" />
                                                            <span>{client.contact_person}</span>
                                                        </span>
                                                    )}
                                                    {client.is_archived || client.deleted_at ? (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                                            <Archive className="h-3 w-3" />
                                                            <span>Archived</span>
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-semibold uppercase bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                                            Active
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1 flex-wrap">
                                                    {client.email && (
                                                        <div className="flex items-center gap-1.5 truncate">
                                                            <Mail className="h-3.5 w-3.5 text-primary/70 shrink-0" />
                                                            <span className="truncate">{client.email}</span>
                                                        </div>
                                                    )}
                                                    {client.phone && (
                                                        <>
                                                            <span className="text-border hidden sm:inline">•</span>
                                                            <div className="flex items-center gap-1.5 truncate">
                                                                <Phone className="h-3.5 w-3.5 text-[#EA580C]/80 shrink-0" />
                                                                <span className="truncate">{client.phone}</span>
                                                            </div>
                                                        </>
                                                    )}
                                                    {client.address && (
                                                        <>
                                                            <span className="text-border hidden sm:inline">•</span>
                                                            <div className="flex items-center gap-1.5 truncate max-w-xs">
                                                                <MapPin className="h-3.5 w-3.5 text-muted-foreground/70 shrink-0" />
                                                                <span className="truncate">{client.address}</span>
                                                            </div>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Work Stats Badges & Actions */}
                                        <div className="flex items-center gap-5 shrink-0 justify-between md:justify-end">
                                            {/* Work Order KPI Badges */}
                                            <div className="flex items-center gap-2">
                                                <div className="px-2.5 py-1 rounded-lg bg-primary/10 border border-primary/20 text-center">
                                                    <span className="text-[11px] font-bold text-primary">
                                                        {totalJobs} {totalJobs === 1 ? 'Job' : 'Jobs'}
                                                    </span>
                                                </div>
                                                {activeJobs > 0 && (
                                                    <div className="px-2.5 py-1 rounded-lg bg-orange-500/10 border border-orange-500/20 text-center">
                                                        <span className="text-[11px] font-bold text-orange-600 dark:text-orange-400">
                                                            {activeJobs} Active
                                                        </span>
                                                    </div>
                                                )}
                                                {completedJobs > 0 && (
                                                    <div className="hidden sm:block px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-center">
                                                        <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                                                            {completedJobs} Done
                                                        </span>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Action buttons */}
                                            <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                                {!client.is_archived && !client.deleted_at ? (
                                                    <>
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={(e) => handleOpenEdit(client, e)}
                                                            className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground"
                                                            title="Edit Client"
                                                        >
                                                            <Edit2 className="h-4 w-4" />
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setClientToArchive(client);
                                                                setArchiveModalOpen(true);
                                                            }}
                                                            className="h-8 w-8 p-0 text-muted-foreground hover:text-amber-600 dark:hover:text-amber-400"
                                                            title="Archive Client"
                                                        >
                                                            <Archive className="h-4 w-4" />
                                                        </Button>
                                                    </>
                                                ) : (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={(e) => handleRestoreClient(client, e)}
                                                        className="h-8 px-2.5 text-xs font-bold gap-1 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/10"
                                                    >
                                                        <RotateCcw className="h-3.5 w-3.5" />
                                                        <span>Restore</span>
                                                    </Button>
                                                )}

                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => router.visit(route('clients.show', client.id))}
                                                    className="h-8 w-8 p-0 text-muted-foreground group-hover:text-primary transition-colors"
                                                    title="View Details"
                                                >
                                                    <ChevronRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform" />
                                                </Button>
                                            </div>
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </div>
                    </div>
                ) : (
                    /* GRID VIEW */
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {clients.data.map((client) => {
                            const activeJobs = client.active_jobs ?? 0;
                            const totalJobs = client.total_jobs ?? 0;
                            const completedJobs = client.completed_jobs ?? 0;

                            return (
                                <motion.div
                                    key={client.id}
                                    layout
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    onClick={() => router.visit(route('clients.show', client.id))}
                                    className="group relative flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-5 shadow-sm hover:shadow-xl hover:border-primary/40 transition-all duration-300 cursor-pointer"
                                >
                                    <div>
                                        {/* Header Row: Initials & Quick Actions */}
                                        <div className="flex items-center justify-between gap-3 mb-3">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <Avatar className="h-10 w-10 ring-1 ring-border shrink-0">
                                                    <AvatarFallback className="bg-gradient-to-tr from-[#B91C1C] to-[#EA580C] text-white font-extrabold text-xs">
                                                        {getInitials(client.name)}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div className="min-w-0">
                                                    <h3 className="text-base font-extrabold text-foreground group-hover:text-primary transition-colors truncate">
                                                        {client.name}
                                                    </h3>
                                                    {client.contact_person && (
                                                        <p className="text-xs text-muted-foreground truncate flex items-center gap-1">
                                                            <User className="h-3 w-3" />
                                                            <span>{client.contact_person}</span>
                                                        </p>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Action buttons */}
                                            <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                                                {!client.is_archived && !client.deleted_at ? (
                                                    <>
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={(e) => handleOpenEdit(client, e)}
                                                            className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                                                            title="Edit Client"
                                                        >
                                                            <Edit2 className="h-3.5 w-3.5" />
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setClientToArchive(client);
                                                                setArchiveModalOpen(true);
                                                            }}
                                                            className="h-7 w-7 p-0 text-muted-foreground hover:text-amber-600 dark:hover:text-amber-400"
                                                            title="Archive Client"
                                                        >
                                                            <Archive className="h-3.5 w-3.5" />
                                                        </Button>
                                                    </>
                                                ) : (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={(e) => handleRestoreClient(client, e)}
                                                        className="h-7 px-2 text-[11px] font-bold gap-1 text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/10"
                                                    >
                                                        <RotateCcw className="h-3 w-3" />
                                                        <span>Restore</span>
                                                    </Button>
                                                )}
                                            </div>
                                        </div>

                                        {/* Contact info list */}
                                        <div className="space-y-1.5 text-xs text-muted-foreground mb-4">
                                            {client.email && (
                                                <div className="flex items-center gap-2 truncate">
                                                    <Mail className="h-3.5 w-3.5 text-primary shrink-0" />
                                                    <span className="truncate">{client.email}</span>
                                                </div>
                                            )}
                                            {client.phone && (
                                                <div className="flex items-center gap-2 truncate">
                                                    <Phone className="h-3.5 w-3.5 text-[#EA580C] shrink-0" />
                                                    <span className="truncate">{client.phone}</span>
                                                </div>
                                            )}
                                            {client.address && (
                                                <div className="flex items-center gap-2 truncate">
                                                    <MapPin className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                                    <span className="truncate">{client.address}</span>
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Footer: KPI counts */}
                                    <div className="pt-3 border-t border-border/60 flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                                                {totalJobs} {totalJobs === 1 ? 'Job' : 'Jobs'}
                                            </span>
                                            {activeJobs > 0 && (
                                                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400">
                                                    {activeJobs} Active
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-1 text-xs font-bold text-primary group-hover:translate-x-0.5 transition-transform">
                                            <span>Orders</span>
                                            <ChevronRight className="h-3.5 w-3.5" />
                                        </div>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>
                )}

                {/* Pagination */}
                {clients.links && clients.links.length > 3 && (
                    <div className="flex items-center justify-center gap-1 pt-4">
                        {clients.links.map((link, idx) => (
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

            {/* Create Client Modal */}
            <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
                <DialogContent className="max-w-xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-lg font-black">
                            <span className="p-2 rounded-xl bg-primary/10 text-primary">
                                <Building2 className="h-5 w-5" />
                            </span>
                            Add New Client Account
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Register client company details, primary contact person, and billing address.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleCreateClient} className="space-y-4 pt-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="client_name" className="text-xs font-bold">Client / Company Name *</Label>
                                <Input
                                    id="client_name"
                                    value={createForm.data.name}
                                    onChange={(e) => createForm.setData('name', e.target.value)}
                                    placeholder="e.g. Summit Bistro & Lounge"
                                    required
                                />
                                {createForm.errors.name && (
                                    <p className="text-xs text-destructive">{createForm.errors.name}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="client_contact_person" className="text-xs font-bold">Primary Contact Person</Label>
                                <Input
                                    id="client_contact_person"
                                    value={createForm.data.contact_person}
                                    onChange={(e) => createForm.setData('contact_person', e.target.value)}
                                    placeholder="e.g. Jason Bennett"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="client_email" className="text-xs font-bold">Email Address</Label>
                                <Input
                                    id="client_email"
                                    type="email"
                                    value={createForm.data.email}
                                    onChange={(e) => createForm.setData('email', e.target.value)}
                                    placeholder="e.g. jason@summitbistro.com"
                                />
                                {createForm.errors.email && (
                                    <p className="text-xs text-destructive">{createForm.errors.email}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="client_phone" className="text-xs font-bold">Phone Number</Label>
                                <Input
                                    id="client_phone"
                                    value={createForm.data.phone}
                                    onChange={(e) => createForm.setData('phone', e.target.value)}
                                    placeholder="+1 (555) 014-9921"
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="client_address" className="text-xs font-bold">Physical / Site Address</Label>
                            <Input
                                id="client_address"
                                value={createForm.data.address}
                                onChange={(e) => createForm.setData('address', e.target.value)}
                                placeholder="420 North Michigan Ave, Suite 100"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="client_notes" className="text-xs font-bold">Account Notes & Specifications</Label>
                            <Textarea
                                id="client_notes"
                                rows={2}
                                value={createForm.data.notes}
                                onChange={(e) => createForm.setData('notes', e.target.value)}
                                placeholder="Special billing guidelines, access instructions, or customer preferences..."
                                className="text-xs rounded-xl resize-none"
                            />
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
                                <span>{createForm.processing ? 'Creating...' : 'Save Client'}</span>
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Edit Client Modal */}
            <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
                <DialogContent className="max-w-xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-lg font-black">
                            <span className="p-2 rounded-xl bg-primary/10 text-primary">
                                <Edit2 className="h-5 w-5" />
                            </span>
                            Edit Client: {editingClient?.name}
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Update contact information, corporate address, and account notes.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdateClient} className="space-y-4 pt-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit_name" className="text-xs font-bold">Client / Company Name *</Label>
                                <Input
                                    id="edit_name"
                                    value={editForm.data.name}
                                    onChange={(e) => editForm.setData('name', e.target.value)}
                                    required
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="edit_contact" className="text-xs font-bold">Contact Person</Label>
                                <Input
                                    id="edit_contact"
                                    value={editForm.data.contact_person}
                                    onChange={(e) => editForm.setData('contact_person', e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="edit_email" className="text-xs font-bold">Email Address</Label>
                                <Input
                                    id="edit_email"
                                    type="email"
                                    value={editForm.data.email}
                                    onChange={(e) => editForm.setData('email', e.target.value)}
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="edit_phone" className="text-xs font-bold">Phone Number</Label>
                                <Input
                                    id="edit_phone"
                                    value={editForm.data.phone}
                                    onChange={(e) => editForm.setData('phone', e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit_address" className="text-xs font-bold">Address</Label>
                            <Input
                                id="edit_address"
                                value={editForm.data.address}
                                onChange={(e) => editForm.setData('address', e.target.value)}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit_notes" className="text-xs font-bold">Notes</Label>
                            <Textarea
                                id="edit_notes"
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
                                <CheckCircle2 className="h-4 w-4" />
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
                            Archive Client: {clientToArchive?.name}?
                        </DialogTitle>
                        <DialogDescription className="text-xs leading-relaxed pt-2">
                            Archiving this client safely deactivates the profile without deleting any data. All past work orders, quotations, site photos, and notes are completely preserved and can be restored at any time.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300">
                        <strong className="block mb-1">Zero Data Loss Guarantee:</strong>
                        All past and existing job tickets remain attached to this client. You can restore this account whenever needed.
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
                            <span>Safely Archive Client</span>
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
