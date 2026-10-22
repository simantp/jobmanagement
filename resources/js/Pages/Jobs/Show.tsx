import React, { useEffect, useRef, useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import {
    JobTicket,
    JobStatus,
    JobPriority,
    PageProps,
    User,
    JobAttachment,
    JobDesignProofFile,
    WorkflowStage,
    Team,
} from '@/types';
import { StatusBadge, PriorityBadge } from '@/Components/ui/badge';
import { PhotoLightbox } from '@/Components/PhotoLightbox';
import { WorkflowStageDropdown } from '@/Components/WorkflowStageDropdown';
import { MeasurementTaskAssignmentCard } from '@/Components/MeasurementTaskAssignmentCard';
import { OnSiteMeasurementSection } from '@/Components/OnSiteMeasurementSection';
import { compressImages } from '@/lib/imageCompressor';
import { JobMaterialsManager } from '@/Components/JobMaterialsManager';
import { JobQuotesManager } from '@/Components/JobQuotesManager';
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
    ArrowLeft,
    Calendar,
    Clock,
    MapPin,
    Mail,
    Phone,
    PhoneCall,
    AlertCircle,
    User as UserIcon,
    Shield,
    CheckCircle2,
    MessageSquare,
    Plus,
    Trash2,
    Edit3,
    History,
    Camera,
    Image as ImageIcon,
    Wrench,
    Sparkles,
    Download,
    X,
    ArrowUpRight,
    Sliders,
    Lock,
    Send,
    Loader2,
    Archive,
    RotateCcw,
    FileText,
    Users,
    Briefcase,
    AtSign,
    UserCheck,
    ExternalLink,
    Check,
    Compass,
    Palette,
    Eye,
    ChevronDown,
    UserPlus,
} from 'lucide-react';
import { StaffMentionInput, MentionCandidate } from '@/Components/StaffMentionInput';
import { motion, AnimatePresence } from 'framer-motion';
import { formatDate, formatTimeAgo, formatDateTime } from '@/lib/utils';
import { hasPermission } from '@/lib/permissions';
import confetti from 'canvas-confetti';
import { TravelTimeModal } from '@/Components/TravelTimeModal';
import { MeasurementSmsModal } from '@/Components/MeasurementSmsModal';
import { JobStageHistoryTable } from '@/Components/JobStageHistoryTable';

interface JobShowProps {
    job: JobTicket;
    staffMembers: User[];
    workflowStages?: WorkflowStage[];
    teams?: Team[];
    officeAddress?: string;
}

