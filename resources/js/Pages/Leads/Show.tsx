import React, { useEffect, useRef, useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { JobTicket, PageProps, User, JobAttachment, JobNote, WorkflowStage } from '@/types';
import { PriorityBadge } from '@/Components/ui/badge';
import { PhotoLightbox } from '@/Components/PhotoLightbox';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { Label } from '@/Components/ui/label';
import { Textarea } from '@/Components/ui/textarea';
import { DeliveryAnimationState } from '@/Components/DeliveryAnimationState';
import { compressImages } from '@/lib/imageCompressor';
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
    ArrowLeft,
    Sparkles,
    Phone,
    Mail,
    MapPin,
    Wrench,
    Clock,
    User as UserIcon,
    Camera,
    Image as ImageIcon,
    ArrowRight,
    ArrowUpRight,
    CheckCircle2,
    Calendar,
    MessageSquare,
    Send,
    X,
    FileText,
    History,
    Loader2,
    Archive,
    RotateCcw,
    Edit2,
    UserCheck,
    Check,
    ShieldCheck,
    Compass,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatDate, formatTimeAgo, formatDateTime } from '@/lib/utils';
import { hasPermission } from '@/lib/permissions';
import confetti from 'canvas-confetti';
import { TravelTimeModal } from '@/Components/TravelTimeModal';

interface LeadsShowProps {
    lead: JobTicket;
    staffMembers: User[];
    workflowStages?: WorkflowStage[];
    officeAddress?: string;
}

