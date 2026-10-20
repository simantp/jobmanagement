import React, { useRef, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import { JobAttachment, JobTicket, PageProps, User } from '@/types';
import { Button } from '@/Components/ui/button';
import { Label } from '@/Components/ui/label';
import { Textarea } from '@/Components/ui/textarea';
import { Input } from '@/Components/ui/input';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from '@/Components/ui/dialog';
import { PhotoLightbox } from '@/Components/PhotoLightbox';
import { DeliveryAnimationState } from '@/Components/DeliveryAnimationState';
import { hasPermission } from '@/lib/permissions';
import { compressImages } from '@/lib/imageCompressor';
import confetti from 'canvas-confetti';
import {
    Camera,
    Image as ImageIcon,
    CheckCircle2,
    Clock,
    X,
    Loader2,
    FileText,
    ArrowRight,
    Sparkles,
    ChevronDown,
    Mail,
    Calendar,
    AlertCircle,
    Check,
    Eye,
    RotateCcw,
} from 'lucide-react';

interface OnSiteMeasurementSectionProps {
    job: JobTicket;
    staffMembers?: User[];
    className?: string;
    onCompleted?: () => void;
}

export function OnSiteMeasurementSection({
    job,
    staffMembers = [],
    className = '',
    onCompleted,
}: OnSiteMeasurementSectionProps) {
    const { auth } = usePage<PageProps>().props;
    const currentUser = auth.user;
    const isAdmin = currentUser?.role === 'admin';
    const canComplete =
        isAdmin ||
        hasPermission(currentUser, 'workflow.change_stage') ||
        hasPermission(currentUser, 'notes.create');
    const canUploadPhotos = isAdmin || hasPermission(currentUser, 'photos.upload');

    const isCurrentlyOnSite = Boolean(
        job.current_stage?.slug === 'on-site' ||
        job.current_stage?.name?.toLowerCase() === 'on site' ||
        job.current_stage?.name?.toLowerCase().includes('on site')
    );

    // Accordion state: default CLOSED across all stages
    const [isOpen, setIsOpen] = useState(false);

    // Pre-assigned staff ID for background labor tracking (prioritizes site measurement assigned technician/crew)
    const assignedMeasurementStaffId =
        (job.measurement_staff_ids && job.measurement_staff_ids.length > 0 ? job.measurement_staff_ids[0] : null) ||
        job.measurement_team?.leader_id ||
        (job.measurement_team?.members && job.measurement_team.members.length > 0 ? job.measurement_team.members[0].id : null);

    const defaultStaffId =
        assignedMeasurementStaffId ||
        job.assigned_to ||
        currentUser?.id ||
        '';

    // Confirmed uploaded photos belonging to this job
    const confirmedSitePhotos: JobAttachment[] = (job.attachments || []).filter(
        (att) => att.file_type === 'photo' || /\.(jpg|jpeg|png|webp|heic|heif|gif)$/i.test(att.file_name)
    );

    const [activeLightboxPhoto, setActiveLightboxPhoto] = useState<JobAttachment | null>(null);

    const [note, setNote] = useState('');
    const [photos, setPhotos] = useState<File[]>([]);
    const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
    const [photoCaptions, setPhotoCaptions] = useState<string[]>([]);
    const [isCompressingPhotos, setIsCompressingPhotos] = useState(false);
    const [measurementHours, setMeasurementHours] = useState('');
    const [measurementDate, setMeasurementDate] = useState(new Date().toISOString().split('T')[0]);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    const [isRedoing, setIsRedoing] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    // Confirmation & Email Modal State (Default unchecked per user requirement)
    const [confirmModalOpen, setConfirmModalOpen] = useState(false);
    const [confirmed, setConfirmed] = useState(false);
    const [sendEmail, setSendEmail] = useState(false);
    const [recipientEmail, setRecipientEmail] = useState(job.client_email || '');
    const [recipientName, setRecipientName] = useState(job.contact_person || job.client_name || '');
    const [emailSubject, setEmailSubject] = useState(
        `Site Survey & Measurement Completed: Job #${job.job_number} - HS Creations`
    );
    const [emailBody, setEmailBody] = useState('');

    const cameraInputRef = useRef<HTMLInputElement | null>(null);
    const galleryInputRef = useRef<HTMLInputElement | null>(null);

    const generateDefaultEmailContent = (customNote: string) => {
        const clientGreeting = job.contact_person
            ? `Dear ${job.contact_person},`
            : job.client_name
            ? `Dear ${job.client_name},`
            : 'Dear Customer,';

        const customNotesSnippet = customNote.trim()
            ? `\n\nSurvey Summary & Dimensions:\n${customNote.trim()}`
            : '';

        return `${clientGreeting}\n\nWe are pleased to inform you that our technicians have completed the on-site survey and dimensional measurements for your job order #${job.job_number} ("${job.title}").\n\nThe job has now progressed to the Measurement Completed stage. Our team will proceed with drafting and technical review based on the gathered dimensions.${customNotesSnippet}\n\nIf you have any questions or require modifications, please contact us at any time.\n\nBest regards,\n${currentUser?.name || 'HS Creations Team'}\nHS Creations`;
    };

    const handleFilesSelected = async (fileList: FileList | null) => {
        if (!fileList || fileList.length === 0) return;
        setIsCompressingPhotos(true);
        try {
            const rawFiles = Array.from(fileList);
            const processedFiles = await compressImages(rawFiles);
            setPhotos((prev) => [...prev, ...processedFiles]);
            setPhotoCaptions((prev) => [...prev, ...processedFiles.map(() => '')]);

            // Generate object URL previews for instant visual feedback
            const newPreviews = processedFiles.map((file) => URL.createObjectURL(file));
            setPhotoPreviews((prev) => [...prev, ...newPreviews]);
        } catch (err) {
            console.warn('[OnSiteMeasurement] Image compression failed, falling back to original files:', err);
            const rawFiles = Array.from(fileList);
            setPhotos((prev) => [...prev, ...rawFiles]);
            setPhotoCaptions((prev) => [...prev, ...rawFiles.map(() => '')]);

            const newPreviews = rawFiles.map((file) => URL.createObjectURL(file));
            setPhotoPreviews((prev) => [...prev, ...newPreviews]);
        } finally {
            setIsCompressingPhotos(false);
        }
    };

    const handleCaptionChange = (index: number, val: string) => {
        setPhotoCaptions((prev) => {
            const next = [...prev];
            next[index] = val;
            return next;
        });
    };

    const handleRemoveStagedPhoto = (index: number) => {
        setPhotos((prev) => prev.filter((_, idx) => idx !== index));
        setPhotoCaptions((prev) => prev.filter((_, idx) => idx !== index));
        setPhotoPreviews((prev) => {
            if (prev[index]) {
                URL.revokeObjectURL(prev[index]);
            }
            return prev.filter((_, idx) => idx !== index);
        });
    };

    // Delete already confirmed uploaded photo (Strictly Admin only)
    const handleDeleteUploadedPhoto = (attachmentId: number) => {
        if (!isAdmin) return;
        if (confirm('Delete this site photo permanently? (Admin action)')) {
            router.delete(route('jobs.attachments.destroy', [job.id, attachmentId]), {
                preserveScroll: true,
            });
        }
    };

    // Open confirmation modal when Done button is pressed
    const handleOpenConfirmModal = (e: React.MouseEvent) => {
        e.preventDefault();
        setErrorMessage(null);

        // Compulsory checks
        const totalPhotos = photos.length + confirmedSitePhotos.length;
        if (totalPhotos === 0) {
            setErrorMessage('Site photos are compulsory. Please snap or upload at least one site photo before completing the survey.');
            return;
        }

        const hours = parseFloat(measurementHours);
        if (!measurementHours || isNaN(hours) || hours <= 0) {
            setErrorMessage('On-site labor time is compulsory. Please enter or select the labor hours spent on site.');
            return;
        }

        setConfirmed(false);
        setSendEmail(false);
        setRecipientEmail(job.client_email || '');
        setRecipientName(job.contact_person || job.client_name || '');
        setEmailSubject(`Site Survey & Measurement Completed: Job #${job.job_number} - HS Creations`);
        setEmailBody(generateDefaultEmailContent(note));
        setConfirmModalOpen(true);
    };

    // Final confirmation submit inside the modal
    const handleFinalConfirm = (e: React.FormEvent) => {
        e.preventDefault();
        if (isSubmitting) return;

        const totalPhotos = photos.length + confirmedSitePhotos.length;
        if (totalPhotos === 0) {
            setErrorMessage('Site photos are compulsory. Please snap or upload at least one site photo before completing.');
            return;
        }

        const hours = parseFloat(measurementHours);
        if (!measurementHours || isNaN(hours) || hours <= 0) {
            setErrorMessage('On-site labor time is compulsory. Please enter the labor hours spent on site.');
            return;
        }

        if (!confirmed) {
            setErrorMessage('Please authenticate and confirm completion by ticking the confirmation box.');
            return;
        }

        if (sendEmail && !recipientEmail.trim()) {
            setErrorMessage('Please provide a valid client recipient email address.');
            return;
        }

        setIsSubmitting(true);
        setErrorMessage(null);

        const formData = new FormData();
        formData.append('note', note.trim());
        formData.append('confirmed', '1');
        formData.append('confirmed_by_name', currentUser?.name || 'Authorized Staff');
        formData.append('measurement_hours', measurementHours);
        if (defaultStaffId) {
            formData.append('measurement_staff_id', String(defaultStaffId));
        }
        if (measurementDate) {
            formData.append('measurement_date', measurementDate);
        }

        // Email notification parameters
        if (sendEmail && recipientEmail.trim()) {
            formData.append('send_email', '1');
            formData.append('recipient_email', recipientEmail.trim());
            formData.append('recipient_name', recipientName.trim());
            formData.append('email_subject', emailSubject.trim());
            formData.append('email_body', emailBody.trim());
        } else {
            formData.append('send_email', '0');
        }

        photos.forEach((file, pIdx) => {
            formData.append('photos[]', file);
            formData.append(`photo_captions[${pIdx}]`, photoCaptions[pIdx] || '');
        });

        router.post(route('jobs.complete-on-site', job.id), formData, {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => {
                setIsSubmitting(false);
                setIsSuccess(true);
                setPhotos([]);
                setPhotoPreviews([]);
                setPhotoCaptions([]);
                setNote('');
                setMeasurementHours('');
                if (onCompleted) {
                    onCompleted();
                }
                setTimeout(() => {
                    setIsSuccess(false);
                    setConfirmModalOpen(false);
                }, 2400);
            },
            onError: (errors) => {
                setIsSubmitting(false);
                setIsSuccess(false);
                const firstErr = Object.values(errors)[0];
                setErrorMessage(typeof firstErr === 'string' ? firstErr : 'Failed to complete on-site phase.');
            },
        });
    };

    // Redo site survey action (Admin only)
    const handleRedoSiteSurvey = () => {
        if (!isAdmin || isRedoing) return;

        if (
            confirm(
                `Reopen site survey for Job #${job.job_number}? The job will return to the 'On Site' workflow stage so field measurements and photos can be redone.`
            )
        ) {
            setIsRedoing(true);
            router.post(
                route('jobs.redo-on-site', job.id),
                {},
                {
                    preserveScroll: true,
                    onSuccess: () => {
                        setIsRedoing(false);
                        setIsOpen(true);
                    },
                    onError: () => {
                        setIsRedoing(false);
                    },
                }
            );
        }
    };

    return (
        <div
            className={`rounded-2xl border-2 border-[#0284C7]/40 bg-[#0284C7]/5 dark:bg-[#0284C7]/10 shadow-sm transition-all overflow-hidden ${className}`}
        >
            {/* Lightbox for viewing photos directly from the section */}
            <PhotoLightbox
                attachment={activeLightboxPhoto}
                open={!!activeLightboxPhoto}
                onClose={() => setActiveLightboxPhoto(null)}
            />

            {/* Accordion Header Bar (Default Closed) */}
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="w-full flex items-center justify-between p-4 sm:p-5 text-left transition-colors hover:bg-[#0284C7]/10 focus:outline-none cursor-pointer"
                aria-expanded={isOpen}
            >
                <div className="flex items-center gap-3 min-w-0">
                    <div className="h-9 w-9 rounded-xl bg-[#0284C7] text-white flex items-center justify-center shrink-0 shadow-xs">
                        <Camera className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="text-sm sm:text-base font-bold text-foreground truncate">
                                Active On-Site Survey &amp; Measurements
                            </h4>
                            {isCurrentlyOnSite ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#0284C7] text-white shrink-0">
                                    On Site
                                </span>
                            ) : confirmedSitePhotos.length > 0 ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 shrink-0">
                                    Survey Completed ({confirmedSitePhotos.length} photos)
                                </span>
                            ) : (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-muted text-muted-foreground border border-border/80 shrink-0">
                                    Survey Records
                                </span>
                            )}
                            {photos.length > 0 && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-[#10B981] text-white shrink-0">
                                    {photos.length} new photo{photos.length > 1 ? 's' : ''} staged
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">
                            Upload site photos, log field measurement notes, and review dimensional evidence.
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 ml-2">
                    <span className="text-[11px] font-semibold text-muted-foreground hidden sm:inline">
                        {isOpen ? 'Collapse' : 'Expand'}
                    </span>
                    <div className="h-7 w-7 rounded-lg bg-background/80 border border-border/80 flex items-center justify-center text-foreground">
                        <ChevronDown
                            className={`h-4 w-4 transition-transform duration-200 ${
                                isOpen ? 'rotate-180 text-primary' : 'text-muted-foreground'
                            }`}
                        />
                    </div>
                </div>
            </button>

            {/* Accordion Body Content */}
            {isOpen && (
                <div className="p-4 sm:p-5 pt-0 border-t border-[#0284C7]/20 space-y-4">
                    {errorMessage && (
                        <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-400 font-semibold flex items-center gap-2">
                            <AlertCircle className="h-4 w-4 shrink-0" />
                            <span>{errorMessage}</span>
                        </div>
                    )}

                    <div className="space-y-4 pt-4">
                        {/* 1. Confirmed Uploaded Site Photos (View from section, Admin-only deletion) */}
                        {confirmedSitePhotos.length > 0 && (
                            <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <Label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                                        <ImageIcon className="h-3.5 w-3.5 text-[#0284C7]" />
                                        <span>Confirmed Site Photos</span>
                                        <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-primary text-primary-foreground">
                                            {confirmedSitePhotos.length}
                                        </span>
                                    </Label>
                                    <span className="text-[11px] text-muted-foreground">
                                        Click any photo to view full size
                                    </span>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5 pt-1">
                                    {confirmedSitePhotos.map((photo) => {
                                        const photoNum =
                                            photo.photo_number ||
                                            `${job.job_number.replace(/^JOB-/i, '')}.${photo.photo_index || photo.id}`;

                                        return (
                                            <div
                                                key={photo.id}
                                                className="relative group aspect-square rounded-xl overflow-hidden border border-border/80 bg-background shadow-xs hover:border-primary transition-colors"
                                            >
                                                {/* Clickable Image button to open lightbox */}
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setActiveLightboxPhoto({ ...photo, job_ticket: job })
                                                    }
                                                    className="w-full h-full block focus:outline-none cursor-pointer"
                                                    title={`View Photo #${photoNum}`}
                                                >
                                                    <img
                                                        src={photo.url}
                                                        alt={photo.caption || photo.file_name}
                                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                                    />
                                                    <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/85 backdrop-blur-xs text-[9px] font-mono font-black text-white leading-none shadow-xs">
                                                        #{photoNum}
                                                    </span>
                                                    <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                        <div className="h-6 w-6 rounded-full bg-black/60 text-white flex items-center justify-center">
                                                            <Eye className="h-3.5 w-3.5" />
                                                        </div>
                                                    </div>
                                                </button>

                                                {/* Admin-only photo deletion button */}
                                                {isAdmin && (
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleDeleteUploadedPhoto(photo.id);
                                                        }}
                                                        className="absolute top-1.5 right-1.5 h-5 w-5 rounded-full bg-red-600/90 hover:bg-red-700 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center shadow-xs cursor-pointer z-10"
                                                        title="Delete photo (Admin only)"
                                                    >
                                                        <X className="h-3 w-3" />
                                                    </button>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* 2. Photo Capture & Uploads (Staged Photos) */}
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                                    <Camera className="h-3.5 w-3.5 text-[#0284C7]" />
                                    <span>Site Photos</span>
                                    <span className="text-red-500 font-bold">*</span>
                                    <span className="text-[10px] text-red-500 font-medium">(Compulsory)</span>
                                    {photos.length > 0 && (
                                        <span className="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-[#0284C7] text-white">
                                            {photos.length} staged
                                        </span>
                                    )}
                                </Label>
                                <span className="text-[11px] text-muted-foreground">
                                    JPG, PNG, WEBP, HEIC up to 25MB each
                                </span>
                            </div>

                            {/* Hidden Inputs for Direct Camera vs Gallery Picker */}
                            <input
                                ref={cameraInputRef}
                                type="file"
                                accept="image/*"
                                capture="environment"
                                multiple
                                className="hidden"
                                onChange={(e) => {
                                    handleFilesSelected(e.target.files);
                                    e.target.value = '';
                                }}
                            />
                            <input
                                ref={galleryInputRef}
                                type="file"
                                accept="image/*,.heic,.heif,.pdf"
                                multiple
                                className="hidden"
                                onChange={(e) => {
                                    handleFilesSelected(e.target.files);
                                    e.target.value = '';
                                }}
                            />

                            {/* Action buttons to trigger camera or file picker */}
                            <div className="flex flex-wrap items-center gap-2">
                                {canUploadPhotos && (
                                    <>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            disabled={isCompressingPhotos}
                                            onClick={() => cameraInputRef.current?.click()}
                                            className="h-9 gap-1.5 text-xs font-bold bg-card hover:bg-accent border-border/80"
                                        >
                                            <Camera className="h-4 w-4 text-[#0284C7]" />
                                            <span>Snap Camera Photo</span>
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            disabled={isCompressingPhotos}
                                            onClick={() => galleryInputRef.current?.click()}
                                            className="h-9 gap-1.5 text-xs font-bold bg-card hover:bg-accent border-border/80"
                                        >
                                            <ImageIcon className="h-4 w-4 text-[#0284C7]" />
                                            <span>Browse Photos / Files</span>
                                        </Button>
                                    </>
                                )}
                                {isCompressingPhotos && (
                                    <div className="flex items-center gap-2 text-xs font-semibold text-[#0284C7] py-1 px-2.5 rounded-lg bg-[#0284C7]/10 border border-[#0284C7]/20 animate-pulse">
                                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0284C7]" />
                                        <span>Compressing image for fast upload...</span>
                                    </div>
                                )}
                            </div>

                            {/* Staged Photo Previews with Caption Inputs */}
                            {photoPreviews.length > 0 && (
                                <div className="space-y-2 pt-1.5">
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                                        Staged Photos &amp; Captions ({photos.length})
                                    </span>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
                                        {photoPreviews.map((previewUrl, idx) => (
                                            <div
                                                key={idx}
                                                className="flex items-center gap-2.5 p-2 rounded-xl border border-border/80 bg-background/80 shadow-xs group"
                                            >
                                                <div className="relative h-16 w-16 rounded-lg overflow-hidden border border-border shrink-0 bg-background">
                                                    <img
                                                        src={previewUrl}
                                                        alt={`Staged preview ${idx + 1}`}
                                                        className="w-full h-full object-cover"
                                                    />
                                                    <span className="absolute bottom-1 left-1 px-1 py-0.5 rounded bg-primary text-[8px] font-black uppercase text-primary-foreground leading-none">
                                                        #{idx + 1}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveStagedPhoto(idx)}
                                                        className="absolute top-1 right-1 p-0.5 rounded-full bg-black/75 hover:bg-red-600 text-white transition-colors cursor-pointer"
                                                        title="Remove staged photo"
                                                    >
                                                        <X className="h-3 w-3" />
                                                    </button>
                                                </div>
                                                <div className="flex-1 min-w-0 space-y-1">
                                                    <p className="text-[10px] text-muted-foreground truncate" title={photos[idx]?.name}>
                                                        {photos[idx]?.name}
                                                    </p>
                                                    <Input
                                                        type="text"
                                                        placeholder="Photo caption (e.g. Fascia height, Wall masonry)..."
                                                        value={photoCaptions[idx] || ''}
                                                        onChange={(e) => handleCaptionChange(idx, e.target.value)}
                                                        className="h-7 text-xs rounded-lg bg-card"
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* 3. Field Notes & Measurement Specifications */}
                        <div className="space-y-1.5">
                            <Label htmlFor="on_site_note_input" className="text-xs font-bold text-foreground flex items-center gap-1.5">
                                <FileText className="h-3.5 w-3.5 text-[#0284C7]" />
                                <span>On-Site Survey Notes &amp; Dimension Specifications</span>
                            </Label>
                            <Textarea
                                id="on_site_note_input"
                                rows={3}
                                value={note}
                                onChange={(e) => setNote(e.target.value)}
                                placeholder="Enter verified measurements (e.g. Fascia: 4500mm W x 1200mm H), access clearances, electrical feed location, masonry condition, or site obstacles..."
                                className="text-xs rounded-xl resize-none bg-background/80"
                            />
                        </div>

                        {/* 4. Compulsory Labor Time Duration Recording (Assigned Staff completely removed) */}
                        <div className="p-3 sm:p-3.5 rounded-xl bg-background/70 border border-border/80 space-y-2.5">
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                                    <Clock className="h-3.5 w-3.5 text-[#22396F]" />
                                    <span>On-Site Labor Time</span>
                                    <span className="text-red-500 font-bold">*</span>
                                    <span className="text-[10px] text-red-500 font-medium">(Compulsory)</span>
                                </span>
                                <span className="text-[10px] text-muted-foreground">
                                    Required labor hours spent on site
                                </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                                {[
                                    { label: '30m', val: '0.5' },
                                    { label: '45m', val: '0.75' },
                                    { label: '1.0h', val: '1.0' },
                                    { label: '1.5h', val: '1.5' },
                                    { label: '2.0h', val: '2.0' },
                                    { label: '3.0h', val: '3.0' },
                                ].map((preset) => (
                                    <button
                                        type="button"
                                        key={preset.val}
                                        onClick={() => setMeasurementHours(preset.val)}
                                        className={`px-2 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                                            measurementHours === preset.val
                                                ? 'bg-[#22396F] text-[#FCF1D0] border-[#22396F]'
                                                : 'bg-card hover:bg-muted text-foreground border-border/80'
                                        }`}
                                    >
                                        {preset.label}
                                    </button>
                                ))}
                                <Input
                                    type="number"
                                    step="0.25"
                                    min="0.01"
                                    max="24"
                                    required
                                    placeholder="Custom hrs *"
                                    value={measurementHours}
                                    onChange={(e) => setMeasurementHours(e.target.value)}
                                    className="h-7 w-28 text-xs rounded-lg inline-block font-semibold"
                                />
                            </div>
                        </div>

                        {/* 5. Action Bar: "Done" button is ONLY visible during active On Site stage */}
                        {isCurrentlyOnSite && (
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                                <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                                    <Sparkles className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                                    <span>
                                        Clicking <strong>Done</strong> logs all photos and notes, and opens confirmation to advance stage to{' '}
                                        <span className="font-bold text-foreground">Measurement Completed</span>.
                                    </span>
                                </div>

                                <Button
                                    type="button"
                                    onClick={handleOpenConfirmModal}
                                    disabled={isSubmitting || !canComplete}
                                    className="h-10 px-6 gap-2 rounded-xl text-xs font-extrabold bg-[#10B981] hover:bg-[#059669] text-white shadow-md self-end sm:self-auto cursor-pointer"
                                >
                                    <CheckCircle2 className="h-4 w-4" />
                                    <span>Done (Complete Stage)</span>
                                    <ArrowRight className="h-3.5 w-3.5" />
                                </Button>
                            </div>
                        )}

                        {/* 6. Admin Redo Site Survey Button (Only shown when stage is past On Site, e.g. Measurement Completed) */}
                        {!isCurrentlyOnSite && isAdmin && (
                            <div className="pt-2 flex items-center justify-end border-t border-border/40">
                                <button
                                    type="button"
                                    onClick={handleRedoSiteSurvey}
                                    disabled={isRedoing}
                                    className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-muted-foreground/60 border border-dashed border-border/80 bg-background/50 hover:bg-[#22396F]/10 hover:text-foreground hover:border-[#22396F]/60 transition-all duration-200 cursor-pointer shadow-none hover:shadow-xs"
                                    title="Admin: Reopen on-site stage for field revisit or respecification"
                                >
                                    {isRedoing ? (
                                        <>
                                            <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground group-hover:text-primary" />
                                            <span>Reopening Survey...</span>
                                        </>
                                    ) : (
                                        <>
                                            <RotateCcw className="h-3.5 w-3.5 text-muted-foreground/70 group-hover:text-primary transition-colors" />
                                            <span>Redo site survey</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Confirmation & Client Email Modal */}
            <Dialog open={confirmModalOpen} onOpenChange={setConfirmModalOpen}>
                <DialogContent className="sm:max-w-2xl w-[95vw] max-h-[90vh] overflow-y-auto p-5 sm:p-7 rounded-2xl">
                    <DialogHeader className="text-left">
                        <DialogTitle className="flex items-center gap-2 text-lg font-bold">
                            <div className="h-8 w-8 rounded-xl bg-[#10B981]/15 text-[#10B981] flex items-center justify-center shrink-0">
                                <CheckCircle2 className="h-4 w-4" />
                            </div>
                            <span>Confirm On-Site Survey Completion</span>
                        </DialogTitle>
                        <DialogDescription className="text-xs sm:text-sm">
                            Complete survey tasks and transition job{' '}
                            <strong className="text-foreground">#{job.job_number}</strong> to{' '}
                            <span className="font-bold text-primary">Measurement Completed</span>.
                        </DialogDescription>
                    </DialogHeader>

                    {isSubmitting || isSuccess ? (
                        <div className="py-4">
                            <DeliveryAnimationState
                                type="measurement_complete"
                                isSubmitting={isSubmitting}
                                isSuccess={isSuccess}
                                recipientName={recipientName || currentUser?.name || 'On-Site Specialist'}
                                recipientEmail={sendEmail ? recipientEmail : undefined}
                                onClose={() => {
                                    setIsSuccess(false);
                                    setConfirmModalOpen(false);
                                }}
                            />
                        </div>
                    ) : (
                        <>
                            {errorMessage && (
                                <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-600 dark:text-red-400 font-semibold flex items-center gap-2">
                                    <AlertCircle className="h-4 w-4 shrink-0" />
                                    <span>{errorMessage}</span>
                                </div>
                            )}

                            <form onSubmit={handleFinalConfirm} className="space-y-4 pt-2">
                        {/* Summary of items recorded */}
                        <div className="p-3.5 rounded-xl bg-accent/40 border border-border/80 space-y-1.5">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                                Stage Transition Summary
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                <div>
                                    <span className="text-muted-foreground">Photos to upload: </span>
                                    <span className="font-bold text-foreground">
                                        {photos.length > 0 ? `${photos.length} photo(s)` : 'None'}
                                    </span>
                                </div>
                                {measurementHours && parseFloat(measurementHours) > 0 && (
                                    <div>
                                        <span className="text-muted-foreground">Logged Hours: </span>
                                        <span className="font-bold text-foreground">{measurementHours} hrs</span>
                                    </div>
                                )}
                                {note.trim() && (
                                    <div className="sm:col-span-2">
                                        <span className="text-muted-foreground">Notes recorded: </span>
                                        <span className="font-semibold text-foreground italic line-clamp-2">
                                            "{note.trim()}"
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Email Client Notification Section */}
                        <div className="p-4 rounded-2xl bg-secondary/40 border border-border/80 space-y-3">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Mail className="h-4 w-4 text-primary" />
                                    <span className="text-xs font-bold text-foreground">
                                        Email Notification to Client
                                    </span>
                                </div>
                                <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold">
                                    <input
                                        type="checkbox"
                                        checked={sendEmail}
                                        onChange={(e) => setSendEmail(e.target.checked)}
                                        className="h-4 w-4 rounded border-border text-primary focus:ring-primary cursor-pointer"
                                    />
                                    <span>Send Email</span>
                                </label>
                            </div>

                            {sendEmail && (
                                <div className="space-y-3 pt-2 border-t border-border/60">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        <div>
                                            <Label htmlFor="onsite_client_recipient_email" className="text-[11px] font-semibold">
                                                Client Email Address <span className="text-red-500">*</span>
                                            </Label>
                                            <Input
                                                id="onsite_client_recipient_email"
                                                type="email"
                                                required={sendEmail}
                                                value={recipientEmail}
                                                onChange={(e) => setRecipientEmail(e.target.value)}
                                                placeholder="client@company.com"
                                                className="h-8 text-xs rounded-lg mt-1"
                                            />
                                        </div>
                                        <div>
                                            <Label htmlFor="onsite_client_recipient_name" className="text-[11px] font-semibold">
                                                Recipient Name
                                            </Label>
                                            <Input
                                                id="onsite_client_recipient_name"
                                                value={recipientName}
                                                onChange={(e) => setRecipientName(e.target.value)}
                                                placeholder="Client Name"
                                                className="h-8 text-xs rounded-lg mt-1"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <Label htmlFor="onsite_client_email_subject" className="text-[11px] font-semibold">
                                            Email Subject Line <span className="text-red-500">*</span>
                                        </Label>
                                        <Input
                                            id="onsite_client_email_subject"
                                            required={sendEmail}
                                            value={emailSubject}
                                            onChange={(e) => setEmailSubject(e.target.value)}
                                            className="h-8 text-xs rounded-lg mt-1"
                                        />
                                    </div>

                                    <div>
                                        <div className="flex items-center justify-between mb-1">
                                            <Label htmlFor="onsite_client_email_body" className="text-[11px] font-semibold">
                                                Email Message Content (Editable)
                                            </Label>
                                            <span className="text-[10px] text-muted-foreground">
                                                Will be logged in Stage Emails
                                            </span>
                                        </div>
                                        <Textarea
                                            id="onsite_client_email_body"
                                            required={sendEmail}
                                            rows={4}
                                            value={emailBody}
                                            onChange={(e) => setEmailBody(e.target.value)}
                                            className="text-xs font-mono rounded-lg leading-relaxed"
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* User Authentication & Confirmation Tick */}
                        <div className="p-3.5 rounded-2xl bg-primary/10 border-2 border-primary/30 flex items-start gap-3">
                            <input
                                type="checkbox"
                                id="confirm_on_site_auth_tick"
                                required
                                checked={confirmed}
                                onChange={(e) => setConfirmed(e.target.checked)}
                                className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-primary cursor-pointer"
                            />
                            <label
                                htmlFor="confirm_on_site_auth_tick"
                                className="text-xs text-foreground cursor-pointer font-medium leading-snug select-none"
                            >
                                I, <strong className="font-extrabold text-primary">{currentUser?.name || 'Staff Member'}</strong>, authenticate and confirm that on-site measurements and survey tasks are completed for job <strong>#{job.job_number}</strong>.
                            </label>
                        </div>

                        <DialogFooter className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2 pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setConfirmModalOpen(false)}
                                disabled={isSubmitting}
                                className="h-9 px-4 text-xs font-semibold"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={isSubmitting || !confirmed}
                                className="h-9 px-5 text-xs font-extrabold bg-[#10B981] hover:bg-[#059669] text-white gap-2 cursor-pointer"
                            >
                                {isSubmitting ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        <span>Completing Stage...</span>
                                    </>
                                ) : (
                                    <>
                                        <Check className="h-4 w-4" />
                                        <span>Confirm &amp; Move to Measurement Completed</span>
                                    </>
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                    </>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