export default function Show({ job, staffMembers, workflowStages = [], teams = [], officeAddress }: JobShowProps) {
    const { auth } = usePage<PageProps>().props;
    const user = auth.user;
    const isAdmin = user.role === 'admin';
    const canEditJob = isAdmin || hasPermission(user, 'jobs.edit');
    const canEditScheduleDetails = isAdmin || hasPermission(user, 'jobs.edit_schedule');
    const canArchiveJob = isAdmin || hasPermission(user, 'jobs.archive');
    const canCreateNotes = isAdmin || hasPermission(user, 'notes.create');
    const canUploadPhotos = isAdmin || hasPermission(user, 'photos.upload');

    const [activeLightboxPhoto, setActiveLightboxPhoto] = useState<JobAttachment | null>(null);
    const [highlightedPhotoId, setHighlightedPhotoId] = useState<number | null>(null);
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [archiveModalOpen, setArchiveModalOpen] = useState(false);
    const [travelModalOpen, setTravelModalOpen] = useState(false);
    const [measurementSmsModalOpen, setMeasurementSmsModalOpen] = useState(false);
    const [smsDrivingDuration, setSmsDrivingDuration] = useState<string | null>(null);
    const [smsDrivingDistance, setSmsDrivingDistance] = useState<string | null>(null);
    const [copiedTracking, setCopiedTracking] = useState(false);
    const [notePhotoPreviews, setNotePhotoPreviews] = useState<string[]>([]);
    const [isCompressingNotePhotos, setIsCompressingNotePhotos] = useState(false);
    const [isClaimingDesign, setIsClaimingDesign] = useState(false);
    const [isClaimingInstallation, setIsClaimingInstallation] = useState(false);

    // Client Call & Schedule Update State for Ready to Install stage
    const [callModalOpen, setCallModalOpen] = useState(false);
    const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
    const [rescheduleReason, setRescheduleReason] = useState('');
    const [isSubmittingReschedule, setIsSubmittingReschedule] = useState(false);
    const [isSubmittingApproval, setIsSubmittingApproval] = useState(false);

    // Installation Stage Reassignment (Admin only)
    const [reassignInstallationModalOpen, setReassignInstallationModalOpen] = useState(false);
    const [reassignType, setReassignType] = useState<'staff' | 'group' | 'team'>('staff');
    const [reassignStaffId, setReassignStaffId] = useState<string>('');
    const [reassignStaffIds, setReassignStaffIds] = useState<number[]>([]);
    const [reassignTeamId, setReassignTeamId] = useState<string>('');
    const [reassignInstructions, setReassignInstructions] = useState<string>('');
    const [reassignScheduledDate, setReassignScheduledDate] = useState<string>('');
    const [isSubmittingReassign, setIsSubmittingReassign] = useState(false);

    const handleOpenReassignModal = () => {
        setReassignType(
            (job.installation_assigned_type as 'staff' | 'group' | 'team') || (job.installation_team_id ? 'team' : 'staff')
        );
        setReassignStaffId(
            job.installation_claimed_by
                ? String(job.installation_claimed_by)
                : (job.installation_staff_ids?.[0] ? String(job.installation_staff_ids[0]) : '')
        );
        setReassignStaffIds(
            Array.isArray(job.installation_staff_ids) && job.installation_staff_ids.length > 0
                ? job.installation_staff_ids
                : []
        );
        setReassignTeamId(job.installation_team_id ? String(job.installation_team_id) : '');
        setReassignInstructions(job.installation_instructions || '');
        setReassignScheduledDate(
            job.installation_scheduled_date ? String(job.installation_scheduled_date).split('T')[0] : ''
        );
        setReassignInstallationModalOpen(true);
    };

    const handleReassignSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmittingReassign(true);
        router.post(
            route('jobs.assign-installation', job.id),
            {
                assignment_type: reassignType,
                staff_id: reassignType === 'staff' ? reassignStaffId : null,
                staff_ids: reassignType === 'group' ? reassignStaffIds : null,
                team_id: reassignType === 'team' ? reassignTeamId : null,
                instructions: reassignInstructions,
                scheduled_date: reassignScheduledDate || null,
            },
            {
                preserveScroll: true,
                onSuccess: () => setReassignInstallationModalOpen(false),
                onFinish: () => setIsSubmittingReassign(false),
            }
        );
    };

    const callForm = useForm({
        scheduled_date: job.installation_scheduled_date ? String(job.installation_scheduled_date).split('T')[0] : '',
        call_date: job.installation_call_date ? String(job.installation_call_date).split('T')[0] : new Date().toISOString().split('T')[0],
        client_confirmed: job.installation_client_confirmed || 'confirmed',
        client_notes: job.installation_client_notes || '',
        installation_team_id: job.installation_team_id ? String(job.installation_team_id) : '',
    });

    const handleRecordCallSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        callForm.post(route('jobs.record-installation-call', job.id), {
            preserveScroll: true,
            onSuccess: () => setCallModalOpen(false),
        });
    };

    const handleApproveInstallationSchedule = () => {
        setIsSubmittingApproval(true);
        router.post(
            route('jobs.respond-installation-schedule', job.id),
            { decision: 'approved' },
            {
                preserveScroll: true,
                onFinish: () => setIsSubmittingApproval(false),
            }
        );
    };

    const handleRequestRescheduleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!rescheduleReason.trim()) {
            alert('Please provide a reason why the installation date needs to be rescheduled.');
            return;
        }
        setIsSubmittingReschedule(true);
        router.post(
            route('jobs.respond-installation-schedule', job.id),
            { decision: 'reschedule_requested', reason: rescheduleReason },
            {
                preserveScroll: true,
                onFinish: () => {
                    setIsSubmittingReschedule(false);
                    setRescheduleModalOpen(false);
                    setRescheduleReason('');
                },
            }
        );
    };
    const [completeDesignModalOpen, setCompleteDesignModalOpen] = useState(false);
    const [completeDesignFiles, setCompleteDesignFiles] = useState<File[]>([]);
    const [completeDesignTitle, setCompleteDesignTitle] = useState('');
    const [completeDesignNotes, setCompleteDesignNotes] = useState('');
    const [isSubmittingDesignComplete, setIsSubmittingDesignComplete] = useState(false);
    const [viewingPdfModalFile, setViewingPdfModalFile] = useState<{ file_url: string; file_name: string } | null>(null);
    const [viewingImageModalUrl, setViewingImageModalUrl] = useState<string | null>(null);
    const [isScheduleOpen, setIsScheduleOpen] = useState(false);
    const [isCustomerDetailsOpen, setIsCustomerDetailsOpen] = useState(false);
    const [isJobOrderDetailsOpen, setIsJobOrderDetailsOpen] = useState(false);

    const handleClaimDesign = () => {
        setIsClaimingDesign(true);
        router.post(
            route('jobs.claim-design', job.id),
            {},
            {
                preserveScroll: true,
                onFinish: () => setIsClaimingDesign(false),
            }
        );
    };

    const handleClaimInstallation = () => {
        setIsClaimingInstallation(true);
        router.post(
            route('jobs.claim-installation', job.id),
            {},
            {
                preserveScroll: true,
                onFinish: () => setIsClaimingInstallation(false),
            }
        );
    };

    const handleCompleteDesignFilesSelected = (files: FileList | null) => {
        if (!files) return;
        const validFiles = Array.from(files).filter((file) => {
            const ext = file.name.split('.').pop()?.toLowerCase();
            return ['pdf', 'jpg', 'jpeg', 'png'].includes(ext || '');
        });
        setCompleteDesignFiles((prev) => [...prev, ...validFiles]);
    };

    const removeCompleteDesignFile = (index: number) => {
        setCompleteDesignFiles((prev) => prev.filter((_, i) => i !== index));
    };

    const handleCompleteDesignSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (completeDesignFiles.length === 0) {
            alert('Please attach at least one artwork file (PDF, JPG, or PNG).');
            return;
        }

        const completedStage = workflowStages.find(
            (s) => s.slug === 'design-completed' || s.name.toLowerCase().includes('design completed')
        );

        if (!completedStage) {
            alert('Design Completed workflow stage could not be located.');
            return;
        }

        setIsSubmittingDesignComplete(true);
        const formData = new FormData();
        formData.append('_method', 'PATCH');
        formData.append('stage_id', String(completedStage.id));
        formData.append('confirmed', '1');
        formData.append('confirmed_by_name', user.name);
        if (completeDesignTitle.trim()) {
            formData.append('design_title', completeDesignTitle.trim());
        }
        if (completeDesignNotes.trim()) {
            formData.append('transition_notes', completeDesignNotes.trim());
        }
        completeDesignFiles.forEach((file) => {
            formData.append('design_files[]', file);
        });

        router.post(route('jobs.update-stage', job.id), formData, {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => {
                setIsSubmittingDesignComplete(false);
                setCompleteDesignModalOpen(false);
                setCompleteDesignFiles([]);
                setCompleteDesignTitle('');
                setCompleteDesignNotes('');
                confetti({
                    particleCount: 70,
                    spread: 60,
                    origin: { y: 0.6 },
                });
            },
            onError: () => {
                setIsSubmittingDesignComplete(false);
            },
        });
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

    const noteCameraRef = useRef<HTMLInputElement>(null);
    const noteGalleryRef = useRef<HTMLInputElement>(null);

    // Form for posting a note / progress log with photos
    // Form for posting a note / progress log with photos
    const noteForm = useForm<{
        content: string;
        type: 'note' | 'time_log';
        photos: File[];
        tagged_user_ids: number[];
    }>({
        content: '',
        type: 'note',
        photos: [],
        tagged_user_ids: [],
    });

    const [taggedUsers, setTaggedUsers] = useState<User[]>([]);

    // Assemble mention candidates based on user role and permissions:
    // Admin can tag any staff member.
    // Staff can tag related team members, job assignee, job creator, or department heads/admins.
    const mentionCandidates: MentionCandidate[] = React.useMemo(() => {
        const list: MentionCandidate[] = [];
        const seenIds = new Set<number>();

        // Related team member IDs for this job
        const teamMemberIds = new Set<number>();
        if (job.team?.leader?.id) teamMemberIds.add(job.team.leader.id);
        job.team?.members?.forEach((m) => teamMemberIds.add(m.id));
        if (job.assigned_to) teamMemberIds.add(job.assigned_to);
        if (job.created_by) teamMemberIds.add(job.created_by);

        staffMembers.forEach((member) => {
            if (member.id === user.id) return; // Don't tag self
            if (seenIds.has(member.id)) return;

            const isMemberAdmin = member.role === 'admin';
            const isTeamMember = teamMemberIds.has(member.id);
            const isDeptColleague = user.department && member.department && user.department === member.department;

            // Admin can tag everyone. Staff can tag admins, related team members, or department colleagues.
            const isEligible = isAdmin || isMemberAdmin || isTeamMember || isDeptColleague;
            if (!isEligible) return;

            seenIds.add(member.id);

            let badge = isMemberAdmin ? 'Admin / Lead' : 'Staff';
            let badgeColor = isMemberAdmin
                ? 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20'
                : 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20';

            if (isTeamMember) {
                badge = 'Job Crew';
                badgeColor = 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20';
            } else if (isDeptColleague && !isMemberAdmin) {
                badge = 'Dept Colleague';
                badgeColor = 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20';
            }

            list.push({
                user: member,
                tagLabel: `@${member.name}`,
                subLabel: member.department || (isMemberAdmin ? 'Operations / Admin' : 'Specialist'),
                badge,
                badgeColor,
            });
        });

        return list;
    }, [staffMembers, user, isAdmin, job]);

    const handleMentionTagged = (taggedUser: User) => {
        setTaggedUsers((prev) => {
            if (prev.some((u) => u.id === taggedUser.id)) return prev;
            return [...prev, taggedUser];
        });
        noteForm.setData((prev) => {
            const nextIds = prev.tagged_user_ids.includes(taggedUser.id)
                ? prev.tagged_user_ids
                : [...prev.tagged_user_ids, taggedUser.id];
            return {
                ...prev,
                tagged_user_ids: nextIds,
            };
        });
    };

    // Form for editing job details
    const editForm = useForm({
        title: job.title || '',
        service_type: job.service_type || '',
        description: job.description || '',
        client_name: job.client_name || '',
        contact_person: job.contact_person || '',
        client_email: job.client_email || '',
        client_phone: job.client_phone || '',
        location: job.location || '',
        priority: job.priority || 'medium',
        status: job.status || 'pending',
        assigned_to: job.assigned_to ? String(job.assigned_to) : '',
        team_id: job.team_id ? String(job.team_id) : '',
        due_date: job.due_date ? String(job.due_date).split('T')[0] : '',
    });

    const [teamAssignModalOpen, setTeamAssignModalOpen] = useState(false);
    const teamAssignForm = useForm({
        team_id: job.team_id ? String(job.team_id) : '',
    });

    const handleAssignTeam = (e: React.FormEvent) => {
        e.preventDefault();
        teamAssignForm.patch(route('jobs.assign-team', job.id), {
            preserveScroll: true,
            onSuccess: () => {
                setTeamAssignModalOpen(false);
                confetti({
                    particleCount: 50,
                    spread: 60,
                    origin: { y: 0.6 },
                });
            },
        });
    };

    const handleNotePhotosSelected = async (files: FileList | null) => {
        if (!files || files.length === 0) return;
        setIsCompressingNotePhotos(true);
        try {
            const rawFiles = Array.from(files);
            const processedFiles = await compressImages(rawFiles);
            const updatedFiles = [...noteForm.data.photos, ...processedFiles];
            noteForm.setData('photos', updatedFiles);

            const newPreviews = processedFiles.map((file) => URL.createObjectURL(file));
            setNotePhotoPreviews((prev) => [...prev, ...newPreviews]);
        } catch (err) {
            console.warn('[Jobs/Show] Image compression failed, falling back to original:', err);
            const rawFiles = Array.from(files);
            const updatedFiles = [...noteForm.data.photos, ...rawFiles];
            noteForm.setData('photos', updatedFiles);

            const newPreviews = rawFiles.map((file) => URL.createObjectURL(file));
            setNotePhotoPreviews((prev) => [...prev, ...newPreviews]);
        } finally {
            setIsCompressingNotePhotos(false);
        }
    };

    const removeNotePhoto = (index: number) => {
        const updatedFiles = noteForm.data.photos.filter((_, i) => i !== index);
        noteForm.setData('photos', updatedFiles);

        URL.revokeObjectURL(notePhotoPreviews[index]);
        setNotePhotoPreviews((prev) => prev.filter((_, i) => i !== index));
    };

    const handleAddNote = (e: React.FormEvent) => {
        e.preventDefault();
        const hasContent = !!noteForm.data.content.trim();
        const hasPhotos = noteForm.data.photos.length > 0;

        if (!hasContent && !hasPhotos) {
            return;
        }

        noteForm.post(route('jobs.add-note', job.id), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                noteForm.reset();
                setTaggedUsers([]);
                notePhotoPreviews.forEach((url) => URL.revokeObjectURL(url));
                setNotePhotoPreviews([]);
            },
        });
    };

    // Archive job (Soft delete - preserves all notes, attachments, materials)
    const handleArchiveJob = () => {
        router.delete(route('jobs.destroy', job.id), {
            onSuccess: () => {
                setArchiveModalOpen(false);
            },
        });
    };

    // Unarchive job (Restores ticket back to active status)
    const handleUnarchiveJob = () => {
        router.patch(route('jobs.restore', job.id));
    };

    const handleUpdateJobDetails = (e: React.FormEvent) => {
        e.preventDefault();
        editForm.patch(route('jobs.update', job.id), {
            preserveScroll: true,
            onSuccess: () => {
                setEditModalOpen(false);
            },
        });
    };

    const allAttachments = job.attachments || [];
    const notes = job.notes || [];

    const assignedDesigner = job.design_claimed_by_user || (job.design_claimed_by ? staffMembers.find((s) => s.id === job.design_claimed_by) : null);
    const isEligibleToClaimDesign = !job.design_claimed_by && (
        isAdmin ||
        (job.design_assigned_type === 'group' && Array.isArray(job.design_staff_ids) && job.design_staff_ids.includes(user.id)) ||
        (job.design_assigned_type === 'team' && !!user.team_id && user.team_id === job.design_team_id)
    );

    const isDesignAssignedUser = Boolean(job.design_claimed_by && job.design_claimed_by === user.id);
    const canCompleteDesign = (isAdmin || isDesignAssignedUser) && (
        job.current_stage?.slug === 'in-design-desk' ||
        job.current_stage_id === 6 ||
        Boolean(job.current_stage?.name?.toLowerCase().includes('in design'))
    );

    const assignedInstaller = job.installation_claimed_by_user || (job.installation_claimed_by ? staffMembers.find((s) => s.id === job.installation_claimed_by) : null);
    const isEligibleToClaimInstallation = !job.installation_claimed_by && (
        isAdmin ||
        (job.installation_assigned_type === 'group' && Array.isArray(job.installation_staff_ids) && job.installation_staff_ids.includes(user.id)) ||
        (job.installation_assigned_type === 'team' && (
            (job.installation_team?.members && job.installation_team.members.some((m) => m.id === user.id)) ||
            job.installation_team?.leader_id === user.id ||
            (!!user.team_id && user.team_id === job.installation_team_id)
        ))
    );

    // Can current user update client call / appointment details?
    const canUpdateInstallationCall = (
        isAdmin ||
        user.id === job.assigned_to ||
        user.id === job.installation_claimed_by ||
        (Array.isArray(job.installation_staff_ids) && job.installation_staff_ids.includes(user.id)) ||
        (job.current_stage?.slug === 'ready-to-install-call-client-and-set-date' || job.current_stage_id === 17)
    );

    // Is current user part of installation crew to approve/reschedule?
    const isInstallationCrewMember = (
        isAdmin ||
        (job.installation_team?.members && job.installation_team.members.some((m) => m.id === user.id)) ||
        job.installation_team?.leader_id === user.id ||
        (Array.isArray(job.installation_staff_ids) && job.installation_staff_ids.includes(user.id)) ||
        (assignedInstaller && assignedInstaller.id === user.id)
    );

    const allDesignFiles = React.useMemo(() => {
        const list: JobDesignProofFile[] = [];
        const seen = new Set<string>();
        job.design_proofs?.forEach((proof) => {
            proof.files?.forEach((f) => {
                const key = f.file_path || f.file_name || String(f.id);
                if (!seen.has(key)) {
                    seen.add(key);
                    list.push(f);
                }
            });
        });
        return list;
    }, [job.design_proofs]);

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
                            href={route('jobs.index')}
                            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-muted-foreground hover:text-foreground transition-colors group mb-1"
                        >
                            <ArrowLeft className="h-4 w-4 group-hover:-translate-x-0.5 transition-transform" />
                            <span>Back to Jobs</span>
                        </Link>

                        <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs sm:text-sm font-bold px-2 py-0.5 rounded-md bg-accent text-accent-foreground border border-border/60">
                                {job.job_number}
                            </span>
                            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground truncate max-w-xl">
                                {job.client_name}
                            </h1>
                            <PriorityBadge priority={job.priority} />
                            <StatusBadge status={job.status} />
                            {job.current_stage && (
                                <span
                                    className="text-xs font-semibold px-2.5 py-0.5 rounded-full text-white shadow-sm flex items-center gap-1.5"
                                    style={{ backgroundColor: job.current_stage.color || '#EA580C' }}
                                >
                                    <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                                    {job.current_stage.name}
                                </span>
                            )}
                            {job.team && (
                                <Link
                                    href={route('teams.show', job.team.id)}
                                    className="text-xs font-bold px-2.5 py-0.5 rounded-full text-white shadow-sm inline-flex items-center gap-1.5 hover:opacity-90 transition-opacity"
                                    style={{ backgroundColor: job.team.color || '#EA580C' }}
                                    title={`Team: ${job.team.name} (${job.team.specialty || 'General'})`}
                                >
                                    <Briefcase className="h-3 w-3" />
                                    <span>{job.team.name}</span>
                                </Link>
                            )}
                            {job.quotes && job.quotes.length > 0 && (
                                <span
                                    className={`text-xs font-bold px-2.5 py-0.5 rounded-full border flex items-center gap-1.5 ${
                                        job.quotes[0].status === 'approved'
                                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                                            : job.quotes[0].status === 'sent'
                                            ? 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/30'
                                            : job.quotes[0].status === 'changes_requested'
                                            ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30'
                                            : 'bg-slate-500/10 text-slate-700 dark:text-slate-400 border-slate-500/30'
                                    }`}
                                >
                                    <FileText className="h-3 w-3" />
                                    <span className="capitalize">Quote: {job.quotes[0].status.replace('_', ' ')}</span>
                                </span>
                            )}
                            {job.design_proofs && job.design_proofs.length > 0 && (
                                <span
                                    className={`text-xs font-bold px-2.5 py-0.5 rounded-full border flex items-center gap-1.5 ${
                                        job.design_proofs[0].status === 'approved'
                                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                                            : job.design_proofs[0].status === 'sent'
                                            ? 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/30'
                                            : job.design_proofs[0].status === 'changes_requested'
                                            ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30'
                                            : 'bg-slate-500/10 text-slate-700 dark:text-slate-400 border-slate-500/30'
                                    }`}
                                >
                                    <Sparkles className="h-3 w-3" />
                                    <span className="capitalize">Proof: {job.design_proofs[0].status.replace('_', ' ')}</span>
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {/* Open Job Specific Chat Room */}
                        <Button
                            variant="outline"
                            onClick={async () => {
                                try {
                                    const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content;
                                    const res = await fetch(route('chat.job-room', job.id), {
                                        method: 'POST',
                                        headers: {
                                            'X-CSRF-TOKEN': csrfToken || '',
                                            'Accept': 'application/json',
                                        },
                                    });
                                    if (res.ok) {
                                        const data = await res.json();
                                        window.location.href = `${route('dashboard')}?open_chat=${data.channel.id}`;
                                    }
                                } catch {
                                    // fallback
                                    window.location.href = `${route('dashboard')}?open_chat=general`;
                                }
                            }}
                            className="h-10 gap-1.5 text-xs sm:text-sm border-[#85ABAB]/40 hover:bg-[#85ABAB]/10 text-foreground"
                            title="Open Real-Time Chat Room for this Job"
                        >
                            <MessageSquare className="h-4 w-4 text-[#85ABAB]" />
                            <span>Job Chat</span>
                        </Button>

                        {/* Client Live Tracking Link Button */}
                        {job.tracking_token && (
                            <Button
                                variant="outline"
                                onClick={() => {
                                    const trackingUrl = route('jobs.public.tracking', job.tracking_token);
                                    navigator.clipboard.writeText(trackingUrl);
                                    setCopiedTracking(true);
                                    setTimeout(() => setCopiedTracking(false), 2000);
                                }}
                                className="h-10 gap-1.5 text-xs sm:text-sm border-[#22396F]/30 hover:bg-[#22396F]/10 text-foreground"
                                title="Copy Client Live Tracking Link"
                            >
                                {copiedTracking ? (
                                    <>
                                        <Check className="h-4 w-4 text-emerald-500" />
                                        <span>Link Copied!</span>
                                    </>
                                ) : (
                                    <>
                                        <ExternalLink className="h-4 w-4 text-primary" />
                                        <span>Tracking Link</span>
                                    </>
                                )}
                            </Button>
                        )}

                        {job.is_archived ? (
                            canArchiveJob && (
                                <Button
                                    onClick={handleUnarchiveJob}
                                    className="h-10 gap-2 text-xs sm:text-sm font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-sm"
                                >
                                    <RotateCcw className="h-4 w-4" />
                                    <span>Unarchive Job</span>
                                </Button>
                            )
                        ) : (
                            <>
                                {canEditJob && (
                                    <Button
                                        variant="secondary"
                                        onClick={() => setEditModalOpen(true)}
                                        className="h-10 gap-1.5 text-xs sm:text-sm"
                                        title="Edit Job Information"
                                    >
                                        <Edit3 className="h-4 w-4" />
                                        <span>Edit</span>
                                    </Button>
                                )}

                                {canArchiveJob && (
                                    <Button
                                        variant="outline"
                                        onClick={() => setArchiveModalOpen(true)}
                                        title="Archive Job"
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
            <Head title={`${job.job_number}: ${job.title} | HS Creations`} />

            {/* Archived Alert Banner */}
            {job.is_archived && (
                <div className="mb-6 p-4 sm:p-5 rounded-2xl bg-amber-500/10 border-2 border-amber-500/30 dark:border-amber-500/20 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <div className="p-2 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                            <Archive className="h-5 w-5" />
                        </div>
                        <div>
                            <h3 className="font-bold text-amber-900 dark:text-amber-200 text-sm sm:text-base">
                                This Job Ticket is Currently Archived
                            </h3>
                            <p className="text-xs sm:text-sm text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                                All work order requirements, materials, photos, and timeline records are safely preserved intact. Unarchiving will immediately restore this ticket to active operations.
                            </p>
                        </div>
                    </div>
                    {canArchiveJob && (
                        <Button
                            onClick={handleUnarchiveJob}
                            className="shrink-0 bg-amber-600 hover:bg-amber-700 text-white font-bold gap-2 text-xs sm:text-sm shadow-sm"
                        >
                            <RotateCcw className="h-4 w-4" />
                            <span>Unarchive Job</span>
                        </Button>
                    )}
                </div>
            )}

            {/* Photo Lightbox Dialog */}
            <PhotoLightbox
                attachment={activeLightboxPhoto}
                open={!!activeLightboxPhoto}
                onClose={() => setActiveLightboxPhoto(null)}
            />

            {/* Main Content: 2-Column Responsive Grid matching Lead Details */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
                {/* Left 2 Columns: Full Details of the Job Order */}
                <div className="lg:col-span-2 space-y-5">
                    {/* Confirmed Job Order & Specifications (Accordion, Default Closed) */}
                    <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5 shadow-sm space-y-4">
                        <div
                            onClick={() => setIsJobOrderDetailsOpen(!isJobOrderDetailsOpen)}
                            className="flex flex-wrap items-center justify-between pb-2 border-b border-border/60 gap-2 cursor-pointer select-none group"
                        >
                            <div className="flex items-center gap-2">
                                <FileText className="h-4 w-4 text-orange-500 shrink-0" />
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400">
                                            Confirmed Job Order &amp; Specifications
                                        </span>
                                    </div>
                                    <h2 className="text-base font-bold text-foreground group-hover:text-primary transition-colors mt-0.5">
                                        {job.title}
                                    </h2>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setIsJobOrderDetailsOpen(!isJobOrderDetailsOpen);
                                }}
                                className="p-1 rounded-lg hover:bg-accent/40 text-muted-foreground transition-colors cursor-pointer ml-auto"
                                aria-label={isJobOrderDetailsOpen ? 'Collapse Confirmed Job Order & Specifications section' : 'Expand Confirmed Job Order & Specifications section'}
                            >
                                <ChevronDown
                                    className={`h-5 w-5 transition-transform duration-200 ${
                                        isJobOrderDetailsOpen ? 'rotate-180 text-primary' : 'text-muted-foreground'
                                    }`}
                                />
                            </button>
                        </div>

                        {/* Accordion Content */}
                        {isJobOrderDetailsOpen && (
                            <div className="space-y-4 pt-1">
                                <div className="p-3.5 rounded-xl bg-orange-500/10 border border-orange-500/20">
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-orange-600 dark:text-orange-400 block">
                                        Confirmed Job Order
                                    </span>
                                    <p className="text-base font-extrabold text-foreground mt-0.5">
                                        {job.title}
                                    </p>
                                </div>

                                <div className="space-y-1.5">
                                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                                        Specifications, Dimensions &amp; Instructions
                                    </span>
                                    <div className="p-4 rounded-xl bg-accent/25 border border-border/60 text-sm leading-relaxed text-foreground whitespace-pre-line">
                                        {job.description || 'No detailed specifications notes provided.'}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Customer & Location Overview (Accordion, Default Closed) */}
                    <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5 shadow-sm space-y-4">
                        <div
                            onClick={() => setIsCustomerDetailsOpen(!isCustomerDetailsOpen)}
                            className="flex flex-wrap items-center justify-between pb-2 border-b border-border/60 gap-2 cursor-pointer select-none group"
                        >
                            <div className="flex items-center gap-2">
                                <UserIcon className="h-4 w-4 text-primary" />
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                                            Customer &amp; Contact Details
                                        </span>
                                        {!isCustomerDetailsOpen && (
                                            <span className="hidden sm:inline-block text-xs font-semibold text-muted-foreground">
                                                &bull; Captured {formatTimeAgo(job.created_at)}
                                            </span>
                                        )}
                                    </div>
                                    <h2 className="text-base font-bold text-foreground group-hover:text-primary transition-colors mt-0.5">
                                        {job.client_name}
                                    </h2>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap" onClick={(e) => e.stopPropagation()}>
                                {/* Quick 'On Our Way' SMS Button when in Measurement Required Stage */}
                                {(job.current_stage?.slug === 'measurement-required' ||
                                    job.current_stage_id === 2 ||
                                    job.current_stage?.name?.toLowerCase().includes('measurement required')) && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSmsDrivingDuration(null);
                                            setSmsDrivingDistance(null);
                                            setMeasurementSmsModalOpen(true);
                                        }}
                                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-all shadow-sm active:scale-95 cursor-pointer"
                                        title="Send 'On Our Way' SMS to customer with driving ETA"
                                    >
                                        <MessageSquare className="h-3.5 w-3.5 text-white shrink-0" />
                                        <span>"On Our Way" SMS</span>
                                    </button>
                                )}

                                {/* Quick Travel Time Access (without opening accordion) */}
                                <button
                                    type="button"
                                    onClick={() => setTravelModalOpen(true)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-[#22396F] text-[#FCF1D0] hover:bg-[#22396F]/85 border border-[#FCF1D0]/20 transition-all shadow-sm active:scale-95 cursor-pointer"
                                    title={job.location ? `View travel time to ${job.location}` : 'Calculate travel time from Office HQ'}
                                >
                                    <Compass className="h-3.5 w-3.5 text-[#FCF1D0] shrink-0" />
                                    <span>Travel Time</span>
                                </button>

                                {job.location && (
                                    <a
                                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(job.location)}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-primary/10 text-primary hover:bg-primary/20 border border-primary/20 transition-colors shrink-0"
                                        title="Open in Google Maps"
                                    >
                                        <span>Maps</span>
                                        <ArrowUpRight className="h-3 w-3 shrink-0" />
                                    </a>
                                )}

                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setIsCustomerDetailsOpen(!isCustomerDetailsOpen);
                                    }}
                                    className="p-1 rounded-lg hover:bg-accent/40 text-muted-foreground transition-colors cursor-pointer"
                                    aria-label={isCustomerDetailsOpen ? 'Collapse Customer Details section' : 'Expand Customer Details section'}
                                >
                                    <ChevronDown
                                        className={`h-5 w-5 transition-transform duration-200 ${
                                            isCustomerDetailsOpen ? 'rotate-180 text-primary' : 'text-muted-foreground'
                                        }`}
                                    />
                                </button>
                            </div>
                        </div>

                        {/* Accordion Content */}
                        {isCustomerDetailsOpen && (
                            <div className="space-y-4 pt-1">
                                <div className="text-xs text-muted-foreground flex items-center gap-1">
                                    <Clock className="h-3.5 w-3.5" />
                                    Captured {formatTimeAgo(job.created_at)} ({formatDate(job.created_at)})
                                </div>

                                {/* Customer Info Grid */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                                    {job.contact_person && (
                                        <div>
                                            <span className="text-muted-foreground block font-medium">Contact Person:</span>
                                            <p className="font-bold text-foreground text-sm mt-0.5 flex items-center gap-1.5">
                                                <UserIcon className="h-3.5 w-3.5 text-primary" />
                                                <span>{job.contact_person}</span>
                                            </p>
                                        </div>
                                    )}

                                    {job.client_phone && (
                                        <div>
                                            <span className="text-muted-foreground block font-medium">Phone Number:</span>
                                            <a
                                                href={`tel:${job.client_phone}`}
                                                className="inline-flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-400 hover:underline text-sm mt-0.5"
                                            >
                                                <Phone className="h-3.5 w-3.5" />
                                                <span>{job.client_phone}</span>
                                            </a>
                                        </div>
                                    )}

                                    {job.client_email && (
                                        <div>
                                            <span className="text-muted-foreground block font-medium">Email Address:</span>
                                            <a
                                                href={`mailto:${job.client_email}`}
                                                className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline text-sm mt-0.5 truncate max-w-full"
                                            >
                                                <Mail className="h-3.5 w-3.5 shrink-0" />
                                                <span className="truncate">{job.client_email}</span>
                                            </a>
                                        </div>
                                    )}

                                    {job.location ? (
                                        <div>
                                            <span className="text-muted-foreground block font-medium">Site Address:</span>
                                            <div className="flex flex-wrap items-center gap-2 mt-0.5">
                                                <span className="inline-flex items-center gap-1.5 font-medium text-foreground text-sm">
                                                    <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                                                    <span>{job.location}</span>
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
                                                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(job.location)}`}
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
                        )}
                    </div>

                    {/* Job Order Scope & Technical Requirements */}
                    <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-6 shadow-sm space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-border/60">
                            <div className="flex items-center gap-2">
                                <Wrench className="h-4 w-4 text-primary" />
                                <h3 className="text-base font-bold text-foreground">
                                    Work Order Scope & Requirements
                                </h3>
                            </div>
                            <span className="text-xs font-bold font-mono px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                                {job.service_type || 'Custom Service'}
                            </span>
                        </div>

                        {/* Highlighted & Distinct Workflow Stage Controller */}
                        <WorkflowStageDropdown
                            job={job}
                            workflowStages={workflowStages}
                            staffMembers={staffMembers}
                            teams={teams}
                            variant="prominent"
                        />

                        {/* Measurement Task Assignment Section (Visible ONLY when job is in Measurement Required stage) */}
                        {(job.current_stage?.slug === 'measurement-required' ||
                            job.current_stage_id === 2 ||
                            job.current_stage?.name?.toLowerCase().includes('measurement required')) && (
                            <div className="pt-1">
                                <MeasurementTaskAssignmentCard
                                    job={job}
                                    staffMembers={staffMembers}
                                    teams={teams}
                                    onOpenSmsModal={() => {
                                        setSmsDrivingDuration(null);
                                        setSmsDrivingDistance(null);
                                        setMeasurementSmsModalOpen(true);
                                    }}
                                />
                            </div>
                        )}

                        {/* Active On-Site Survey & Measurements Section (Visible once job reaches On Site stage or beyond) */}
                        {!(
                            job.current_stage?.slug === 'lead' ||
                            job.current_stage?.slug === 'measurement-required' ||
                            job.current_stage_id === 1 ||
                            job.current_stage_id === 2 ||
                            (job.current_stage?.name && (
                                job.current_stage.name.toLowerCase().includes('lead') ||
                                job.current_stage.name.toLowerCase().includes('measurement required')
                            )) ||
                            (typeof job.current_stage?.sort_order === 'number' && job.current_stage.sort_order < 25)
                        ) && (
                            <div className="pt-1">
                                <OnSiteMeasurementSection
                                    job={job}
                                    staffMembers={staffMembers}
                                />
                            </div>
                        )}

                        {/* Graphic Designer Assignment Section in Work Order Scope */}
                        {(job.design_claimed_by ||
                            job.design_assigned_type ||
                            job.current_stage?.slug === 'in-design-desk' ||
                            job.current_stage_id === 6 ||
                            job.current_stage?.name?.toLowerCase().includes('design')) && (
                            <div className="rounded-xl border border-[#22396F]/30 bg-[#22396F]/5 dark:bg-[#0D1C42]/50 p-4 space-y-3">
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2.5 border-b border-border/60">
                                    <div className="flex items-center gap-3">
                                        <div className="h-9 w-9 rounded-xl bg-[#22396F] text-[#FCF1D0] flex items-center justify-center font-black shadow-xs shrink-0">
                                            <Palette className="h-4 w-4" />
                                        </div>
                                        <div>
                                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#22396F] dark:text-[#FCF1D0] block">
                                                Design Stage Assignment
                                            </span>
                                            <div className="text-sm font-extrabold text-foreground mt-0.5 flex items-center gap-2 flex-wrap">
                                                {assignedDesigner ? (
                                                    <span className="flex items-center gap-1.5">
                                                        <span className="text-muted-foreground font-normal">Graphic Designer:</span>
                                                        <span className="text-[#22396F] dark:text-[#FCF1D0] font-black underline decoration-[#22396F]/40 underline-offset-2">
                                                            {assignedDesigner.name}
                                                        </span>
                                                    </span>
                                                ) : job.design_assigned_type === 'team' ? (
                                                    <span>Open to Team: {job.design_team?.name || 'Assigned Design Team'}</span>
                                                ) : job.design_assigned_type === 'group' ? (
                                                    <span>Open to Designer Pool ({job.design_staff_members?.length || (job.design_staff_ids?.length || 0)} Graphic Designers)</span>
                                                ) : (
                                                    <span className="text-muted-foreground font-medium">No graphic designer assigned yet</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {assignedDesigner ? (
                                        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                                            <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 shadow-2xs">
                                                <CheckCircle2 className="h-3.5 w-3.5" />
                                                <span>Assigned to Design</span>
                                            </span>
                                            {job.design_claimed_at && (
                                                <span className="text-[11px] text-muted-foreground hidden sm:inline">
                                                    Claimed {formatTimeAgo(job.design_claimed_at)}
                                                </span>
                                            )}
                                            {canCompleteDesign && (
                                                <Button
                                                    size="sm"
                                                    onClick={() => setCompleteDesignModalOpen(true)}
                                                    className="bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs h-8 px-3.5 rounded-xl shadow-xs cursor-pointer gap-1.5"
                                                >
                                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                                    <span>Complete Design &amp; Upload Files</span>
                                                </Button>
                                            )}
                                        </div>
                                    ) : isEligibleToClaimDesign ? (
                                        <Button
                                            size="sm"
                                            onClick={handleClaimDesign}
                                            disabled={isClaimingDesign}
                                            className="bg-[#22396F] hover:bg-[#22396F]/90 text-[#FCF1D0] font-bold text-xs h-8 px-3.5 rounded-xl shadow-xs cursor-pointer self-start sm:self-auto"
                                        >
                                            {isClaimingDesign ? (
                                                <>
                                                    <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                                                    <span>Claiming Task...</span>
                                                </>
                                            ) : (
                                                <>
                                                    <UserCheck className="h-3.5 w-3.5 mr-1.5" />
                                                    <span>Claim Design Task</span>
                                                </>
                                            )}
                                        </Button>
                                    ) : (
                                        <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 self-start sm:self-auto">
                                            Awaiting Claim
                                        </span>
                                    )}
                                </div>

                                {/* Eligible Designers List when Unclaimed in a Pool */}
                                {!assignedDesigner && job.design_assigned_type === 'group' && job.design_staff_members && job.design_staff_members.length > 0 && (
                                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground flex-wrap pt-0.5">
                                        <span className="font-bold text-foreground">Eligible Designers:</span>
                                        {job.design_staff_members.map((member) => (
                                            <span
                                                key={member.id}
                                                className="px-2.5 py-0.5 rounded-lg bg-secondary text-foreground text-xs font-semibold border border-border"
                                            >
                                                {member.name}
                                            </span>
                                        ))}
                                    </div>
                                )}

                                {/* Specific Design Instructions */}
                                {job.design_instructions && (
                                    <div className="p-3 rounded-xl bg-card border border-border/80 text-xs text-foreground leading-relaxed">
                                        <span className="font-bold text-[#22396F] dark:text-[#FCF1D0] mr-1 block sm:inline">
                                            Design Instructions / Scope:
                                        </span>
                                        <span className="whitespace-pre-line text-muted-foreground font-medium">
                                            {job.design_instructions}
                                        </span>
                                    </div>
                                )}

                                {/* Uploaded Artwork & Production Files in Design Scope */}
                                {allDesignFiles.length > 0 && (
                                    <div className="pt-2 border-t border-border/60 space-y-2">
                                        <div className="flex items-center justify-between">
                                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#22396F] dark:text-[#FCF1D0]">
                                                Uploaded Artwork &amp; Production Files ({allDesignFiles.length})
                                            </span>
                                        </div>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                                            {allDesignFiles.map((f) => {
                                                const isImg = f.is_image || f.file_type?.startsWith('image/');
                                                const isPdf = f.is_pdf || f.file_type === 'application/pdf' || f.file_name.toLowerCase().endsWith('.pdf');
                                                return (
                                                    <div
                                                        key={f.id}
                                                        className="rounded-xl border border-border/80 bg-background p-2.5 flex items-center justify-between gap-2.5 hover:border-[#22396F]/50 transition-colors text-xs"
                                                    >
                                                        <div className="flex items-center gap-2.5 min-w-0">
                                                            {isImg ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setViewingImageModalUrl(f.file_url)}
                                                                    className="h-10 w-10 rounded-lg overflow-hidden bg-slate-900/10 shrink-0 border border-border/60 hover:opacity-80 transition-opacity cursor-pointer"
                                                                >
                                                                    <img src={f.file_url} alt={f.file_name} className="w-full h-full object-cover" />
                                                                </button>
                                                            ) : (
                                                                <div className="h-10 w-10 rounded-lg bg-red-600/15 text-red-600 flex items-center justify-center shrink-0">
                                                                    <FileText className="h-5 w-5" />
                                                                </div>
                                                            )}
                                                            <div className="min-w-0">
                                                                <p className="font-semibold truncate text-foreground text-xs" title={f.file_name}>
                                                                    {f.file_name}
                                                                </p>
                                                                <span className="text-[10px] text-muted-foreground block">
                                                                    {isPdf ? 'PDF Document' : 'Artwork File'} &bull; {(((f.file_size || 0)) / (1024 * 1024)).toFixed(2)} MB
                                                                </span>
                                                            </div>
                                                        </div>

                                                        <div className="flex items-center gap-1 shrink-0">
                                                            {isPdf && (
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    onClick={() => setViewingPdfModalFile({ file_url: f.file_url, file_name: f.file_name })}
                                                                    className="h-7 px-2 text-[11px] font-bold text-red-600 hover:text-red-700 hover:bg-red-500/10"
                                                                    title="View PDF"
                                                                >
                                                                    <Eye className="h-3.5 w-3.5 mr-1" />
                                                                    <span>View</span>
                                                                </Button>
                                                            )}
                                                            {isImg && (
                                                                <Button
                                                                    type="button"
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    onClick={() => setViewingImageModalUrl(f.file_url)}
                                                                    className="h-7 px-2 text-[11px] font-bold text-[#22396F] dark:text-[#FCF1D0]"
                                                                    title="Zoom Image"
                                                                >
                                                                    <Eye className="h-3.5 w-3.5 mr-1" />
                                                                    <span>Zoom</span>
                                                                </Button>
                                                            )}
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                asChild
                                                                className="h-7 w-7 p-0"
                                                                title="Open in new tab"
                                                            >
                                                                <a href={f.file_url} target="_blank" rel="noopener noreferrer">
                                                                    <ExternalLink className="h-3.5 w-3.5" />
                                                                </a>
                                                            </Button>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Installation & Delivery Assignment Section */}
                        {(job.installation_claimed_by ||
                            job.installation_assigned_type ||
                            job.current_stage?.slug === 'ready-to-install-call-client-and-set-date' ||
                            job.current_stage_id === 17 ||
                            job.current_stage?.name?.toLowerCase().includes('install')) && (
                            <div className="rounded-xl border border-emerald-600/30 bg-emerald-500/5 dark:bg-[#0D1C42]/50 p-4 space-y-3">
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-2.5 border-b border-border/60">
                                    <div className="flex items-center gap-3">
                                        <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-black shadow-xs shrink-0">
                                            <Wrench className="h-4 w-4" />
                                        </div>
                                        <div>
                                            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block">
                                                Installation Stage Assignment
                                            </span>
                                            <div className="text-sm font-extrabold text-foreground mt-0.5 flex items-center gap-2 flex-wrap">
                                                {assignedInstaller ? (
                                                    <span className="flex items-center gap-1.5">
                                                        <span className="text-muted-foreground font-normal">Installer / Field Specialist:</span>
                                                        <span className="text-emerald-700 dark:text-emerald-400 font-black underline decoration-emerald-600/40 underline-offset-2">
                                                            {assignedInstaller.name}
                                                        </span>
                                                    </span>
                                                ) : job.installation_assigned_type === 'team' ? (
                                                    <span>Open to Crew: {job.installation_team?.name || 'Assigned Install Team'}</span>
                                                ) : job.installation_assigned_type === 'group' ? (
                                                    <span>Open to Installer Pool ({job.installation_staff_members?.length || (job.installation_staff_ids?.length || 0)} Specialists)</span>
                                                ) : (
                                                    <span className="text-muted-foreground font-medium">No installer assigned yet</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {assignedInstaller ? (
                                        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                                            <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 shadow-2xs">
                                                <CheckCircle2 className="h-3.5 w-3.5" />
                                                <span>Assigned to Install</span>
                                            </span>
                                            {job.installation_claimed_at && (
                                                <span className="text-[11px] text-muted-foreground hidden sm:inline">
                                                    Claimed {formatTimeAgo(job.installation_claimed_at)}
                                                </span>
                                            )}
                                            {isAdmin && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={handleOpenReassignModal}
                                                    className="h-7 text-xs border-emerald-600/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-600/10 font-bold ml-1 cursor-pointer"
                                                >
                                                    <UserPlus className="h-3.5 w-3.5 mr-1" />
                                                    <span>Reassign</span>
                                                </Button>
                                            )}
                                        </div>
                                    ) : isEligibleToClaimInstallation ? (
                                        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                                            <Button
                                                size="sm"
                                                onClick={handleClaimInstallation}
                                                disabled={isClaimingInstallation}
                                                className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs h-8 px-3.5 rounded-xl shadow-xs cursor-pointer"
                                            >
                                                {isClaimingInstallation ? (
                                                    <>
                                                        <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                                                        <span>Claiming Task...</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <UserCheck className="h-3.5 w-3.5 mr-1.5" />
                                                        <span>Claim Installation Task</span>
                                                    </>
                                                )}
                                            </Button>
                                            {isAdmin && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={handleOpenReassignModal}
                                                    className="h-7 text-xs border-emerald-600/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-600/10 font-bold ml-1 cursor-pointer"
                                                >
                                                    <UserPlus className="h-3.5 w-3.5 mr-1" />
                                                    <span>Reassign</span>
                                                </Button>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                                            <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                                                Awaiting Installer Claim
                                            </span>
                                            {isAdmin && (
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={handleOpenReassignModal}
                                                    className="h-7 text-xs border-emerald-600/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-600/10 font-bold ml-1 cursor-pointer"
                                                >
                                                    <UserPlus className="h-3.5 w-3.5 mr-1" />
                                                    <span>Reassign</span>
                                                </Button>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Scheduled Date Badge if set */}
                                {job.installation_scheduled_date && (
                                    <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                                        <span className="text-muted-foreground">Target Installation Date:</span>
                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-600/15 text-emerald-700 dark:text-emerald-400 border border-emerald-600/30 font-bold">
                                            <Calendar className="h-3.5 w-3.5" />
                                            {formatDate(job.installation_scheduled_date)}
                                        </span>
                                    </div>
                                )}

                                {/* Eligible Installers List when Unclaimed in a Pool */}
                                {!assignedInstaller && job.installation_assigned_type === 'group' && job.installation_staff_members && job.installation_staff_members.length > 0 && (
                                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground flex-wrap pt-0.5">
                                        <span className="font-bold text-foreground">Eligible Installers:</span>
                                        {job.installation_staff_members.map((member) => (
                                            <span
                                                key={member.id}
                                                className="px-2.5 py-0.5 rounded-lg bg-secondary text-foreground text-xs font-semibold border border-border"
                                            >
                                                {member.name}
                                            </span>
                                        ))}
                                    </div>
                                )}

                                {/* Specific Installation Instructions */}
                                {job.installation_instructions && (
                                    <div className="p-3 rounded-xl bg-card border border-border/80 text-xs text-foreground leading-relaxed">
                                        <span className="font-bold text-emerald-700 dark:text-emerald-400 mr-1 block sm:inline">
                                            Installation Instructions / Site Access Details:
                                        </span>
                                        <span className="whitespace-pre-line text-muted-foreground font-medium">
                                            {job.installation_instructions}
                                        </span>
                                    </div>
                                )}

                                {/* Client Call & Scheduling Confirmation Card */}
                                <div className="mt-3 pt-3 border-t border-emerald-600/20 space-y-2.5">
                                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            <Phone className="h-4 w-4 text-emerald-600 shrink-0" />
                                            <div>
                                                <span className="text-xs font-bold text-foreground block">
                                                    Client Call &amp; Installation Date Confirmation
                                                </span>
                                                <span className="text-[11px] text-muted-foreground">
                                                    {job.installation_call_date
                                                        ? `Called on ${new Date(job.installation_call_date).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })} at ${new Date(job.installation_call_date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} by ${job.installation_called_by_user?.name || 'Assigned Staff'}`
                                                        : 'Client not recorded as called yet'}
                                                </span>
                                            </div>
                                        </div>

                                        {canUpdateInstallationCall && (
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => setCallModalOpen(true)}
                                                className="h-7 text-xs border-emerald-600/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-600/10 font-bold self-start sm:self-auto"
                                            >
                                                <PhoneCall className="h-3.5 w-3.5 mr-1" />
                                                <span>{job.installation_call_date ? 'Update Call Details' : 'Record Client Call'}</span>
                                            </Button>
                                        )}
                                    </div>

                                    {/* Call Details Display if Recorded */}
                                    {job.installation_call_date && (
                                        <div className="p-3 rounded-xl bg-card border border-border/80 space-y-2 text-xs">
                                            <div className="flex items-center justify-between flex-wrap gap-2">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-muted-foreground font-medium">Status:</span>
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                                        job.installation_client_confirmed === 'confirmed'
                                                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30'
                                                            : job.installation_client_confirmed === 'pending_reschedule'
                                                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30'
                                                            : 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30'
                                                    }`}>
                                                        {job.installation_client_confirmed === 'confirmed' ? 'Client Confirmed' : job.installation_client_confirmed?.replace('_', ' ')}
                                                    </span>
                                                </div>

                                                {job.installation_scheduled_date && (
                                                    <div className="flex items-center gap-1.5 font-bold text-foreground">
                                                        <Calendar className="h-3.5 w-3.5 text-emerald-600" />
                                                        <span>Agreed Date: {formatDate(job.installation_scheduled_date)}</span>
                                                    </div>
                                                )}
                                            </div>

                                            {job.installation_client_notes && (
                                                <div className="text-[11px] text-muted-foreground pt-1 border-t border-border/60">
                                                    <span className="font-semibold text-foreground">Notes:</span> {job.installation_client_notes}
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* Installation Team Approval Status Banner */}
                                    {job.installation_scheduled_date && (
                                        <div className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                                            job.installation_team_status === 'approved'
                                                ? 'bg-emerald-500/10 border-emerald-500/30'
                                                : job.installation_team_status === 'reschedule_requested'
                                                ? 'bg-rose-500/10 border-rose-500/30'
                                                : 'bg-amber-500/10 border-amber-500/30'
                                        }`}>
                                            <div className="space-y-0.5">
                                                <div className="flex items-center gap-1.5">
                                                    {job.installation_team_status === 'approved' ? (
                                                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                                    ) : job.installation_team_status === 'reschedule_requested' ? (
                                                        <AlertCircle className="h-4 w-4 text-rose-600" />
                                                    ) : (
                                                        <Clock className="h-4 w-4 text-amber-600" />
                                                    )}
                                                    <span className="text-xs font-bold text-foreground">
                                                        Installation Team Status: {
                                                            job.installation_team_status === 'approved'
                                                                ? 'Approved by Crew'
                                                                : job.installation_team_status === 'reschedule_requested'
                                                                ? 'Reschedule Requested by Crew'
                                                                : 'Awaiting Crew Review & Approval'
                                                        }
                                                    </span>
                                                </div>
                                                <p className="text-[11px] text-muted-foreground">
                                                    {job.installation_team_status === 'approved' && job.installation_approved_by_user
                                                        ? `Approved by ${job.installation_approved_by_user.name} on ${new Date(job.installation_approved_at || '').toLocaleDateString()}`
                                                        : job.installation_team_status === 'reschedule_requested'
                                                        ? `Crew reported busy: ${job.installation_reschedule_reason || 'Needs different date/time'}`
                                                        : 'Scheduled date set. Installation crew can approve or ask to reschedule if busy.'}
                                                </p>
                                            </div>

                                            {/* Action buttons for installation crew members */}
                                            {isInstallationCrewMember && job.installation_team_status !== 'approved' && (
                                                <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                                                    <Button
                                                        size="sm"
                                                        onClick={handleApproveInstallationSchedule}
                                                        disabled={isSubmittingApproval}
                                                        className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                                                    >
                                                        {isSubmittingApproval ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Check className="h-3 w-3 mr-1" />}
                                                        <span>Confirm Schedule</span>
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => setRescheduleModalOpen(true)}
                                                        className="h-7 text-xs border-rose-500/40 text-rose-600 hover:bg-rose-500/10 font-bold"
                                                    >
                                                        <span>Ask to Reschedule</span>
                                                    </Button>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Quotation & Pricing Section */}
                    <JobQuotesManager job={job} isAdmin={isAdmin} />

                    {/* Materials Used & Inventory Section */}
                    <JobMaterialsManager job={job} isAdmin={isAdmin} />

                    {/* Job Schedule, Hours & Assignment Details Card (Accordion) */}
                    <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5 shadow-sm space-y-4">
                        <div
                            onClick={() => setIsScheduleOpen(!isScheduleOpen)}
                            className="flex items-center justify-between pb-2 border-b border-border/60 cursor-pointer select-none group"
                        >
                            <div className="flex items-center gap-2">
                                <h3 className="text-sm font-bold text-foreground group-hover:text-primary transition-colors flex items-center gap-2">
                                    <Calendar className="h-4 w-4 text-primary" />
                                    <span>Assignment, Schedule &amp; Budget</span>
                                </h3>
                                {!isScheduleOpen && (
                                    <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground ml-2">
                                        <span className="font-semibold text-foreground">
                                            {job.assigned_user?.name || 'Unassigned'}
                                        </span>
                                        {job.due_date && (
                                            <>
                                                <span>&bull;</span>
                                                <span>Due: {formatDate(job.due_date)}</span>
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                {canEditScheduleDetails && (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => setEditModalOpen(true)}
                                        className="h-7 text-xs text-primary hover:text-primary"
                                    >
                                        <Edit3 className="h-3.5 w-3.5 mr-1" />
                                        Adjust
                                    </Button>
                                )}
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setIsScheduleOpen(!isScheduleOpen);
                                    }}
                                    className="p-1 rounded-lg hover:bg-accent/40 text-muted-foreground transition-colors cursor-pointer"
                                    aria-label={isScheduleOpen ? 'Collapse Assignment & Schedule section' : 'Expand Assignment & Schedule section'}
                                >
                                    <ChevronDown
                                        className={`h-5 w-5 transition-transform duration-200 ${
                                            isScheduleOpen ? 'rotate-180 text-primary' : 'text-muted-foreground'
                                        }`}
                                    />
                                </button>
                            </div>
                        </div>

                        {isScheduleOpen && (
                            <>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                                    {/* Assigned Staff */}
                                    <div className="flex items-center gap-3">
                                        <Avatar className="h-10 w-10 ring-1 ring-border">
                                            <AvatarFallback className="bg-[#22396F] text-[#FCF1D0] font-bold">
                                                {getInitials(job.assigned_user?.name)}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div>
                                            <span className="text-muted-foreground block text-[11px] font-medium">Assigned Staff</span>
                                            <p className="font-bold text-foreground text-sm">
                                                {job.assigned_user?.name || 'Unassigned (Queue)'}
                                            </p>
                                            {job.assigned_user?.department && (
                                                <span className="text-[11px] text-muted-foreground">
                                                    {job.assigned_user.department}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Assigned Specialized Team */}
                                    <div className="flex items-center gap-3">
                                        <div
                                            className="h-10 w-10 rounded-full flex items-center justify-center text-white font-bold shadow-xs shrink-0"
                                            style={{ backgroundColor: job.team?.color || '#EA580C' }}
                                        >
                                            <Briefcase className="h-5 w-5" />
                                        </div>
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-1.5">
                                                <span className="text-muted-foreground block text-[11px] font-medium">Assigned Team / Crew</span>
                                                {canEditScheduleDetails && (
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            teamAssignForm.setData('team_id', job.team_id ? String(job.team_id) : '');
                                                            setTeamAssignModalOpen(true);
                                                        }}
                                                        className="text-[10px] text-primary hover:underline font-bold"
                                                    >
                                                        Change
                                                    </button>
                                                )}
                                            </div>
                                            {job.team ? (
                                                <div>
                                                    <Link
                                                        href={route('teams.show', job.team.id)}
                                                        className="font-bold text-foreground hover:text-primary transition-colors text-sm truncate block"
                                                    >
                                                        {job.team.name}
                                                    </Link>
                                                    <span className="text-[11px] text-muted-foreground">
                                                        {job.team.specialty || (job.team.type === 'job_specific' ? 'Job Squad' : 'Task Crew')}
                                                    </span>
                                                </div>
                                            ) : (
                                                <p className="text-xs text-muted-foreground italic">
                                                    No team assigned
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    {/* Captured By */}
                                    <div className="flex items-center gap-3">
                                        <Avatar className="h-10 w-10 ring-1 ring-border">
                                            <AvatarFallback className="bg-secondary text-foreground font-bold">
                                                {getInitials(job.creator?.name)}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div>
                                            <span className="text-muted-foreground block text-[11px] font-medium">Recorded By</span>
                                            <p className="font-bold text-foreground text-sm">
                                                {job.creator?.name || 'Staff Member'}
                                            </p>
                                            <span className="text-[11px] text-muted-foreground">
                                                {formatDate(job.created_at)}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Schedule & Workflow Stage */}
                                <div className="pt-3 border-t border-border/60 space-y-2">
                                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                                        <span className="flex items-center gap-1.5">
                                            <Calendar className="h-3.5 w-3.5 text-primary" />
                                            <span>Target Completion Due Date:</span>
                                        </span>
                                        <span className="font-semibold text-foreground">
                                            {formatDate(job.due_date)}
                                        </span>
                                    </div>

                                    <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1.5 border-t border-border/40">
                                        <span className="flex items-center gap-1.5">
                                            <Sliders className="h-3.5 w-3.5 text-primary" />
                                            <span>Workflow Stage:</span>
                                        </span>
                                        <span className="font-bold text-foreground flex items-center gap-1.5">
                                            <span
                                                className="h-2 w-2 rounded-full"
                                                style={{ backgroundColor: job.current_stage?.color || '#EA580C' }}
                                            />
                                            {job.current_stage?.name || 'Lead'}
                                        </span>
                                    </div>
                                </div>
                            </>
                        )}
                    </div>

                    {/* On-Site Field Measurement Records Card */}
                    {job.measurement_logs && job.measurement_logs.length > 0 && (() => {
                        const getMeasurementRecordStaff = (log: JobMeasurementLog) => {
                            // 1. If assigned to a team crew for measurement
                            if (job.measurement_assigned_type === 'team' && (job.measurement_team?.name || job.measurement_team_id)) {
                                const teamName =
                                    job.measurement_team?.name ||
                                    teams.find((t) => t.id === job.measurement_team_id)?.name ||
                                    'Survey Crew';
                                return {
                                    name: teamName,
                                    badge: 'Team Crew',
                                    isTeam: true,
                                    recordedBy: log.user && log.user.name !== teamName ? log.user.name : null,
                                };
                            }

                            // 2. If assigned to a group of staff for measurement
                            if (
                                (job.measurement_assigned_type === 'group' || (job.measurement_staff_ids && job.measurement_staff_ids.length > 1)) &&
                                (job.measurement_staff_members && job.measurement_staff_members.length > 0)
                            ) {
                                const groupNames = job.measurement_staff_members.map((m) => m.name).join(', ');
                                return {
                                    name: groupNames,
                                    badge: 'Assigned Group',
                                    isTeam: false,
                                    recordedBy: log.user && !job.measurement_staff_members.some((m) => m.id === log.user?.id) ? log.user.name : null,
                                };
                            }

                            // 3. If assigned to an individual staff member for measurement
                            if (
                                (job.measurement_assigned_type === 'staff' || (job.measurement_staff_ids && job.measurement_staff_ids.length === 1)) &&
                                job.measurement_staff_members &&
                                job.measurement_staff_members.length > 0
                            ) {
                                const assignedStaff = job.measurement_staff_members[0];
                                return {
                                    name: assignedStaff.name,
                                    badge: 'Assigned Technician',
                                    isTeam: false,
                                    recordedBy: log.user && log.user.id !== assignedStaff.id ? log.user.name : null,
                                };
                            }

                            // 4. If measurement_staff_ids has IDs, match against staffMembers prop
                            if (job.measurement_staff_ids && job.measurement_staff_ids.length > 0) {
                                const matchedStaff = staffMembers.filter((m) => job.measurement_staff_ids!.includes(m.id));
                                if (matchedStaff.length > 0) {
                                    return {
                                        name: matchedStaff.map((m) => m.name).join(', '),
                                        badge: matchedStaff.length > 1 ? 'Assigned Group' : 'Assigned Technician',
                                        isTeam: false,
                                        recordedBy: log.user && !matchedStaff.some((m) => m.id === log.user?.id) ? log.user.name : null,
                                    };
                                }
                            }

                            // 5. Fallback to log's recorded staff, user, or job assigned user
                            const staffName = log.staff?.name || log.user?.name || job.assigned_user?.name || 'Staff Member';
                            return {
                                name: staffName,
                                badge: null,
                                isTeam: false,
                                recordedBy: null,
                            };
                        };

                        return (
                            <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5 shadow-sm space-y-3">
                                <div className="flex items-center justify-between pb-2 border-b border-border/60">
                                    <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                                        <Clock className="h-4 w-4 text-primary" />
                                        Field Measurement Records ({job.measurement_logs.length})
                                    </h3>
                                    <span className="text-xs font-black px-2.5 py-0.5 rounded-full bg-[#22396F]/10 text-primary border border-[#22396F]/30">
                                        Total: {job.measurement_logs.reduce((acc, curr) => acc + (parseFloat(String(curr.hours_spent)) || 0), 0).toFixed(2)} hrs
                                    </span>
                                </div>

                                <div className="divide-y divide-border/60">
                                    {job.measurement_logs.map((log) => {
                                        const recStaff = getMeasurementRecordStaff(log);

                                        return (
                                            <div key={log.id} className="py-2.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="font-bold text-foreground">
                                                            {recStaff.name}
                                                        </span>
                                                        {recStaff.badge && (
                                                            <span className="px-1.5 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-primary/10 text-primary border border-primary/20">
                                                                {recStaff.badge}
                                                            </span>
                                                        )}
                                                        <span className="text-[11px] text-muted-foreground">
                                                            • {formatDate(log.measurement_date)}
                                                        </span>
                                                        {recStaff.recordedBy && (
                                                            <span className="text-[10px] text-muted-foreground italic">
                                                                (Logged by {recStaff.recordedBy})
                                                            </span>
                                                        )}
                                                    </div>
                                                    {log.notes && (
                                                        <p className="text-[11px] text-muted-foreground italic">
                                                            &ldquo;{log.notes}&rdquo;
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-2 shrink-0">
                                                    <span className="px-2.5 py-1 rounded-lg bg-[#0D1C42] text-[#FCF1D0] font-mono font-bold text-xs">
                                                        {parseFloat(String(log.hours_spent)).toFixed(2)} hrs
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })()}

                    {/* Workflow Stage Transition History Table Card */}
                    <JobStageHistoryTable
                        stageHistories={job.stage_histories}
                        currentStage={job.current_stage}
                        createdAt={job.created_at}
                    />
                </div>

                {/* Right Column: Timeline Updates Side Section matching Leads */}
                <div className="space-y-5">
                    <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5 shadow-sm space-y-4">
                        <div className="flex items-center justify-between pb-2 border-b border-border/60">
                            <div className="flex items-center gap-2">
                                <History className="h-4 w-4 text-primary" />
                                <h3 className="text-base font-bold text-foreground">
                                    Timeline & Updates
                                </h3>
                            </div>
                            <div className="flex items-center gap-2">
                                <Link
                                    href={route('gallery.index', { job_id: job.id })}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary text-xs font-bold transition-colors"
                                    title="View all photos for this job in the Central Gallery"
                                >
                                    <Camera className="h-3 w-3" />
                                    <span>Central Gallery</span>
                                </Link>
                                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-secondary text-muted-foreground">
                                    {notes.length} {notes.length === 1 ? 'event' : 'events'}
                                </span>
                            </div>
                        </div>

                        {/* Post New Update / Note Composer with @ Tagging */}
                        {canCreateNotes || canUploadPhotos ? (
                            <form onSubmit={handleAddNote} className="space-y-3 pt-1">
                                <div className="space-y-2">
                                    <StaffMentionInput
                                        rows={2}
                                        value={noteForm.data.content}
                                        onChange={(newVal) => {
                                            noteForm.setData('content', newVal);
                                            // Synchronize tagged_user_ids if names were removed from text
                                            setTaggedUsers((prev) => {
                                                const stillPresent = prev.filter((u) => newVal.includes(`@${u.name}`));
                                                noteForm.setData((f) => ({
                                                    ...f,
                                                    content: newVal,
                                                    tagged_user_ids: stillPresent.map((u) => u.id),
                                                }));
                                                return stillPresent;
                                            });
                                        }}
                                        candidates={mentionCandidates}
                                        onMentionTagged={handleMentionTagged}
                                        placeholder={
                                            isAdmin
                                                ? "Add on-site update, dimensions, materials note... Type @ to tag any staff member"
                                                : "Add on-site update... Type @ to tag assigned squad, team lead, or department head"
                                        }
                                        className="text-xs sm:text-sm"
                                    />

                                    {/* Tagged Staff Chips Preview & Tagging Shortcut */}
                                    <div className="flex items-center justify-between gap-2 flex-wrap">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className="text-[11px] font-semibold text-muted-foreground flex items-center gap-1">
                                                <AtSign className="h-3 w-3 text-primary" />
                                                <span>Tagged:</span>
                                            </span>
                                            {taggedUsers.length === 0 ? (
                                                <span className="text-[11px] text-muted-foreground/70 italic">
                                                    Type <kbd className="px-1 py-0.2 rounded bg-muted text-[10px] font-mono">@</kbd> to mention and notify staff
                                                </span>
                                            ) : (
                                                taggedUsers.map((tu) => (
                                                    <span
                                                        key={tu.id}
                                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary border border-primary/20"
                                                    >
                                                        <span>@{tu.name}</span>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                const newContent = noteForm.data.content.replace(new RegExp(`@${tu.name}\\s*`, 'g'), '');
                                                                noteForm.setData({
                                                                    ...noteForm.data,
                                                                    content: newContent,
                                                                    tagged_user_ids: noteForm.data.tagged_user_ids.filter((id) => id !== tu.id),
                                                                });
                                                                setTaggedUsers((prev) => prev.filter((u) => u.id !== tu.id));
                                                            }}
                                                            className="hover:text-destructive p-0.5 rounded-full"
                                                            title="Remove tag"
                                                        >
                                                            <X className="h-2.5 w-2.5" />
                                                        </button>
                                                    </span>
                                                ))
                                            )}
                                        </div>
                                    </div>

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
                                {canUploadPhotos && (
                                    <>
                                        <input
                                            type="file"
                                            ref={noteCameraRef}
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
                                            ref={noteGalleryRef}
                                            accept="image/*"
                                            multiple
                                            className="hidden"
                                            onChange={(e) => {
                                                handleNotePhotosSelected(e.target.files);
                                                e.target.value = '';
                                            }}
                                        />
                                    </>
                                )}

                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                    <div className="flex items-center gap-1.5">
                                        {canUploadPhotos && (
                                            <>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    disabled={isCompressingNotePhotos}
                                                    onClick={() => noteCameraRef.current?.click()}
                                                    className="h-8 gap-1.5 text-xs text-[#22396F] dark:text-[#FCF1D0] border-[#22396F]/30 hover:bg-[#22396F]/10"
                                                    title="Take photo directly from phone camera"
                                                >
                                                    <Camera className="h-3.5 w-3.5" />
                                                    <span>Camera</span>
                                                </Button>

                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    disabled={isCompressingNotePhotos}
                                                    onClick={() => noteGalleryRef.current?.click()}
                                                    className="h-8 gap-1.5 text-xs"
                                                    title="Upload photos from gallery"
                                                >
                                                    <ImageIcon className="h-3.5 w-3.5" />
                                                    <span>Photos</span>
                                                </Button>
                                            </>
                                        )}
                                        {isCompressingNotePhotos && (
                                            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-primary py-0.5 px-2 rounded-md bg-primary/10 border border-primary/20 animate-pulse">
                                                <Loader2 className="h-3 w-3 animate-spin text-primary" />
                                                <span>Compressing...</span>
                                            </div>
                                        )}
                                    </div>

                                    <Button
                                        type="submit"
                                        variant="glow"
                                        size="sm"
                                        disabled={noteForm.processing || isCompressingNotePhotos || (!noteForm.data.content.trim() && noteForm.data.photos.length === 0)}
                                        className="h-8 gap-1.5 text-xs font-bold"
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
                                                <Send className="h-3.5 w-3.5" />
                                                <span>Post Update</span>
                                            </>
                                        )}
                                    </Button>
                                </div>
                            </form>
                        ) : (
                            <div className="p-3 rounded-xl bg-muted/30 border border-border/60 text-xs text-muted-foreground italic text-center">
                                Timeline updates and photo uploads are view-only based on your account permissions.
                            </div>
                        )}

                        {/* Chronological Vertical Activity Timeline Feed */}
                        <div className="pt-2 border-t border-border/60">
                            {notes.length === 0 ? (
                                <p className="text-xs text-muted-foreground text-center py-6">
                                    No updates logged yet. Use the box above to log your first field note.
                                </p>
                            ) : (
                                <div className="relative pl-6 space-y-4 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-border/60">
                                    {notes.map((note) => {
                                        const isQuoteLog = note.content.toLowerCase().includes('quote #');
                                        const isSmsLog = note.type === 'sms_notification' || note.content.startsWith('📱') || note.content.startsWith('⚠️ Failed to send SMS');
                                        const customerMatch = note.content.match(/approved online by customer:\s*([^.\n]+)/i) ||
                                            note.content.match(/^Customer\s+([^:\n]+?)\s+(?:requested|sent|asked|inquired)/i);
                                        const extractedCustomer = customerMatch ? customerMatch[1].trim() : null;
                                        const isCustomer = Boolean(note.is_customer) ||
                                            Boolean(note.author_name) ||
                                            Boolean(extractedCustomer) ||
                                            note.display_author_role?.toLowerCase() === 'customer' ||
                                            note.type === 'customer_inquiry' ||
                                            note.content.toLowerCase().includes('approved online by customer');
                                        const authorName = note.author_name || note.display_author_name || extractedCustomer || (isCustomer ? (job.contact_person || job.client_name || 'Customer') : (note.user?.name || 'Staff Member'));
                                        const authorRole = isCustomer ? 'Customer' : (note.display_author_role || note.user?.role || 'staff');

                                        return (
                                            <div key={note.id} className="relative group text-xs">
                                                {/* Node icon */}
                                                <div
                                                    className={`absolute -left-6 top-1 h-4 w-4 rounded-full bg-card border-2 flex items-center justify-center shadow-xs ${
                                                        isSmsLog
                                                            ? 'border-emerald-500'
                                                            : isCustomer
                                                            ? 'border-emerald-600'
                                                            : isQuoteLog
                                                            ? 'border-orange-500'
                                                            : 'border-primary'
                                                    }`}
                                                >
                                                    <div
                                                        className={`h-1.5 w-1.5 rounded-full ${
                                                            isSmsLog
                                                                ? 'bg-emerald-500'
                                                                : isCustomer
                                                                ? 'bg-emerald-600'
                                                                : isQuoteLog
                                                                ? 'bg-orange-500'
                                                                : 'bg-primary'
                                                        }`}
                                                    />
                                                </div>

                                                <div
                                                    className={`p-3 rounded-xl border space-y-2 transition-colors ${
                                                        isSmsLog
                                                            ? 'bg-emerald-50/50 dark:bg-emerald-950/25 border-emerald-500/30 hover:border-emerald-500/50'
                                                            : isCustomer
                                                            ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-500/30 hover:border-emerald-500/50'
                                                            : isQuoteLog
                                                            ? 'bg-orange-500/5 border-orange-500/25 hover:bg-orange-500/10'
                                                            : 'bg-accent/25 border-border/60 hover:bg-accent/40'
                                                    }`}
                                                >
                                                    <div className="flex items-center justify-between gap-2">
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            <span className="font-bold text-foreground">
                                                                {authorName}
                                                            </span>
                                                            {isCustomer ? (
                                                                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                                                                    <UserCheck className="h-2.5 w-2.5" />
                                                                    <span>Customer</span>
                                                                </span>
                                                            ) : (
                                                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-secondary text-muted-foreground font-semibold uppercase">
                                                                    {authorRole}
                                                                </span>
                                                            )}
                                                            {isQuoteLog && (
                                                                <span className="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider bg-orange-500/15 text-orange-600 dark:text-orange-400 border border-orange-500/25 flex items-center gap-1">
                                                                    <FileText className="h-2.5 w-2.5" />
                                                                    <span>Quote Event</span>
                                                                </span>
                                                            )}
                                                            {isSmsLog && (
                                                                <span className="text-[9px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 flex items-center gap-1">
                                                                    <MessageSquare className="h-2.5 w-2.5" />
                                                                    <span>SMS Notification</span>
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground font-medium" title={note.created_at ? new Date(note.created_at).toLocaleString() : ''}>
                                                                <Clock className="h-3 w-3 text-muted-foreground/70 shrink-0" />
                                                                <span className="font-semibold text-foreground/85">{formatDateTime(note.created_at)}</span>
                                                                <span className="opacity-70 hidden sm:inline">({formatTimeAgo(note.created_at)})</span>
                                                            </div>
                                                            {isAdmin && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        if (confirm('Delete this note from the timeline?')) {
                                                                            router.delete(route('jobs.notes.destroy', [job.id, note.id]), { preserveScroll: true });
                                                                        }
                                                                    }}
                                                                    className="text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity p-0.5 rounded cursor-pointer"
                                                                    title="Delete note (Admin)"
                                                                >
                                                                    <Trash2 className="h-3 w-3" />
                                                                </button>
                                                            )}
                                                        </div>
                                                    </div>

                                                    <div className="text-foreground/90 whitespace-pre-line leading-relaxed">
                                                        {(() => {
                                                            // Split content by @[word] or @word matches to style mentions nicely
                                                            const parts = note.content.split(/(@[A-Za-z0-9_.\-\s]+(?=\s|[.,!?]|$))/g);
                                                            return parts.map((part, pIdx) => {
                                                                if (part.startsWith('@')) {
                                                                    return (
                                                                        <span
                                                                            key={pIdx}
                                                                            className="inline-flex items-center gap-0.5 px-1.5 py-0.2 mx-0.5 rounded-md font-bold bg-primary/15 text-primary text-[11px] align-baseline border border-primary/20"
                                                                        >
                                                                            <AtSign className="h-2.5 w-2.5" />
                                                                            <span>{part.substring(1).trim()}</span>
                                                                        </span>
                                                                    );
                                                                }
                                                                return <span key={pIdx}>{part}</span>;
                                                            });
                                                        })()}
                                                    </div>

                                                {/* Photos attached to this specific note */}
                                                {note.attachments && note.attachments.length > 0 && (
                                                    <div className="flex items-center gap-2.5 pt-1 overflow-x-auto pb-1">
                                                        {note.attachments.map((photo) => {
                                                            const photoNum = photo.photo_number || `${job.job_number.replace(/^JOB-/i, '')}.${photo.photo_index || 1}`;
                                                            const isHighlighted = highlightedPhotoId === photo.id;

                                                            return (
                                                                <div
                                                                    key={photo.id}
                                                                    id={`photo-${photo.id}`}
                                                                    className={`relative group/photo shrink-0 rounded-xl transition-all duration-300 ${
                                                                        isHighlighted
                                                                            ? 'ring-4 ring-primary ring-offset-2 ring-offset-background scale-105 shadow-lg'
                                                                            : ''
                                                                    }`}
                                                                >
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setActiveLightboxPhoto({ ...photo, job_ticket: job })}
                                                                        className="relative h-16 w-16 rounded-xl overflow-hidden border border-border block focus:outline-none focus:ring-2 focus:ring-primary shadow-xs group-hover/photo:border-primary/50 transition-colors"
                                                                        title={`Photo #${photoNum} - Click to preview`}
                                                                    >
                                                                        <img
                                                                            src={photo.url}
                                                                            alt={photo.caption || photo.file_name}
                                                                            className="h-full w-full object-cover"
                                                                        />
                                                                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/85 backdrop-blur-xs text-[9px] font-mono font-black text-white leading-none shadow-xs">
                                                                            #{photoNum}
                                                                        </span>
                                                                    </button>
                                                                    {isAdmin && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                if (confirm('Delete this photo?')) {
                                                                                    router.delete(route('jobs.attachments.destroy', [job.id, photo.id]), { preserveScroll: true });
                                                                                }
                                                                            }}
                                                                            className="absolute -top-1.5 -right-1.5 h-4 w-4 rounded-full bg-destructive text-destructive-foreground opacity-0 group-hover/photo:opacity-100 transition-opacity flex items-center justify-center shadow-xs cursor-pointer z-10"
                                                                            title="Delete photo (Admin)"
                                                                        >
                                                                            <X className="h-2.5 w-2.5" />
                                                                        </button>
                                                                    )}
                                                                </div>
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

            {/* Edit Job Details Modal */}
            <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
                <DialogContent className="max-w-xl max-h-[92vh] sm:max-h-[90vh] overflow-y-auto w-[96vw] sm:w-full p-4 sm:p-6 rounded-2xl">
                    <DialogHeader className="text-left">
                        <DialogTitle className="flex items-center gap-2 text-lg sm:text-xl font-black">
                            <div className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                <Edit3 className="h-4 w-4" />
                            </div>
                            <span>Edit Work Order Details</span>
                        </DialogTitle>
                        <DialogDescription className="text-xs sm:text-sm">
                            Modify client contact, assignment, or specifications for ticket {job.job_number}.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdateJobDetails} className="space-y-4 pt-2">
                        {/* Title */}
                        <div className="space-y-1">
                            <Label htmlFor="edit_title" className="text-xs font-semibold">Job Title *</Label>
                            <Input
                                id="edit_title"
                                value={editForm.data.title}
                                onChange={(e) => editForm.setData('title', e.target.value)}
                                required
                            />
                            {editForm.errors.title && (
                                <p className="text-xs text-destructive">{editForm.errors.title}</p>
                            )}
                        </div>

                        {/* Client Name & Contact */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <Label htmlFor="edit_client_name" className="text-xs font-semibold">Customer / Client Name *</Label>
                                <Input
                                    id="edit_client_name"
                                    value={editForm.data.client_name}
                                    onChange={(e) => editForm.setData('client_name', e.target.value)}
                                    required
                                />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="edit_contact_person" className="text-xs font-semibold">Contact Person</Label>
                                <Input
                                    id="edit_contact_person"
                                    value={editForm.data.contact_person}
                                    onChange={(e) => editForm.setData('contact_person', e.target.value)}
                                />
                            </div>
                        </div>

                        {/* Phone & Email */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <Label htmlFor="edit_client_phone" className="text-xs font-semibold">Phone Number</Label>
                                <Input
                                    id="edit_client_phone"
                                    value={editForm.data.client_phone}
                                    onChange={(e) => editForm.setData('client_phone', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="edit_client_email" className="text-xs font-semibold">Email Address</Label>
                                <Input
                                    id="edit_client_email"
                                    type="email"
                                    value={editForm.data.client_email}
                                    onChange={(e) => editForm.setData('client_email', e.target.value)}
                                />
                            </div>
                        </div>

                        {/* Service Type & Location */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <Label htmlFor="edit_service_type" className="text-xs font-semibold">Service Type</Label>
                                <Input
                                    id="edit_service_type"
                                    value={editForm.data.service_type}
                                    onChange={(e) => editForm.setData('service_type', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="edit_location" className="text-xs font-semibold">Site Address</Label>
                                <Input
                                    id="edit_location"
                                    value={editForm.data.location}
                                    onChange={(e) => editForm.setData('location', e.target.value)}
                                />
                            </div>
                        </div>

                        {/* Priority & Scheduling Information */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <Label htmlFor="edit_priority" className="text-xs font-semibold">Priority</Label>
                                <select
                                    id="edit_priority"
                                    value={editForm.data.priority}
                                    onChange={(e) => editForm.setData('priority', e.target.value as JobPriority)}
                                    className="h-10 w-full rounded-xl border border-input bg-card px-3 text-xs font-semibold"
                                >
                                    <option value="low">Low</option>
                                    <option value="medium">Medium</option>
                                    <option value="high">High</option>
                                    <option value="urgent">🔥 Urgent</option>
                                </select>
                            </div>

                            {canEditScheduleDetails ? (
                                <div className="space-y-1">
                                    <Label htmlFor="edit_due_date" className="text-xs font-semibold">Target Due Date</Label>
                                    <Input
                                        id="edit_due_date"
                                        type="date"
                                        value={editForm.data.due_date}
                                        onChange={(e) => editForm.setData('due_date', e.target.value)}
                                    />
                                </div>
                            ) : (
                                <div className="space-y-1">
                                    <Label className="text-xs font-semibold text-muted-foreground">Target Due Date</Label>
                                    <div className="h-10 w-full rounded-xl border border-input/60 bg-muted/40 px-3 flex items-center text-xs font-medium text-muted-foreground">
                                        {formatDate(job.due_date)} (Locked)
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Assignment & Crew (Only editable with Assignment, Schedule & Budget permission) */}
                        {canEditScheduleDetails ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-accent/25 border border-border/80">
                                <div className="space-y-1">
                                    <Label htmlFor="edit_assigned_to" className="text-xs font-semibold">Assigned Staff</Label>
                                    <select
                                        id="edit_assigned_to"
                                        value={editForm.data.assigned_to}
                                        onChange={(e) => editForm.setData('assigned_to', e.target.value)}
                                        className="h-10 w-full rounded-xl border border-input bg-card px-3 text-xs font-semibold"
                                    >
                                        <option value="">Unassigned (Queue)</option>
                                        {staffMembers.map((staff) => (
                                            <option key={staff.id} value={staff.id}>
                                                {staff.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-1">
                                    <Label htmlFor="edit_team_id" className="text-xs font-semibold">Assigned Team / Crew</Label>
                                    <select
                                        id="edit_team_id"
                                        value={editForm.data.team_id}
                                        onChange={(e) => editForm.setData('team_id', e.target.value)}
                                        className="h-10 w-full rounded-xl border border-input bg-card px-3 text-xs font-semibold"
                                    >
                                        <option value="">None (Individual Only)</option>
                                        {teams.map((t) => (
                                            <option key={t.id} value={t.id}>
                                                {t.name} ({t.type === 'job_specific' ? 'Job Squad' : 'Task Crew'})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>
                        ) : (
                            <div className="p-3 rounded-xl bg-muted/30 border border-border/60 text-xs text-muted-foreground flex items-center gap-2">
                                <Lock className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                <span>Assignment & Schedule controls are managed by administrators or authorized supervisors.</span>
                            </div>
                        )}

                        {/* Description */}
                        <div className="space-y-1">
                            <Label htmlFor="edit_description" className="text-xs font-semibold">Requirements & Scope</Label>
                            <Textarea
                                id="edit_description"
                                rows={3}
                                value={editForm.data.description}
                                onChange={(e) => editForm.setData('description', e.target.value)}
                            />
                        </div>

                        <DialogFooter className="pt-2 flex flex-col-reverse sm:flex-row gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEditModalOpen(false)}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                variant="glow"
                                disabled={editForm.processing}
                                className="gap-2 font-bold"
                            >
                                {editForm.processing ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        <span>Saving Changes...</span>
                                    </>
                                ) : (
                                    <>
                                        <CheckCircle2 className="h-4 w-4" />
                                        <span>Save Changes</span>
                                    </>
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Archive Job Confirmation Modal */}
            <Dialog open={archiveModalOpen} onOpenChange={setArchiveModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 mb-2">
                            <Archive className="h-6 w-6" />
                        </div>
                        <DialogTitle className="text-center font-bold text-lg">
                            Archive Job Ticket?
                        </DialogTitle>
                        <DialogDescription className="text-center text-xs sm:text-sm text-muted-foreground pt-1.5 space-y-2">
                            <span>
                                Are you sure you want to archive <strong>{job.job_number} ({job.client_name})</strong>?
                            </span>
                            <span className="block text-xs bg-muted/60 p-2.5 rounded-xl border border-border/60 text-foreground font-medium text-left">
                                🔒 <strong>Zero data loss:</strong> All materials, timeline notes, uploaded photos, and requirements will be safely preserved. You can restore/unarchive this ticket at any time.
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
                            onClick={handleArchiveJob}
                        >
                            <Archive className="h-4 w-4" />
                            <span>Archive Job</span>
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            {/* Quick Assign / Change Team Modal */}
            <Dialog open={teamAssignModalOpen} onOpenChange={setTeamAssignModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 font-black text-base">
                            <span className="p-2 rounded-xl bg-[#22396F]/10 text-[#22396F] dark:text-[#FCF1D0]">
                                <Briefcase className="h-5 w-5" />
                            </span>
                            Assign Team / Crew to {job.job_number}
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Allocate this job to a specialized task crew or dedicated job squad.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleAssignTeam} className="space-y-4 pt-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="quick_team_select" className="text-xs font-bold">Select Team / Squad</Label>
                            <select
                                id="quick_team_select"
                                value={teamAssignForm.data.team_id}
                                onChange={(e) => teamAssignForm.setData('team_id', e.target.value)}
                                className="h-10 w-full rounded-xl border border-input bg-card px-3 text-xs font-semibold"
                            >
                                <option value="">None / Remove Assigned Team</option>
                                {teams.map((t) => (
                                    <option key={t.id} value={t.id}>
                                        {t.name} ({t.type === 'job_specific' ? 'Job Squad' : 'Task Crew'}{t.specialty ? ` • ${t.specialty}` : ''})
                                    </option>
                                ))}
                            </select>
                        </div>

                        {teamAssignForm.data.team_id && (
                            <div className="p-3 rounded-xl bg-orange-500/10 border border-orange-500/20 text-xs">
                                {(() => {
                                    const selectedTeam = teams.find((t) => String(t.id) === String(teamAssignForm.data.team_id));
                                    if (!selectedTeam) return null;
                                    return (
                                        <div>
                                            <p className="font-bold text-foreground">{selectedTeam.name}</p>
                                            <p className="text-muted-foreground text-[11px] mt-0.5">
                                                Specialty: {selectedTeam.specialty || 'General'}
                                            </p>
                                            {selectedTeam.leader && (
                                                <p className="text-muted-foreground text-[11px]">
                                                    Leader: {selectedTeam.leader.name}
                                                </p>
                                            )}
                                        </div>
                                    );
                                })()}
                            </div>
                        )}

                        <DialogFooter className="gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setTeamAssignModalOpen(false)}
                                disabled={teamAssignForm.processing}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                variant="glow"
                                disabled={teamAssignForm.processing}
                                className="gap-2 font-bold"
                            >
                                {teamAssignForm.processing ? (
                                    <>
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        <span>Saving Assignment...</span>
                                    </>
                                ) : (
                                    <>
                                        <CheckCircle2 className="h-4 w-4" />
                                        <span>Save Assignment</span>
                                    </>
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Travel Time & Route Estimator Modal */}
            <TravelTimeModal
                isOpen={travelModalOpen}
                onClose={() => setTravelModalOpen(false)}
                initialDestination={job.location || ''}
                clientName={job.client_name}
                officeAddress={officeAddress}
                onOpenSmsModal={(duration, distance) => {
                    setSmsDrivingDuration(duration);
                    setSmsDrivingDistance(distance);
                    setMeasurementSmsModalOpen(true);
                }}
            />

            {/* Measurement 'On Our Way' SMS Modal */}
            <MeasurementSmsModal
                isOpen={measurementSmsModalOpen}
                onClose={() => setMeasurementSmsModalOpen(false)}
                job={job}
                officeAddress={officeAddress}
                initialDrivingDuration={smsDrivingDuration}
                initialDrivingDistance={smsDrivingDistance}
            />

            {/* Complete Design Stage Modal */}
            <Dialog open={completeDesignModalOpen} onOpenChange={setCompleteDesignModalOpen}>
                <DialogContent className="max-w-xl p-6 rounded-2xl bg-card border border-border shadow-xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2.5 font-black text-base text-foreground">
                            <span className="p-2 rounded-xl bg-teal-600/15 text-teal-600 dark:text-teal-400">
                                <Palette className="h-5 w-5" />
                            </span>
                            <span>Complete Design Stage &amp; Upload Files</span>
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Upload finished artwork and production files (PDF, JPG, PNG) to advance {job.job_number} to Design Completed.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleCompleteDesignSubmit} className="space-y-4 pt-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="complete_design_title" className="text-xs font-bold text-foreground">
                                Artwork / Proof Title <span className="text-muted-foreground font-normal">(Optional)</span>
                            </Label>
                            <Input
                                id="complete_design_title"
                                value={completeDesignTitle}
                                onChange={(e) => setCompleteDesignTitle(e.target.value)}
                                placeholder="e.g. Final Vector Layout & Cut Files - V1"
                                className="h-9 text-xs rounded-xl"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="complete_design_notes" className="text-xs font-bold text-foreground">
                                Designer Notes &amp; Specifications <span className="text-muted-foreground font-normal">(Optional)</span>
                            </Label>
                            <Textarea
                                id="complete_design_notes"
                                value={completeDesignNotes}
                                onChange={(e) => setCompleteDesignNotes(e.target.value)}
                                rows={3}
                                placeholder="Detail dimensions, vector trim lines, color palettes, vinyl codes, or production guidelines..."
                                className="text-xs rounded-xl resize-none"
                            />
                        </div>

                        {/* File Upload Zone */}
                        <div className="space-y-2">
                            <Label className="text-xs font-bold text-foreground flex items-center justify-between">
                                <span>Upload Artwork Files <span className="text-red-500">*</span></span>
                                <span className="text-[11px] text-muted-foreground font-normal">Accepted: PDF, JPG, PNG (Max 35MB)</span>
                            </Label>

                            <div className="border-2 border-dashed border-border rounded-xl p-4 text-center hover:border-teal-500/50 transition-colors bg-accent/10">
                                <input
                                    type="file"
                                    id="design_complete_files_input"
                                    multiple
                                    accept=".pdf,.jpg,.jpeg,.png"
                                    onChange={(e) => handleCompleteDesignFilesSelected(e.target.files)}
                                    className="hidden"
                                />
                                <label
                                    htmlFor="design_complete_files_input"
                                    className="cursor-pointer flex flex-col items-center justify-center gap-1.5"
                                >
                                    <div className="h-10 w-10 rounded-xl bg-teal-600/15 text-teal-600 dark:text-teal-400 flex items-center justify-center shadow-2xs">
                                        <Plus className="h-5 w-5" />
                                    </div>
                                    <span className="text-xs font-bold text-foreground">
                                        Click to browse or drag &amp; drop artwork files
                                    </span>
                                    <span className="text-[11px] text-muted-foreground">
                                        Architectural blueprints, vector layouts, or photo mockups
                                    </span>
                                </label>
                            </div>

                            {/* Staged Files List */}
                            {completeDesignFiles.length > 0 && (
                                <div className="space-y-1.5 pt-1">
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                                        Attached Files ({completeDesignFiles.length}):
                                    </span>
                                    <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                                        {completeDesignFiles.map((file, idx) => {
                                            const isPdf = file.name.toLowerCase().endsWith('.pdf');
                                            return (
                                                <div
                                                    key={idx}
                                                    className="flex items-center justify-between p-2 rounded-xl bg-background border border-border/80 text-xs"
                                                >
                                                    <div className="flex items-center gap-2 min-w-0 pr-2">
                                                        <span
                                                            className={`text-[9px] font-black px-1.5 py-0.5 rounded-md ${
                                                                isPdf
                                                                    ? 'bg-red-500/15 text-red-700 dark:text-red-400 border border-red-500/30'
                                                                    : 'bg-blue-500/15 text-blue-700 dark:text-blue-400 border border-blue-500/30'
                                                            }`}
                                                        >
                                                            {isPdf ? 'PDF' : 'IMG'}
                                                        </span>
                                                        <span className="truncate font-medium text-foreground" title={file.name}>
                                                            {file.name}
                                                        </span>
                                                        <span className="text-[10px] text-muted-foreground shrink-0">
                                                            ({(file.size / (1024 * 1024)).toFixed(2)} MB)
                                                        </span>
                                                    </div>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => removeCompleteDesignFile(idx)}
                                                        className="h-6 w-6 p-0 text-muted-foreground hover:text-red-600"
                                                    >
                                                        <X className="h-3.5 w-3.5" />
                                                    </Button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                        </div>

                        <DialogFooter className="gap-2 pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setCompleteDesignModalOpen(false)}
                                disabled={isSubmittingDesignComplete}
                                className="h-9 text-xs"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={isSubmittingDesignComplete || completeDesignFiles.length === 0}
                                className="h-9 text-xs bg-teal-600 hover:bg-teal-700 text-white font-bold gap-2 shadow-xs cursor-pointer"
                            >
                                {isSubmittingDesignComplete ? (
                                    <>
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        <span>Uploading &amp; Completing...</span>
                                    </>
                                ) : (
                                    <>
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        <span>Mark Design Completed</span>
                                    </>
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* In-App PDF Viewer Dialog */}
            <Dialog open={!!viewingPdfModalFile} onOpenChange={(open) => !open && setViewingPdfModalFile(null)}>
                <DialogContent className="max-w-4xl sm:max-w-5xl h-[90vh] flex flex-col p-4 sm:p-6 bg-card rounded-2xl border border-border">
                    <DialogHeader className="flex flex-row items-center justify-between pb-3 border-b border-border/60 shrink-0">
                        <div className="flex items-center gap-2.5 min-w-0 pr-6">
                            <div className="h-9 w-9 rounded-xl bg-red-600/15 text-red-600 flex items-center justify-center shrink-0 shadow-2xs">
                                <FileText className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                                <DialogTitle className="text-sm sm:text-base font-bold truncate">
                                    {viewingPdfModalFile?.file_name}
                                </DialogTitle>
                                <DialogDescription className="text-xs text-muted-foreground">
                                    Design Artwork &amp; Architectural Specifications
                                </DialogDescription>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            {viewingPdfModalFile && (
                                <>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        asChild
                                        className="h-8 text-xs gap-1.5"
                                    >
                                        <a href={viewingPdfModalFile.file_url} target="_blank" rel="noopener noreferrer">
                                            <ExternalLink className="h-3.5 w-3.5" />
                                            <span className="hidden sm:inline">New Tab</span>
                                        </a>
                                    </Button>
                                    <Button
                                        variant="default"
                                        size="sm"
                                        asChild
                                        className="h-8 text-xs gap-1.5 bg-[#22396F] text-[#FCF1D0] hover:bg-[#22396F]/90"
                                    >
                                        <a href={viewingPdfModalFile.file_url} download={viewingPdfModalFile.file_name}>
                                            <Download className="h-3.5 w-3.5" />
                                            <span>Download</span>
                                        </a>
                                    </Button>
                                </>
                            )}
                        </div>
                    </DialogHeader>

                    <div className="flex-1 w-full min-h-0 bg-muted/20 rounded-xl overflow-hidden border border-border/60 mt-3">
                        {viewingPdfModalFile && (
                            <iframe
                                src={viewingPdfModalFile.file_url}
                                className="w-full h-full border-0 rounded-xl"
                                title={viewingPdfModalFile.file_name}
                            />
                        )}
                    </div>
                </DialogContent>
            </Dialog>

            {/* In-App Image Zoom Dialog */}
            {viewingImageModalUrl && (
                <div
                    className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setViewingImageModalUrl(null)}
                >
                    <div className="relative max-w-5xl max-h-[90vh] w-full flex items-center justify-center">
                        <img
                            src={viewingImageModalUrl}
                            alt="Design Artwork Fullscreen"
                            className="max-w-full max-h-[85vh] object-contain rounded-xl shadow-2xl"
                        />
                        <button
                            type="button"
                            onClick={() => setViewingImageModalUrl(null)}
                            className="absolute top-2 right-2 bg-white/20 hover:bg-white/40 text-white rounded-full p-2 transition-colors cursor-pointer"
                        >
                            <span className="sr-only">Close</span>
                            <X className="h-5 w-5 text-white" />
                        </button>
                    </div>
                </div>
            )}

            {/* Record Client Call & Set Installation Date Modal */}
            <Dialog open={callModalOpen} onOpenChange={setCallModalOpen}>
                <DialogContent className="max-w-lg p-5 sm:p-6 bg-card rounded-2xl border border-border">
                    <DialogHeader className="pb-3 border-b border-border/60">
                        <div className="flex items-center gap-2.5">
                            <div className="h-9 w-9 rounded-xl bg-emerald-600/15 text-emerald-600 flex items-center justify-center shrink-0">
                                <PhoneCall className="h-4 w-4" />
                            </div>
                            <div>
                                <DialogTitle className="text-base font-bold">
                                    Record Client Call &amp; Set Installation Date
                                </DialogTitle>
                                <DialogDescription className="text-xs text-muted-foreground">
                                    Update client communication log and set the agreed on-site installation date.
                                </DialogDescription>
                            </div>
                        </div>
                    </DialogHeader>

                    <form onSubmit={handleRecordCallSubmit} className="space-y-4 pt-2">
                        {/* Target Installation Date */}
                        <div className="space-y-1">
                            <Label htmlFor="call_scheduled_date" className="text-xs font-bold text-foreground">
                                Agreed Installation Date <span className="text-rose-500">*</span>
                            </Label>
                            <div className="relative">
                                <Input
                                    id="call_scheduled_date"
                                    type="date"
                                    required
                                    value={callForm.data.scheduled_date}
                                    onChange={(e) => callForm.setData('scheduled_date', e.target.value)}
                                    className="h-9 text-xs rounded-xl pl-9"
                                />
                                <Calendar className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            </div>
                        </div>

                        {/* Call Date */}
                        <div className="space-y-1">
                            <Label htmlFor="call_date" className="text-xs font-bold text-foreground">
                                Called Date <span className="text-rose-500">*</span>
                            </Label>
                            <Input
                                id="call_date"
                                type="date"
                                required
                                value={callForm.data.call_date}
                                onChange={(e) => callForm.setData('call_date', e.target.value)}
                                className="h-9 text-xs rounded-xl"
                            />
                        </div>

                        {/* Client Confirmation Status */}
                        <div className="space-y-1">
                            <Label htmlFor="call_client_status" className="text-xs font-bold text-foreground">
                                Client Confirmation Status <span className="text-rose-500">*</span>
                            </Label>
                            <select
                                id="call_client_status"
                                value={callForm.data.client_confirmed}
                                onChange={(e) => callForm.setData('client_confirmed', e.target.value)}
                                className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#22396F]"
                            >
                                <option value="confirmed">Confirmed with Client</option>
                                <option value="pending_reschedule">Pending Client Reschedule</option>
                                <option value="client_unreachable">Client Unreachable / Left Voicemail</option>
                            </select>
                        </div>

                        {/* Installation Team Selection (Optional / Auto-assigns) */}
                        <div className="space-y-1">
                            <Label htmlFor="call_install_team" className="text-xs font-bold text-foreground">
                                Installation Team Crew (Auto-assigned &amp; Notified)
                            </Label>
                            <select
                                id="call_install_team"
                                value={callForm.data.installation_team_id}
                                onChange={(e) => callForm.setData('installation_team_id', e.target.value)}
                                className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#22396F]"
                            >
                                <option value="">-- Choose Installation Team (or Auto-detect) --</option>
                                {teams.map((t) => (
                                    <option key={t.id} value={t.id}>
                                        {t.name} ({t.members?.length || 0} members)
                                    </option>
                                ))}
                            </select>
                            <p className="text-[10px] text-muted-foreground">
                                All members of this installation crew will automatically receive notifications to review and approve the date.
                            </p>
                        </div>

                        {/* Client Call Notes */}
                        <div className="space-y-1">
                            <Label htmlFor="call_notes" className="text-xs font-bold text-foreground">
                                Call Notes &amp; Client Instructions
                            </Label>
                            <Textarea
                                id="call_notes"
                                rows={3}
                                value={callForm.data.client_notes}
                                onChange={(e) => callForm.setData('client_notes', e.target.value)}
                                placeholder="e.g. Client confirmed morning installation after 10 AM, requested front door access..."
                                className="text-xs rounded-xl resize-none"
                            />
                        </div>

                        <DialogFooter className="gap-2 pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setCallModalOpen(false)}
                                className="h-9 text-xs"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={callForm.processing}
                                className="h-9 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5"
                            >
                                {callForm.processing ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <Check className="h-3.5 w-3.5" />
                                )}
                                <span>Save &amp; Notify Installation Crew</span>
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Reassign Installation Task Modal (Admin Only) */}
            <Dialog open={reassignInstallationModalOpen} onOpenChange={setReassignInstallationModalOpen}>
                <DialogContent className="max-w-lg p-5 sm:p-6 bg-card rounded-2xl border border-border">
                    <DialogHeader className="pb-3 border-b border-border/60">
                        <div className="flex items-center gap-2.5">
                            <div className="h-9 w-9 rounded-xl bg-emerald-600/15 text-emerald-600 flex items-center justify-center shrink-0">
                                <UserPlus className="h-4 w-4" />
                            </div>
                            <div>
                                <DialogTitle className="text-base font-bold">
                                    Reassign Installation Stage Task
                                </DialogTitle>
                                <DialogDescription className="text-xs text-muted-foreground">
                                    Change the assigned installer, eligible pool, or team crew for this installation task.
                                </DialogDescription>
                            </div>
                        </div>
                    </DialogHeader>

                    <form onSubmit={handleReassignSubmit} className="space-y-4 pt-2">
                        {/* Assignment Mode Selector */}
                        <div className="space-y-1.5">
                            <Label className="text-xs font-bold text-foreground">
                                Assignment Mode <span className="text-rose-500">*</span>
                            </Label>
                            <div className="grid grid-cols-3 gap-2">
                                <button
                                    type="button"
                                    onClick={() => setReassignType('staff')}
                                    className={`px-3 py-2 rounded-xl text-xs font-bold border text-center transition-all cursor-pointer ${
                                        reassignType === 'staff'
                                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                            : 'bg-background hover:bg-muted text-muted-foreground border-border'
                                    }`}
                                >
                                    Single Staff
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setReassignType('group')}
                                    className={`px-3 py-2 rounded-xl text-xs font-bold border text-center transition-all cursor-pointer ${
                                        reassignType === 'group'
                                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                            : 'bg-background hover:bg-muted text-muted-foreground border-border'
                                    }`}
                                >
                                    Staff Pool
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setReassignType('team')}
                                    className={`px-3 py-2 rounded-xl text-xs font-bold border text-center transition-all cursor-pointer ${
                                        reassignType === 'team'
                                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                            : 'bg-background hover:bg-muted text-muted-foreground border-border'
                                    }`}
                                >
                                    Team Crew
                                </button>
                            </div>
                        </div>

                        {/* Single Staff Picker */}
                        {reassignType === 'staff' && (
                            <div className="space-y-1">
                                <Label htmlFor="reassign_staff_select" className="text-xs font-bold text-foreground">
                                    Select Assigned Installer <span className="text-rose-500">*</span>
                                </Label>
                                <select
                                    id="reassign_staff_select"
                                    required
                                    value={reassignStaffId}
                                    onChange={(e) => setReassignStaffId(e.target.value)}
                                    className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-600"
                                >
                                    <option value="">-- Choose Staff Member --</option>
                                    {staffMembers.map((m) => (
                                        <option key={m.id} value={m.id}>
                                            {m.name} ({m.department || 'Operations / Staff'})
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {/* Group Pool Multi-Select */}
                        {reassignType === 'group' && (
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <Label className="text-xs font-bold text-foreground">
                                        Select Eligible Installers ({reassignStaffIds.length} selected) <span className="text-rose-500">*</span>
                                    </Label>
                                    <span className="text-[10px] text-emerald-600 font-semibold">
                                        First to claim will lock task
                                    </span>
                                </div>
                                <div className="max-h-36 overflow-y-auto rounded-xl border border-border/80 bg-background p-2 space-y-1">
                                    {staffMembers.map((member) => {
                                        const isSelected = reassignStaffIds.includes(member.id);
                                        return (
                                            <button
                                                type="button"
                                                key={member.id}
                                                onClick={() => {
                                                    setReassignStaffIds((prev) =>
                                                        isSelected
                                                            ? prev.filter((id) => id !== member.id)
                                                            : [...prev, member.id]
                                                    );
                                                }}
                                                className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer text-left ${
                                                    isSelected
                                                        ? 'bg-emerald-600 text-white'
                                                        : 'hover:bg-accent/40 text-foreground'
                                                }`}
                                            >
                                                <div>
                                                    <span className="font-semibold">{member.name}</span>
                                                    {member.department && (
                                                        <span className="text-[10px] opacity-75 ml-1.5">({member.department})</span>
                                                    )}
                                                </div>
                                                {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Team Crew Dropdown */}
                        {reassignType === 'team' && (
                            <div className="space-y-1">
                                <Label htmlFor="reassign_team_select" className="text-xs font-bold text-foreground">
                                    Select Team Crew <span className="text-rose-500">*</span>
                                </Label>
                                <select
                                    id="reassign_team_select"
                                    required
                                    value={reassignTeamId}
                                    onChange={(e) => setReassignTeamId(e.target.value)}
                                    className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-600"
                                >
                                    <option value="">-- Choose Team Crew --</option>
                                    {teams.map((t) => (
                                        <option key={t.id} value={t.id}>
                                            {t.name} {t.leader ? `(Leader: ${t.leader.name})` : ''} - {t.members?.length || 0} crew members
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {/* Target Installation Date (Optional) */}
                        <div className="space-y-1">
                            <Label htmlFor="reassign_scheduled_date" className="text-xs font-bold text-foreground">
                                Target Installation Date (Optional)
                            </Label>
                            <div className="relative">
                                <Input
                                    id="reassign_scheduled_date"
                                    type="date"
                                    value={reassignScheduledDate}
                                    onChange={(e) => setReassignScheduledDate(e.target.value)}
                                    className="h-9 text-xs rounded-xl pl-9"
                                />
                                <Calendar className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            </div>
                        </div>

                        {/* Installation Instructions / Scope */}
                        <div className="space-y-1">
                            <Label htmlFor="reassign_instructions" className="text-xs font-bold text-foreground">
                                Installation Instructions / Site Notes (Optional)
                            </Label>
                            <Textarea
                                id="reassign_instructions"
                                rows={2}
                                value={reassignInstructions}
                                onChange={(e) => setReassignInstructions(e.target.value)}
                                placeholder="e.g. Bring mounting brackets, call client 30 min before arrival..."
                                className="text-xs rounded-xl resize-none"
                            />
                        </div>

                        <DialogFooter className="gap-2 pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setReassignInstallationModalOpen(false)}
                                className="h-9 text-xs"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={
                                    isSubmittingReassign ||
                                    (reassignType === 'staff' && !reassignStaffId) ||
                                    (reassignType === 'group' && reassignStaffIds.length === 0) ||
                                    (reassignType === 'team' && !reassignTeamId)
                                }
                                className="h-9 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-bold gap-1.5"
                            >
                                {isSubmittingReassign ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <Check className="h-3.5 w-3.5" />
                                )}
                                <span>Save Reassignment</span>
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Ask to Reschedule Modal for Installation Crew */}
            <Dialog open={rescheduleModalOpen} onOpenChange={setRescheduleModalOpen}>
                <DialogContent className="max-w-md p-5 bg-card rounded-2xl border border-border">
                    <DialogHeader className="pb-3 border-b border-border/60">
                        <div className="flex items-center gap-2.5">
                            <div className="h-9 w-9 rounded-xl bg-rose-600/15 text-rose-600 flex items-center justify-center shrink-0">
                                <AlertCircle className="h-4 w-4" />
                            </div>
                            <div>
                                <DialogTitle className="text-base font-bold">
                                    Request Reschedule with Client
                                </DialogTitle>
                                <DialogDescription className="text-xs text-muted-foreground">
                                    Let the coordinator and staff know why the team is busy and suggest alternative availability.
                                </DialogDescription>
                            </div>
                        </div>
                    </DialogHeader>

                    <form onSubmit={handleRequestRescheduleSubmit} className="space-y-4 pt-2">
                        <div className="space-y-1">
                            <Label htmlFor="reschedule_reason_input" className="text-xs font-bold text-foreground">
                                Reason for Reschedule / Alternative Times <span className="text-rose-500">*</span>
                            </Label>
                            <Textarea
                                id="reschedule_reason_input"
                                rows={3}
                                required
                                value={rescheduleReason}
                                onChange={(e) => setRescheduleReason(e.target.value)}
                                placeholder="e.g. Crew is on an all-day high-rise installation on this date. Available following day or morning of..."
                                className="text-xs rounded-xl resize-none"
                            />
                        </div>

                        <DialogFooter className="gap-2 pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setRescheduleModalOpen(false)}
                                className="h-9 text-xs"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={isSubmittingReschedule || !rescheduleReason.trim()}
                                className="h-9 text-xs bg-rose-600 hover:bg-rose-700 text-white font-bold gap-1.5"
                            >
                                {isSubmittingReschedule ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                    <AlertCircle className="h-3.5 w-3.5" />
                                )}
                                <span>Submit Reschedule Request</span>
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