export default function LeadsShow({ lead, staffMembers, workflowStages = [], officeAddress }: LeadsShowProps) {
    const { auth } = usePage<PageProps>().props;
    const currentUser = auth.user;
    const canAssignStaff = currentUser.role === 'admin' || hasPermission(currentUser, 'jobs.edit_schedule');

    const [lightboxAttachment, setLightboxAttachment] = useState<JobAttachment | null>(null);
    const [highlightedPhotoId, setHighlightedPhotoId] = useState<number | null>(null);
    const [convertOpen, setConvertOpen] = useState(false);
    const [archiveModalOpen, setArchiveModalOpen] = useState(false);
    const [travelModalOpen, setTravelModalOpen] = useState(false);
    const [notePhotoPreviews, setNotePhotoPreviews] = useState<string[]>([]);
    const [isCompressingNotePhotos, setIsCompressingNotePhotos] = useState(false);

    const [isEditingAssignee, setIsEditingAssignee] = useState(false);
    const [selectedAssigneeId, setSelectedAssigneeId] = useState<string>(
        lead.assigned_to ? String(lead.assigned_to) : ''
    );
    const [assigneeProcessing, setAssigneeProcessing] = useState(false);

    useEffect(() => {
        setSelectedAssigneeId(lead.assigned_to ? String(lead.assigned_to) : '');
    }, [lead.assigned_to]);

    const handleSaveAssignee = (newAssigneeId?: string) => {
        const targetId = newAssigneeId !== undefined ? newAssigneeId : selectedAssigneeId;
        setAssigneeProcessing(true);
        router.patch(
            route('leads.assign', lead.id),
            {
                assigned_to: targetId ? parseInt(targetId, 10) : null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setIsEditingAssignee(false);
                    setAssigneeProcessing(false);
                },
                onError: () => {
                    setAssigneeProcessing(false);
                },
            }
        );
    };

    const handleAssignToMe = () => {
        setSelectedAssigneeId(String(currentUser.id));
        handleSaveAssignee(String(currentUser.id));
    };

    // Scroll to & highlight photo when referred from Central Gallery ("Show in Job")
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const focusPhoto = params.get('focus_photo');
        if (focusPhoto) {
            const pId = parseInt(focusPhoto, 10);
            if (!isNaN(pId)) {
                setHighlightedPhotoId(pId);
                setTimeout(() => {
                    const el = document.getElementById(`photo-${pId}`);
                    if (el) {
                        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }
                }, 400);

                const timer = setTimeout(() => {
                    setHighlightedPhotoId(null);
                }, 4000);
                return () => clearTimeout(timer);
            }
        }
    }, []);

    const cameraInputRef = useRef<HTMLInputElement>(null);
    const galleryInputRef = useRef<HTMLInputElement>(null);

    // Timeline note form
    const noteForm = useForm({
        content: '',
        type: 'note' as 'note' | 'status_change',
        photos: [] as File[],
    });

    const handleNotePhotosSelected = async (files: FileList | null) => {
        if (!files || files.length === 0) return;
        setIsCompressingNotePhotos(true);
        try {
            const rawFiles = Array.from(files);
            const processedFiles = await compressImages(rawFiles);
            const updated = [...noteForm.data.photos, ...processedFiles];
            noteForm.setData('photos', updated);

            const newPreviews = processedFiles.map((file) => URL.createObjectURL(file));
            setNotePhotoPreviews((prev) => [...prev, ...newPreviews]);
        } catch (err) {
            console.warn('[Leads/Show] Image compression failed, falling back to original:', err);
            const rawFiles = Array.from(files);
            const updated = [...noteForm.data.photos, ...rawFiles];
            noteForm.setData('photos', updated);

            const newPreviews = rawFiles.map((file) => URL.createObjectURL(file));
            setNotePhotoPreviews((prev) => [...prev, ...newPreviews]);
        } finally {
            setIsCompressingNotePhotos(false);
        }
    };

    const removeNotePhoto = (index: number) => {
        const updated = noteForm.data.photos.filter((_, i) => i !== index);
        noteForm.setData('photos', updated);

        URL.revokeObjectURL(notePhotoPreviews[index]);
        setNotePhotoPreviews((prev) => prev.filter((_, i) => i !== index));
    };

    const handlePostNote = (e: React.FormEvent) => {
        e.preventDefault();
        const hasContent = !!noteForm.data.content.trim();
        const hasPhotos = noteForm.data.photos.length > 0;

        if (!hasContent && !hasPhotos) return;

        noteForm.post(route('jobs.add-note', lead.id), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                noteForm.reset();
                notePhotoPreviews.forEach((url) => URL.revokeObjectURL(url));
                setNotePhotoPreviews([]);
            },
        });
    };

    // Convert Lead form
    const [durationUnit, setDurationUnit] = useState<'hours' | 'days'>('hours');
    const [durationValue, setDurationValue] = useState<string>(
        lead.estimated_hours ? String(lead.estimated_hours) : '4'
    );

    const convertForm = useForm({
        confirmed_title: lead.title || `${lead.service_type || 'Job'} - ${lead.client_name}`,
        status: 'pending' as 'pending' | 'in_progress',
        assigned_to: lead.assigned_to || (currentUser.role === 'staff' ? currentUser.id : ''),
        estimated_hours: lead.estimated_hours ? String(lead.estimated_hours) : '4',
        due_date: lead.due_date || '',
        notes: '',
        send_email: Boolean(lead.client_email),
        client_email: lead.client_email || '',
        email_custom_message: 'Your job order has been confirmed and scheduled with our production team. You can view real-time updates and progress via the tracking link below.',
    });

    const handleDurationUnitChange = (unit: 'hours' | 'days') => {
        if (unit === durationUnit) return;
        setDurationUnit(unit);
        const num = parseFloat(durationValue);
        if (!isNaN(num) && num > 0) {
            if (unit === 'days') {
                const days = (num / 8).toFixed(2).replace(/\.?0+$/, '');
                setDurationValue(days);
                convertForm.setData('estimated_hours', String(num));
            } else {
                const hrs = (num * 8).toFixed(2).replace(/\.?0+$/, '');
                setDurationValue(hrs);
                convertForm.setData('estimated_hours', String(hrs));
            }
        }
    };

    const handleDurationValueChange = (val: string) => {
        setDurationValue(val);
        const num = parseFloat(val);
        if (isNaN(num) || num <= 0) {
            convertForm.setData('estimated_hours', '');
        } else if (durationUnit === 'days') {
            convertForm.setData('estimated_hours', String(num * 8));
        } else {
            convertForm.setData('estimated_hours', val);
        }
    };

    const handleConvertSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        convertForm.patch(route('leads.convert', lead.id), {
            preserveScroll: true,
            onSuccess: () => {
                setConvertOpen(false);
                confetti({
                    particleCount: 90,
                    spread: 80,
                    origin: { y: 0.6 },
                });
            },
        });
    };

    // Keep convertForm synchronized whenever the modal opens
    useEffect(() => {
        if (convertOpen) {
            const hasEmail = Boolean(lead.client_email);
            convertForm.setData((prev) => ({
                ...prev,
                confirmed_title: lead.title || `${lead.service_type || 'Job'} - ${lead.client_name}`,
                status: 'pending',
                assigned_to: lead.assigned_to || (currentUser.role === 'staff' ? currentUser.id : ''),
                estimated_hours: lead.estimated_hours ? String(lead.estimated_hours) : '4',
                due_date: lead.due_date || '',
                send_email: hasEmail,
                client_email: lead.client_email || '',
            }));
            setDurationValue(lead.estimated_hours ? String(lead.estimated_hours) : '4');
            setDurationUnit('hours');
        }
    }, [convertOpen, lead]);

    // Archive lead (Soft delete - preserves notes and photos)
    const handleArchiveLead = () => {
        router.delete(route('leads.destroy', lead.id), {
            onSuccess: () => {
                setArchiveModalOpen(false);
            },
        });
    };

    // Unarchive lead
    const handleUnarchiveLead = () => {
        router.patch(route('leads.restore', lead.id));
    };

    const allAttachments = lead.attachments || [];
    const notes = lead.notes || [];

    const getInitials = (name?: string) => {
        if (!name) return 'HS';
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
                            href={route('leads.index')}
                            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-muted-foreground hover:text-foreground transition-colors group mb-1"
                        >
                            <ArrowLeft className="h-4 w-4 group-hover:-translate-x-0.5 transition-transform" />
                            <span>Back to Leads</span>
                        </Link>

                        <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs sm:text-sm font-bold px-2 py-0.5 rounded-md bg-accent text-accent-foreground border border-border/60">
                                {lead.job_number}
                            </span>
                            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground truncate max-w-xl">
                                {lead.client_name}
                            </h1>
                            <PriorityBadge priority={lead.priority} />
                            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-violet-500/10 text-violet-600 dark:text-violet-400 border border-violet-500/20">
                                ✨ New Lead
                            </span>
                            {lead.current_stage && (
                                <span
                                    className="text-xs font-semibold px-2.5 py-0.5 rounded-full text-white shadow-sm flex items-center gap-1.5"
                                    style={{ backgroundColor: lead.current_stage.color || '#EA580C' }}
                                >
                                    <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                                    {lead.current_stage.name}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                        {lead.is_archived ? (
                            currentUser.role === 'admin' && (
                                <Button
                                    onClick={handleUnarchiveLead}
                                    className="h-10 gap-2 text-xs sm:text-sm font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-sm"
                                >
                                    <RotateCcw className="h-4 w-4" />
                                    <span>Unarchive Lead</span>
                                </Button>
                            )
                        ) : (
                            <>
                                {lead.status === 'lead' ? (
                                    <Button
                                        variant="glow"
                                        onClick={() => setConvertOpen(true)}
                                        className="h-10 text-xs sm:text-sm font-bold gap-2 shadow-md shadow-orange-500/20"
                                    >
                                        <CheckCircle2 className="h-4 w-4" />
                                        <span>Convert to Confirmed Job</span>
                                        <ArrowRight className="h-3.5 w-3.5" />
                                    </Button>
                                ) : (
                                    <Link href={route('jobs.show', lead.id)}>
                                        <Button variant="secondary" className="gap-2">
                                            <span>View Confirmed Job Ticket</span>
                                            <ArrowRight className="h-4 w-4" />
                                        </Button>
                                    </Link>
                                )}

                                {currentUser.role === 'admin' && (
                                    <Button
                                        variant="outline"
                                        onClick={() => setArchiveModalOpen(true)}
                                        title="Archive Lead"
                                        className="h-10 gap-1.5 text-xs sm:text-sm text-amber-600 dark:text-amber-400 border-amber-500/30 hover:bg-amber-500/10"
                                    >
                                        <Archive className="h-4 w-4" />
                                        <span>Archive</span>
                                    </Button>
                                )}
                            </>
                        )}
                    </div>
                </div>
            }
        >
            <Head title={`Lead: ${lead.client_name} (${lead.job_number}) | HS Creations`} />

            {/* Archived Alert Banner */}
            {lead.is_archived && (
                <div className="mb-6 p-4 sm:p-5 rounded-2xl bg-amber-500/10 border-2 border-amber-500/30 dark:border-amber-500/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <div className="p-2 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                            <Archive className="h-5 w-5" />
                        </div>
                        <div>
                            <h3 className="font-bold text-amber-900 dark:text-amber-200 text-sm sm:text-base">
                                This Lead is Currently Archived
                            </h3>
                            <p className="text-xs sm:text-sm text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                                All customer inquiries, contact details, uploaded snapshots, and notes are preserved. Restoring will return this lead to the pipeline.
                            </p>
                        </div>
                    </div>
                    {currentUser.role === 'admin' && (
                        <Button
                            onClick={handleUnarchiveLead}
                            className="shrink-0 bg-amber-600 hover:bg-amber-700 text-white font-bold gap-2 text-xs sm:text-sm shadow-sm"
                        >
                            <RotateCcw className="h-4 w-4" />
                            <span>Unarchive Lead</span>
                        </Button>
                    )}
                </div>
            )}

            {/* Photo Lightbox */}
            <PhotoLightbox
                attachment={lightboxAttachment}
                open={!!lightboxAttachment}
                onClose={() => setLightboxAttachment(null)}
            />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                {/* Left 2 Columns: Full Details of the Lead */}
                <div className="lg:col-span-2 space-y-5">
                    {/* Customer & Location Overview */}
                    <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-6 shadow-sm space-y-4">
                        <div className="flex flex-wrap items-center justify-between pb-3 border-b border-border/60 gap-2">
                            <div>
                                <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                                    Customer & Contact Details
                                </span>
                                <h2 className="text-lg font-bold text-foreground mt-0.5">
                                    {lead.client_name}
                                </h2>
                            </div>
                            <span className="text-xs text-muted-foreground flex items-center gap-1">
                                <Clock className="h-3.5 w-3.5" />
                                Captured {formatTimeAgo(lead.created_at)} ({formatDate(lead.created_at)})
                            </span>
                        </div>

                        {/* Customer Info Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                            {lead.contact_person && (
                                <div>
                                    <span className="text-muted-foreground block font-medium">Contact Person:</span>
                                    <p className="font-bold text-foreground text-sm mt-0.5 flex items-center gap-1.5">
                                        <UserIcon className="h-3.5 w-3.5 text-primary" />
                                        <span>{lead.contact_person}</span>
                                    </p>
                                </div>
                            )}

                            {lead.client_phone && (
                                <div>
                                    <span className="text-muted-foreground block font-medium">Phone Number:</span>
                                    <a
                                        href={`tel:${lead.client_phone}`}
                                        className="inline-flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-400 hover:underline text-sm mt-0.5"
                                    >
                                        <Phone className="h-3.5 w-3.5" />
                                        <span>{lead.client_phone}</span>
                                    </a>
                                </div>
                            )}

                            {lead.client_email && (
                                <div>
                                    <span className="text-muted-foreground block font-medium">Email Address:</span>
                                    <a
                                        href={`mailto:${lead.client_email}`}
                                        className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline text-sm mt-0.5 truncate max-w-full"
                                    >
                                        <Mail className="h-3.5 w-3.5 shrink-0" />
                                        <span className="truncate">{lead.client_email}</span>
                                    </a>
                                </div>
                            )}

                            {lead.location ? (
                                <div>
                                    <span className="text-muted-foreground block font-medium">Site Address:</span>
                                    <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                        <span className="inline-flex items-center gap-1.5 font-medium text-foreground text-sm">
                                            <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                                            <span>{lead.location}</span>
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => setTravelModalOpen(true)}
                                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-[#22396F] text-[#FCF1D0] hover:bg-[#22396F]/80 border border-[#FCF1D0]/20 transition-colors shrink-0"
                                            title="Calculate travel time from Office HQ"
                                        >
                                            <Compass className="h-3 w-3 shrink-0" />
                                            <span>Travel Time</span>
                                        </button>
                                        <a
                                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lead.location)}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-primary/10 text-primary hover:bg-primary/20 border border-primary/20 transition-colors shrink-0"
                                            title="Open in Google Maps"
                                        >
                                            <span>Open in Maps</span>
                                            <ArrowUpRight className="h-3 w-3 shrink-0" />
                                        </a>
                                    </div>
                                </div>
                            ) : (
                                <div>
                                    <span className="text-muted-foreground block font-medium">Site Address:</span>
                                    <div className="flex items-center gap-2 mt-0.5">
                                        <span className="text-xs text-muted-foreground italic">No address specified</span>
                                        <button
                                            type="button"
                                            onClick={() => setTravelModalOpen(true)}
                                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-semibold bg-[#22396F] text-[#FCF1D0] hover:bg-[#22396F]/80 border border-[#FCF1D0]/20 transition-colors"
                                        >
                                            <Compass className="h-3 w-3" />
                                            <span>Calculate Travel</span>
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Service Requested & Scope Specifications */}
                    <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-6 shadow-sm space-y-4">
                        <div className="flex items-center gap-2 pb-2 border-b border-border/60">
                            <Wrench className="h-4 w-4 text-primary" />
                            <h3 className="text-base font-bold text-foreground">
                                Requested Service & Scope
                            </h3>
                        </div>

                        {lead.service_type && (
                            <div className="p-3.5 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-between">
                                <div>
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400 block">
                                        Service Category
                                    </span>
                                    <p className="text-base font-extrabold text-foreground mt-0.5">
                                        {lead.service_type}
                                    </p>
                                </div>
                                <span className="text-xs px-2.5 py-1 rounded-lg bg-orange-500/20 text-orange-700 dark:text-orange-300 font-bold">
                                    Requested
                                </span>
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                                Measurements, Specifications & Notes
                            </span>
                            <div className="p-4 rounded-xl bg-accent/25 border border-border/60 text-sm leading-relaxed text-foreground whitespace-pre-line">
                                {lead.description || 'No detailed scope notes provided for this lead.'}
                            </div>
                        </div>
                    </div>

                    {/* Staff Dispatch Information */}
                    <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5 shadow-sm grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                        <div className="flex items-center gap-3">
                            <Avatar className="h-10 w-10 ring-1 ring-border shrink-0">
                                <AvatarFallback className="bg-[#22396F] text-[#FCF1D0] font-bold">
                                    {getInitials(lead.creator?.name)}
                                </AvatarFallback>
                            </Avatar>
                            <div className="min-w-0">
                                <span className="text-muted-foreground block text-[11px] font-medium">Captured on Site By</span>
                                <p className="font-bold text-foreground text-sm truncate">
                                    {lead.creator?.name || 'Staff Member'}
                                </p>
                            </div>
                        </div>

                        {/* Assigned Staff (Editable) */}
                        <div className="flex items-center gap-3 min-w-0">
                            {isEditingAssignee ? (
                                <div className="w-full space-y-2">
                                    <div className="flex items-center justify-between">
                                        <span className="text-muted-foreground block text-[11px] font-bold uppercase tracking-wider">
                                            Assigned Staff
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSelectedAssigneeId(lead.assigned_to ? String(lead.assigned_to) : '');
                                                setIsEditingAssignee(false);
                                            }}
                                            className="text-xs text-muted-foreground hover:text-foreground"
                                            title="Cancel edit"
                                        >
                                            <X className="h-3.5 w-3.5" />
                                        </button>
                                    </div>

                                    <div className="flex items-center gap-2">
                                        <select
                                            value={selectedAssigneeId}
                                            onChange={(e) => setSelectedAssigneeId(e.target.value)}
                                            className="flex-1 h-9 rounded-lg border border-input bg-card px-2.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                                            disabled={assigneeProcessing}
                                        >
                                            <option value="">Unassigned (Queue)</option>
                                            {staffMembers.map((staff) => (
                                                <option key={staff.id} value={staff.id}>
                                                    {staff.name} {staff.department ? `(${staff.department})` : ''}
                                                </option>
                                            ))}
                                        </select>

                                        <Button
                                            size="sm"
                                            variant="glow"
                                            disabled={assigneeProcessing}
                                            onClick={() => handleSaveAssignee()}
                                            className="h-9 px-3 text-xs font-bold gap-1"
                                        >
                                            {assigneeProcessing ? (
                                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                            ) : (
                                                <>
                                                    <Check className="h-3.5 w-3.5" />
                                                    <span>Save</span>
                                                </>
                                            )}
                                        </Button>

                                        <Button
                                            size="sm"
                                            variant="outline"
                                            disabled={assigneeProcessing}
                                            onClick={() => {
                                                setSelectedAssigneeId(lead.assigned_to ? String(lead.assigned_to) : '');
                                                setIsEditingAssignee(false);
                                            }}
                                            className="h-9 px-2 text-xs"
                                        >
                                            Cancel
                                        </Button>
                                    </div>

                                    {currentUser.id !== lead.assigned_to && (
                                        <div className="pt-0.5">
                                            <button
                                                type="button"
                                                onClick={handleAssignToMe}
                                                disabled={assigneeProcessing}
                                                className="text-[11px] font-semibold text-primary hover:underline flex items-center gap-1"
                                            >
                                                <UserCheck className="h-3 w-3" />
                                                <span>Quick Assign to Myself ({currentUser.name})</span>
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="flex items-center justify-between gap-2.5 w-full">
                                    <div className="flex items-center gap-3 min-w-0">
                                        <Avatar className="h-10 w-10 ring-1 ring-border shrink-0">
                                            <AvatarFallback className="bg-secondary text-foreground font-bold">
                                                {getInitials(lead.assigned_user?.name)}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div className="min-w-0">
                                            <span className="text-muted-foreground block text-[11px] font-medium">Assigned Staff</span>
                                            <p className="font-bold text-foreground text-sm truncate">
                                                {lead.assigned_user?.name || 'Unassigned (Queue)'}
                                            </p>
                                            {lead.assigned_user?.department && (
                                                <span className="text-[11px] text-muted-foreground block truncate">
                                                    {lead.assigned_user.department}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {!lead.is_archived && canAssignStaff && (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => {
                                                setSelectedAssigneeId(lead.assigned_to ? String(lead.assigned_to) : '');
                                                setIsEditingAssignee(true);
                                            }}
                                            className="h-8 px-2.5 text-xs font-semibold gap-1.5 shrink-0 hover:border-primary hover:text-primary transition-colors"
                                            title="Click to edit or reassign staff"
                                        >
                                            <Edit2 className="h-3.5 w-3.5" />
                                            <span>{lead.assigned_user ? 'Change' : 'Assign'}</span>
                                        </Button>
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Right Column: Timeline Updates Side Section */}
                <div className="space-y-5">
                    <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5 shadow-sm space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-border/60">
                            <div className="flex items-center gap-2">
                                <History className="h-4 w-4 text-primary" />
                                <h3 className="text-base font-bold text-foreground">
                                    Timeline & Updates
                                </h3>
                            </div>
                            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">
                                {notes.length} {notes.length === 1 ? 'event' : 'events'}
                            </span>
                        </div>

                        {/* Post New Update / Note */}
                        <form onSubmit={handlePostNote} className="space-y-3 pt-1">
                            <div className="space-y-1.5">
                                <Textarea
                                    rows={2}
                                    value={noteForm.data.content}
                                    onChange={(e) => noteForm.setData('content', e.target.value)}
                                    placeholder="Add an update note, customer communication, or measurements..."
                                    className="text-xs sm:text-sm rounded-xl resize-none"
                                />
                                {noteForm.errors.content && (
                                    <p className="text-xs text-destructive font-medium">{noteForm.errors.content}</p>
                                )}
                                {noteForm.errors.photos && (
                                    <p className="text-xs text-destructive font-medium">{noteForm.errors.photos}</p>
                                )}
                            </div>

                            {/* Photo Previews */}
                            {notePhotoPreviews.length > 0 && (
                                <div className="flex items-center gap-2 overflow-x-auto py-1">
                                    {notePhotoPreviews.map((src, idx) => (
                                        <div
                                            key={idx}
                                            className="relative h-14 w-14 rounded-lg overflow-hidden border border-border shrink-0 shadow-sm"
                                        >
                                            <img
                                                src={src}
                                                alt={`Preview ${idx + 1}`}
                                                className="h-full w-full object-cover"
                                            />
                                            <button
                                                type="button"
                                                onClick={() => removeNotePhoto(idx)}
                                                className="absolute top-0.5 right-0.5 h-4 w-4 rounded-full bg-black/70 text-white flex items-center justify-center text-[10px]"
                                            >
                                                <X className="h-2.5 w-2.5" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Hidden Inputs for Camera and Gallery */}
                            <input
                                type="file"
                                ref={cameraInputRef}
                                accept="image/*"
                                capture="environment"
                                className="hidden"
                                onChange={(e) => {
                                    handleNotePhotosSelected(e.target.files);
                                    e.target.value = '';
                                }}
                            />
                            <input
                                type="file"
                                ref={galleryInputRef}
                                accept="image/*"
                                multiple
                                className="hidden"
                                onChange={(e) => {
                                    handleNotePhotosSelected(e.target.files);
                                    e.target.value = '';
                                }}
                            />

                            <div className="flex items-center justify-between gap-2 pt-1">
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        disabled={isCompressingNotePhotos}
                                        onClick={() => cameraInputRef.current?.click()}
                                        className="h-8 px-2.5 rounded-lg border border-border text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-accent transition-colors flex items-center gap-1 disabled:opacity-50"
                                        title="Take Photo with Camera"
                                    >
                                        <Camera className="h-3.5 w-3.5 text-primary" />
                                        <span className="hidden sm:inline">Camera</span>
                                    </button>

                                    <button
                                        type="button"
                                        disabled={isCompressingNotePhotos}
                                        onClick={() => galleryInputRef.current?.click()}
                                        className="h-8 px-2.5 rounded-lg border border-border text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-accent transition-colors flex items-center gap-1 disabled:opacity-50"
                                        title="Upload Photos"
                                    >
                                        <ImageIcon className="h-3.5 w-3.5" />
                                        <span className="hidden sm:inline">Upload</span>
                                    </button>

                                    {isCompressingNotePhotos && (
                                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-primary py-0.5 px-2 rounded-md bg-primary/10 border border-primary/20 animate-pulse">
                                            <Loader2 className="h-3 w-3 animate-spin text-primary" />
                                            <span>Compressing...</span>
                                        </div>
                                    )}
                                </div>

                                <Button
                                    type="submit"
                                    size="sm"
                                    variant="glow"
                                    disabled={noteForm.processing || isCompressingNotePhotos || (!noteForm.data.content.trim() && noteForm.data.photos.length === 0)}
                                    className="h-8 px-3 text-xs font-bold gap-1.5"
                                >
                                    {noteForm.processing ? (
                                        <>
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                            <span>Posting...</span>
                                        </>
                                    ) : isCompressingNotePhotos ? (
                                        <>
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                            <span>Compressing...</span>
                                        </>
                                    ) : (
                                        <>
                                            <span>Post Update</span>
                                            <Send className="h-3 w-3" />
                                        </>
                                    )}
                                </Button>
                            </div>
                        </form>

                        {/* Chronological Timeline Feed */}
                        <div className="pt-3 border-t border-border/60">
                            {notes.length === 0 ? (
                                <p className="text-xs text-muted-foreground text-center py-4">
                                    No updates logged yet.
                                </p>
                            ) : (
                                <div className="relative pl-5 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-border/80">
                                    {notes.map((note) => {
                                        const authorName = note.display_author_name || (note.is_customer ? 'Customer' : note.user?.name) || 'Staff Member';
                                        const authorRole = note.display_author_role || (note.is_customer ? 'Customer' : note.user?.role) || 'staff';
                                        const isCustomer = Boolean(note.is_customer) || authorRole.toLowerCase() === 'customer' || note.type === 'customer_inquiry';

                                        return (
                                            <div key={note.id} className="relative group">
                                                {/* Node icon */}
                                                <div
                                                    className={`absolute -left-5 top-1 h-3 w-3 rounded-full ring-4 ring-card ${
                                                        isCustomer ? 'bg-emerald-600' : 'bg-primary'
                                                    }`}
                                                />

                                                <div
                                                    className={`p-3 rounded-xl border space-y-1.5 ${
                                                        isCustomer
                                                            ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-500/30'
                                                            : 'bg-accent/20 border-border/60'
                                                    }`}
                                                >
                                                    <div className="flex items-center justify-between text-[11px]">
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <span className="font-bold text-foreground">
                                                                {authorName}
                                                            </span>
                                                            {isCustomer ? (
                                                                <span className="text-[10px] px-2 py-0.2 rounded-full font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                                                                    <UserCheck className="h-2.5 w-2.5" />
                                                                    <span>Customer</span>
                                                                </span>
                                                            ) : (
                                                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-secondary text-muted-foreground font-semibold uppercase">
                                                                    {authorRole}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground font-medium" title={note.created_at ? new Date(note.created_at).toLocaleString() : ''}>
                                                            <Clock className="h-3 w-3 text-muted-foreground/70 shrink-0" />
                                                            <span className="font-semibold text-foreground/85">{formatDateTime(note.created_at)}</span>
                                                            <span className="opacity-70 hidden sm:inline">({formatTimeAgo(note.created_at)})</span>
                                                        </div>
                                                    </div>

                                                <p className="text-xs text-foreground/90 leading-relaxed whitespace-pre-line">
                                                    {note.content}
                                                </p>

                                                {/* Photos attached to this specific note */}
                                                {note.attachments && note.attachments.length > 0 && (
                                                    <div className="flex items-center gap-2.5 pt-1 overflow-x-auto pb-1">
                                                        {note.attachments.map((att) => {
                                                            const photoNum = att.photo_number || `${lead.job_number.replace(/^JOB-/i, '')}.${att.photo_index || 1}`;
                                                            const isHighlighted = highlightedPhotoId === att.id;

                                                            return (
                                                                <button
                                                                    key={att.id}
                                                                    id={`photo-${att.id}`}
                                                                    type="button"
                                                                    onClick={() => setLightboxAttachment({ ...att, job_ticket: lead })}
                                                                    className={`relative h-14 w-14 rounded-xl overflow-hidden border border-border shrink-0 hover:opacity-90 transition-all ${
                                                                        isHighlighted
                                                                            ? 'ring-4 ring-primary ring-offset-2 ring-offset-background scale-105 shadow-lg'
                                                                            : ''
                                                                    }`}
                                                                    title={`Photo #${photoNum}`}
                                                                >
                                                                    <img
                                                                        src={att.url}
                                                                        alt={att.caption || 'Attachment'}
                                                                        className="h-full w-full object-cover"
                                                                    />
                                                                    <span className="absolute bottom-1 left-1 px-1 py-0.5 rounded bg-black/85 backdrop-blur-xs text-[8px] font-mono font-black text-white leading-none shadow-xs">
                                                                        #{photoNum}
                                                                    </span>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Convert Lead to Confirmed Job Modal */}
            <Dialog open={convertOpen} onOpenChange={setConvertOpen}>
                <DialogContent className="max-w-xl max-h-[92vh] sm:max-h-[90vh] overflow-y-auto w-[96vw] sm:w-full p-4 sm:p-6 rounded-2xl">
                    {convertForm.processing ? (
                        <div className="py-8">
                            <DeliveryAnimationState
                                type="lead_convert"
                                isSubmitting={true}
                                isSuccess={false}
                                recipientName={lead.client_name || 'Customer'}
                                recipientEmail={convertForm.data.send_email ? convertForm.data.client_email : undefined}
                            />
                        </div>
                    ) : (
                        <>
                            <DialogHeader className="text-left">
                                <DialogTitle className="flex items-center gap-2 text-lg sm:text-xl font-black">
                                    <div className="h-8 w-8 rounded-xl bg-[#22396F] text-[#FCF1D0] flex items-center justify-center shadow-sm shrink-0">
                                        <CheckCircle2 className="h-4 w-4" />
                                    </div>
                                    <span>Confirm & Convert Lead to Job</span>
                                </DialogTitle>
                                <DialogDescription className="text-xs sm:text-sm">
                                    Convert lead <span className="font-semibold text-foreground">{lead.job_number}</span> ({lead.client_name}) into an active work order.
                                </DialogDescription>
                            </DialogHeader>

                            <form onSubmit={handleConvertSubmit} className="space-y-4 pt-2">
                        {/* Confirmed Job Title */}
                        <div className="space-y-1.5">
                            <Label htmlFor="confirmed_title" className="text-xs sm:text-sm font-semibold">
                                Confirmed Job Title *
                            </Label>
                            <Input
                                id="confirmed_title"
                                value={convertForm.data.confirmed_title}
                                onChange={(e) => convertForm.setData('confirmed_title', e.target.value)}
                                placeholder="e.g. 3D Illuminated Channel Letters for Front Facade"
                                className="h-11 sm:h-10 text-base sm:text-sm font-medium"
                                required
                            />
                            {convertForm.errors.confirmed_title && (
                                <p className="text-xs text-destructive">{convertForm.errors.confirmed_title}</p>
                            )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                            {/* Assignee */}
                            <div className="space-y-1.5">
                                <Label htmlFor="convert_assigned_to" className="text-xs sm:text-sm font-semibold">
                                    Assign Staff
                                </Label>
                                <select
                                    id="convert_assigned_to"
                                    value={convertForm.data.assigned_to}
                                    onChange={(e) => convertForm.setData('assigned_to', e.target.value)}
                                    className="flex h-11 sm:h-10 w-full rounded-xl border border-input bg-background/80 px-3 py-2 text-base sm:text-sm ring-offset-background font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                    <option value="">Unassigned (Queue)</option>
                                    {staffMembers.map((staff) => (
                                        <option key={staff.id} value={staff.id}>
                                            {staff.name} {staff.department ? `(${staff.department})` : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Target Completion Date */}
                            <div className="space-y-1.5">
                                <Label htmlFor="convert_due_date" className="text-xs sm:text-sm font-semibold">
                                    Target Completion Date
                                </Label>
                                <Input
                                    id="convert_due_date"
                                    type="date"
                                    value={convertForm.data.due_date}
                                    onChange={(e) => convertForm.setData('due_date', e.target.value)}
                                    className="h-11 sm:h-10 text-base sm:text-sm"
                                />
                            </div>
                        </div>

                        {/* Estimated Duration (Hours or Days) */}
                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="convert_estimated_duration" className="text-xs sm:text-sm font-semibold">
                                    Estimated Duration
                                </Label>
                                <div className="inline-flex rounded-lg border border-border p-0.5 bg-muted/40 text-xs">
                                    <button
                                        type="button"
                                        onClick={() => handleDurationUnitChange('hours')}
                                        className={`px-2.5 py-0.5 rounded-md font-semibold transition-colors ${durationUnit === 'hours' ? 'bg-[#22396F] text-[#FCF1D0]' : 'text-muted-foreground hover:text-foreground'}`}
                                    >
                                        Hours
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDurationUnitChange('days')}
                                        className={`px-2.5 py-0.5 rounded-md font-semibold transition-colors ${durationUnit === 'days' ? 'bg-[#22396F] text-[#FCF1D0]' : 'text-muted-foreground hover:text-foreground'}`}
                                    >
                                        Days
                                    </button>
                                </div>
                            </div>
                            <div className="relative">
                                <Input
                                    id="convert_estimated_duration"
                                    type="number"
                                    step={durationUnit === 'days' ? '0.25' : '0.5'}
                                    min="0"
                                    value={durationValue}
                                    onChange={(e) => handleDurationValueChange(e.target.value)}
                                    placeholder={durationUnit === 'days' ? 'e.g. 2 days' : 'e.g. 6.5 hrs'}
                                    className="h-11 sm:h-10 text-base sm:text-sm pr-16"
                                />
                                <div className="absolute inset-y-0 right-3 flex items-center pointer-events-none text-xs font-semibold text-muted-foreground uppercase">
                                    {durationUnit === 'days' ? 'Days' : 'Hours'}
                                </div>
                            </div>
                            {durationUnit === 'days' && Number(durationValue) > 0 && (
                                <p className="text-[11px] text-muted-foreground">
                                    ≈ {(Number(durationValue) * 8).toFixed(1)} working hours (standard 8 hrs/day)
                                </p>
                            )}
                        </div>

                        {/* Dispatch notes */}
                        <div className="space-y-1.5">
                            <Label htmlFor="convert_notes" className="text-xs sm:text-sm font-semibold">
                                Confirmation & Dispatch Instructions
                            </Label>
                            <Textarea
                                id="convert_notes"
                                rows={3}
                                value={convertForm.data.notes}
                                onChange={(e) => convertForm.setData('notes', e.target.value)}
                                placeholder="Add notes for the assigned technician (e.g. quote approved by client, materials ready in warehouse bay)..."
                                className="text-base sm:text-sm rounded-xl"
                            />
                        </div>

                        {/* Client Live Tracking Email Section */}
                        <div className="rounded-2xl border border-border/80 bg-secondary/30 p-4 space-y-3">
                            <div className="flex items-start justify-between gap-3">
                                <div className="space-y-0.5">
                                    <Label htmlFor="convert_send_email" className="text-xs sm:text-sm font-bold text-foreground cursor-pointer flex items-center gap-2">
                                        <Mail className="h-4 w-4 text-primary" />
                                        <span>Send confirmation &amp; live tracking email to client</span>
                                    </Label>
                                    <p className="text-[11px] text-muted-foreground">
                                        Client receives a formal order confirmation with a live tracking link to follow real-time job progress.
                                    </p>
                                </div>
                                <input
                                    id="convert_send_email"
                                    type="checkbox"
                                    checked={convertForm.data.send_email}
                                    onChange={(e) => convertForm.setData('send_email', e.target.checked)}
                                    className="h-5 w-5 rounded-md border-input text-primary focus:ring-primary cursor-pointer mt-0.5"
                                />
                            </div>

                            {/* Recipient Email & Optional Custom Note */}
                            <div className="pt-2 border-t border-border/60 space-y-3">
                                <div className="space-y-1.5">
                                    <Label htmlFor="convert_client_email" className="text-xs font-semibold text-foreground flex items-center gap-1">
                                        <span>Client Recipient Email</span>
                                        {convertForm.data.send_email && <span className="text-destructive">*</span>}
                                    </Label>
                                    <Input
                                        id="convert_client_email"
                                        type="email"
                                        value={convertForm.data.client_email}
                                        onChange={(e) => {
                                            const newEmail = e.target.value;
                                            convertForm.setData('client_email', newEmail);
                                            if (newEmail.trim().length > 0 && !convertForm.data.send_email) {
                                                convertForm.setData('send_email', true);
                                            }
                                        }}
                                        placeholder="e.g. client@example.com"
                                        required={convertForm.data.send_email}
                                        className="h-10 text-xs sm:text-sm bg-background"
                                    />
                                    {convertForm.errors.client_email && (
                                        <p className="text-xs text-destructive">{convertForm.errors.client_email}</p>
                                    )}
                                </div>

                                {convertForm.data.send_email && (
                                    <>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="convert_email_custom_message" className="text-xs font-semibold text-foreground">
                                                Custom Message in Email (Optional)
                                            </Label>
                                            <Textarea
                                                id="convert_email_custom_message"
                                                rows={2}
                                                value={convertForm.data.email_custom_message}
                                                onChange={(e) => convertForm.setData('email_custom_message', e.target.value)}
                                                placeholder="Optional personalized message included in the email..."
                                                className="text-xs rounded-xl bg-background"
                                            />
                                        </div>

                                        <div className="p-3 rounded-xl bg-card border border-border text-[11px] text-muted-foreground flex items-start gap-2">
                                            <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                                            <span>
                                                <strong>Automatic Deactivation Notice:</strong> The email clearly notifies the client that the tracking link is active during production and will be deactivated automatically once the job is completed.
                                            </span>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>

                        <DialogFooter className="pt-2 flex flex-col-reverse sm:flex-row gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setConvertOpen(false)}
                                disabled={convertForm.processing}
                                className="h-11 sm:h-10 w-full sm:w-auto"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                variant="glow"
                                disabled={convertForm.processing}
                                className="h-11 sm:h-10 w-full sm:w-auto gap-2 text-sm font-bold shadow-md shadow-orange-500/20"
                            >
                                {convertForm.processing ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        <span>Converting &amp; Dispatching...</span>
                                    </>
                                ) : (
                                    <>
                                        <CheckCircle2 className="h-4 w-4" />
                                        <span>Confirm Job &amp; Dispatch</span>
                                    </>
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                    </>
                    )}
                </DialogContent>
            </Dialog>

            {/* Archive Lead Confirmation Modal */}
            <Dialog open={archiveModalOpen} onOpenChange={setArchiveModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 mb-2">
                            <Archive className="h-6 w-6" />
                        </div>
                        <DialogTitle className="text-center font-bold text-lg">
                            Archive Lead?
                        </DialogTitle>
                        <DialogDescription className="text-center text-xs sm:text-sm text-muted-foreground pt-1.5 space-y-2">
                            <span>
                                Are you sure you want to archive lead <strong>{lead.job_number} ({lead.client_name})</strong>?
                            </span>
                            <span className="block text-xs bg-muted/60 p-2.5 rounded-xl border border-border/60 text-foreground font-medium text-left">
                                🔒 <strong>Zero data loss:</strong> All customer contact info, photos, and notes will remain preserved. You can restore/unarchive this lead at any time.
                            </span>
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="mt-4 flex flex-col-reverse sm:flex-row gap-2 sm:gap-0">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => setArchiveModalOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            className="bg-amber-600 hover:bg-amber-700 text-white gap-2 font-bold"
                            onClick={handleArchiveLead}
                        >
                            <Archive className="h-4 w-4" />
                            <span>Archive Lead</span>
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Travel Time & Route Estimator Modal */}
            <TravelTimeModal
                isOpen={travelModalOpen}
                onClose={() => setTravelModalOpen(false)}
                initialDestination={lead.location || ''}
                clientName={lead.client_name}
                officeAddress={officeAddress}
            />
        </AppLayout>
    );
}
