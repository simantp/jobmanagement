import React, { useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import { JobDesignProofFile, JobTicket, PageProps, Team, User, WorkflowStage } from '@/types';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { Label } from '@/Components/ui/label';
import { Textarea } from '@/Components/ui/textarea';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';
import {
    Sliders,
    ArrowRight,
    CheckCircle2,
    Layers,
    Mail,
    ShieldCheck,
    History,
    Check,
    Lock,
    ChevronDown,
    ChevronUp,
    FileText,
    UploadCloud,
    X,
    Clock,
    Calendar,
    UserCheck,
    Compass,
    Users,
    Palette,
    Eye,
    Wrench,
} from 'lucide-react';
import { formatDate, formatDateTime } from '@/lib/utils';
import confetti from 'canvas-confetti';
import { hasPermission } from '@/lib/permissions';
import { DeliveryAnimationState } from '@/Components/DeliveryAnimationState';

interface UnifiedSentEmailLog {
    id: string;
    category: 'confirmation' | 'quote' | 'stage';
    categoryLabel: string;
    badgeStyle: string;
    recipient_email: string;
    recipient_name?: string | null;
    subject: string;
    body_content: string;
    sent_at: string;
    status: string;
    sender?: { name?: string } | null;
}

interface WorkflowStageDropdownProps {
    job: JobTicket;
    workflowStages?: WorkflowStage[];
    staffMembers?: User[];
    teams?: Team[];
    className?: string;
    variant?: 'compact' | 'prominent';
}

export function WorkflowStageDropdown({
    job,
    workflowStages = [],
    staffMembers = [],
    teams = [],
    className = '',
    variant = 'compact',
}: WorkflowStageDropdownProps) {
    const { auth } = usePage<PageProps>().props;
    const currentUser = auth.user;
    const isAssignedDesigner = Boolean(job.design_claimed_by && job.design_claimed_by === currentUser?.id);
    const canChangeStage = auth.user?.role === 'admin' || hasPermission(auth.user, 'workflow.change_stage') || isAssignedDesigner;

    const [confirmModalOpen, setConfirmModalOpen] = useState(false);
    const [sentEmailsModalOpen, setSentEmailsModalOpen] = useState(false);
    const [expandedEmailId, setExpandedEmailId] = useState<string | null>(null);
    const [pendingStage, setPendingStage] = useState<WorkflowStage | null>(null);
    const [transitionNotes, setTransitionNotes] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submissionSuccess, setSubmissionSuccess] = useState(false);
    const [submissionError, setSubmissionError] = useState<string | null>(null);

    const [designTitle, setDesignTitle] = useState('');
    const [designFiles, setDesignFiles] = useState<File[]>([]);
    const allExistingDesignerFiles: JobDesignProofFile[] = React.useMemo(() => {
        const list: JobDesignProofFile[] = [];
        const seen = new Set<string>();
        (job.design_proofs || []).forEach((proof) => {
            (proof.files || []).forEach((file) => {
                const key = file.file_path || file.file_name || String(file.id);
                if (!seen.has(key)) {
                    seen.add(key);
                    list.push(file);
                }
            });
        });
        return list;
    }, [job.design_proofs]);
    const [selectedExistingFileIds, setSelectedExistingFileIds] = useState<number[]>([]);
    const isDesignSentStage =
        pendingStage?.slug === 'design-sent-for-approval' ||
        pendingStage?.id === 7 ||
        Boolean(pendingStage?.name?.toLowerCase().includes('design sent'));

    const isDesignCompletedStage =
        pendingStage?.slug === 'design-completed' ||
        Boolean(pendingStage?.name?.toLowerCase().includes('design completed'));

    // Field measurement duration tracking
    const [measurementHours, setMeasurementHours] = useState('');
    const [measurementStaffId, setMeasurementStaffId] = useState<string | number>('');
    const [measurementDate, setMeasurementDate] = useState(new Date().toISOString().split('T')[0]);
    const [measurementNotes, setMeasurementNotes] = useState('');

    // Measurement Task Assignment when advancing to Measurement Required stage
    const [assignMeasurementTask, setAssignMeasurementTask] = useState(false);
    const [measurementAssignType, setMeasurementAssignType] = useState<'staff' | 'group' | 'team'>('staff');
    const [measurementSelectedStaffId, setMeasurementSelectedStaffId] = useState<string>(
        job.assigned_to ? String(job.assigned_to) : ''
    );
    const [measurementSelectedStaffIds, setMeasurementSelectedStaffIds] = useState<number[]>(
        job.assigned_to ? [job.assigned_to] : []
    );
    const [measurementSelectedTeamId, setMeasurementSelectedTeamId] = useState<string>('');
    const [measurementTaskInstructions, setMeasurementTaskInstructions] = useState('');

    // Design Task Assignment when advancing to In Design Desk stage
    const [assignDesignTask, setAssignDesignTask] = useState(false);
    const [designAssignType, setDesignAssignType] = useState<'staff' | 'group' | 'team'>('staff');
    const [designSelectedStaffId, setDesignSelectedStaffId] = useState<string>('');
    const [designSelectedStaffIds, setDesignSelectedStaffIds] = useState<number[]>([]);
    const [designSelectedTeamId, setDesignSelectedTeamId] = useState<string>('');
    const [designTaskInstructions, setDesignTaskInstructions] = useState('');

    // Installation Task Assignment when advancing to Ready to Install / Call Client and Set Date stage
    const [assignInstallationTask, setAssignInstallationTask] = useState(false);
    const [installationAssignType, setInstallationAssignType] = useState<'staff' | 'group' | 'team'>('staff');
    const [installationSelectedStaffId, setInstallationSelectedStaffId] = useState<string>('');
    const [installationSelectedStaffIds, setInstallationSelectedStaffIds] = useState<number[]>([]);
    const [installationSelectedTeamId, setInstallationSelectedTeamId] = useState<string>('');
    const [installationTaskInstructions, setInstallationTaskInstructions] = useState('');
    const [installationScheduledDate, setInstallationScheduledDate] = useState('');

    // Stage-specific single staff assignment (e.g. Ready to Transfer, Ready to Dispatch - RIV, Ready to Dispatch - ROCK)
    const [stageSelectedStaffId, setStageSelectedStaffId] = useState<string>('');

    const isTransferOrDispatchStage =
        pendingStage?.slug === 'ready-to-transfer' ||
        pendingStage?.slug === 'ready-to-dispatch-riv' ||
        pendingStage?.slug === 'ready-to-dispatch-rock' ||
        pendingStage?.id === 14 ||
        pendingStage?.id === 15 ||
        pendingStage?.id === 16 ||
        Boolean(
            pendingStage?.name?.toLowerCase().includes('transfer') ||
            pendingStage?.name?.toLowerCase().includes('dispatch')
        );

    const isReadyToInstallStage =
        pendingStage?.slug === 'ready-to-install-call-client-and-set-date' ||
        pendingStage?.id === 17 ||
        Boolean(pendingStage?.name?.toLowerCase().includes('install'));

    const isInDesignStage =
        pendingStage?.slug === 'in-design-desk' ||
        pendingStage?.id === 6 ||
        Boolean(pendingStage?.name?.toLowerCase().includes('in design'));

    const isMeasurementRequiredStage =
        pendingStage?.slug === 'measurement-required' ||
        pendingStage?.id === 2 ||
        Boolean(pendingStage?.name?.toLowerCase().includes('measurement required'));

    const isMeasurementCompletedStage =
        pendingStage?.slug === 'measurement-completed' ||
        pendingStage?.id === 3 ||
        Boolean(pendingStage?.name?.toLowerCase().includes('measurement completed'));

    const isMeasurementInvalid =
        isMeasurementCompletedStage && (!measurementHours || parseFloat(measurementHours) <= 0);

    // Email options (Default unchecked per user requirement)
    const [sendEmail, setSendEmail] = useState(false);
    const [recipientEmail, setRecipientEmail] = useState(job.client_email || '');
    const [recipientName, setRecipientName] = useState(job.contact_person || job.client_name || '');
    const [emailSubject, setEmailSubject] = useState('');
    const [emailBody, setEmailBody] = useState('');

    // User authentication confirmation tick
    const [confirmed, setConfirmed] = useState(false);

    if (!workflowStages || workflowStages.length === 0) {
        return null;
    }

    const currentStageId = job.current_stage_id || job.current_stage?.id;
    const currentStage =
        job.current_stage ||
        workflowStages.find((s) => s.id === currentStageId) ||
        workflowStages[0];

    const generateDefaultEmailContent = (targetStage: WorkflowStage, notes: string) => {
        const clientGreeting = job.client_name ? `Dear ${job.client_name},` : 'Dear Valued Customer,';
        const stageDesc = targetStage.description ? `\nStage Details: ${targetStage.description}` : '';
        const customNoteText = notes ? `\n\nNotes from our team: ${notes}` : '';

        const isDesignApproval =
            targetStage.slug === 'design-sent-for-approval' ||
            targetStage.id === 7 ||
            Boolean(targetStage.name?.toLowerCase().includes('design sent'));

        const isDesignCompleted =
            targetStage.slug === 'design-completed' ||
            Boolean(targetStage.name?.toLowerCase().includes('design completed'));

        if (isDesignCompleted) {
            return `${clientGreeting}\n\nOur graphic design team has completed the artwork and design specifications for your work order #${job.job_number} ("${job.title}").\n\nThe completed design files (PDF/JPG/PNG) have been finalized and are available for your records.${customNoteText}\n\nBest regards,\n${currentUser?.name || 'HS Creations Team'}\nHS Creations`;
        }

        if (isDesignApproval) {
            return `${clientGreeting}\n\nOur design desk has prepared the mockup proofs for your work order #${job.job_number} ("${job.title}").\n\nPlease review the attached design files, ask questions/request modifications, or approve the design directly using our client review link below.\n\nOur fabrication schedule will commence immediately upon your design approval.${customNoteText}\n\nBest regards,\n${currentUser?.name || 'HS Creations Team'}\nHS Creations`;
        }

        return `${clientGreeting}\n\nWe are pleased to inform you that your work order #${job.job_number} ("${job.title}") has progressed to the following workflow stage:\n\nNew Status: ${targetStage.name}${stageDesc}${customNoteText}\n\nOur team is actively overseeing this phase. If you have any questions or require modifications, please do not hesitate to contact us.\n\nBest regards,\n${currentUser?.name || 'HS Creations Team'}\nHS Creations`;
    };

    const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const stageId = parseInt(e.target.value, 10);
        if (!stageId || stageId === currentStage?.id) return;

        const targetStage = workflowStages.find((s) => s.id === stageId);
        if (targetStage) {
            const isDesignApproval =
                targetStage.slug === 'design-sent-for-approval' ||
                targetStage.id === 7 ||
                Boolean(targetStage.name?.toLowerCase().includes('design sent'));

            const isDesignCompleted =
                targetStage.slug === 'design-completed' ||
                Boolean(targetStage.name?.toLowerCase().includes('design completed'));

            setPendingStage(targetStage);
            setTransitionNotes('');
            setConfirmed(false);
            setSendEmail(false);
            setRecipientEmail(job.client_email || '');
            setRecipientName(job.contact_person || job.client_name || '');

            if (isDesignApproval || isDesignCompleted) {
                setDesignTitle(isDesignCompleted ? `Completed Artwork - ${job.title}` : `Design Proof - ${job.title}`);
                setDesignFiles([]);
                if (isDesignApproval) {
                    setSelectedExistingFileIds(allExistingDesignerFiles.map((f) => f.id));
                } else {
                    setSelectedExistingFileIds([]);
                }
                setEmailSubject(isDesignCompleted
                    ? `Design Completed: #${job.job_number} (${job.title}) - HS Creations`
                    : `Design Proof for Review: #${job.job_number} (${job.title}) - HS Creations`);
            } else {
                setDesignTitle('');
                setDesignFiles([]);
                setSelectedExistingFileIds([]);
                setEmailSubject(`Update on Job #${job.job_number}: Now at ${targetStage.name} - HS Creations`);
            }

            if (
                targetStage.slug === 'measurement-required' ||
                targetStage.id === 2 ||
                Boolean(targetStage.name?.toLowerCase().includes('measurement required'))
            ) {
                setAssignMeasurementTask(true);
                setMeasurementAssignType(
                    (job.measurement_assigned_type as 'staff' | 'group' | 'team') ||
                        (job.measurement_team_id ? 'team' : 'staff')
                );
                setMeasurementSelectedStaffId(
                    job.measurement_staff_ids?.[0]
                        ? String(job.measurement_staff_ids[0])
                        : job.assigned_to
                        ? String(job.assigned_to)
                        : ''
                );
                setMeasurementSelectedStaffIds(
                    Array.isArray(job.measurement_staff_ids) && job.measurement_staff_ids.length > 0
                        ? job.measurement_staff_ids
                        : job.assigned_to
                        ? [job.assigned_to]
                        : []
                );
                setMeasurementSelectedTeamId(
                    job.measurement_team_id ? String(job.measurement_team_id) : ''
                );
                setMeasurementTaskInstructions(job.measurement_instructions || '');
            } else {
                setAssignMeasurementTask(false);
            }

            if (
                targetStage.slug === 'in-design-desk' ||
                targetStage.id === 6 ||
                Boolean(targetStage.name?.toLowerCase().includes('in design'))
            ) {
                setAssignDesignTask(true);
                setDesignAssignType(
                    (job.design_assigned_type as 'staff' | 'group' | 'team') ||
                        (job.design_team_id ? 'team' : 'staff')
                );
                setDesignSelectedStaffId(
                    job.design_claimed_by
                        ? String(job.design_claimed_by)
                        : (job.design_staff_ids?.[0]
                            ? String(job.design_staff_ids[0])
                            : (job.assigned_to ? String(job.assigned_to) : ''))
                );
                setDesignSelectedStaffIds(
                    Array.isArray(job.design_staff_ids) && job.design_staff_ids.length > 0
                        ? job.design_staff_ids
                        : (job.assigned_to ? [job.assigned_to] : [])
                );
                setDesignSelectedTeamId(
                    job.design_team_id ? String(job.design_team_id) : ''
                );
                setDesignTaskInstructions(job.design_instructions || '');
            } else {
                setAssignDesignTask(false);
            }

            if (
                targetStage.slug === 'ready-to-transfer' ||
                targetStage.slug === 'ready-to-dispatch-riv' ||
                targetStage.slug === 'ready-to-dispatch-rock' ||
                targetStage.id === 14 ||
                targetStage.id === 15 ||
                targetStage.id === 16 ||
                Boolean(
                    targetStage.name?.toLowerCase().includes('transfer') ||
                    targetStage.name?.toLowerCase().includes('dispatch')
                )
            ) {
                setStageSelectedStaffId(job.assigned_to ? String(job.assigned_to) : '');
            } else {
                setStageSelectedStaffId('');
            }

            if (
                targetStage.slug === 'ready-to-install-call-client-and-set-date' ||
                targetStage.id === 17 ||
                Boolean(targetStage.name?.toLowerCase().includes('install'))
            ) {
                setAssignInstallationTask(true);
                setInstallationAssignType(
                    (job.installation_assigned_type as 'staff' | 'group' | 'team') ||
                        (job.installation_team_id ? 'team' : 'staff')
                );
                setInstallationSelectedStaffId(
                    job.installation_claimed_by
                        ? String(job.installation_claimed_by)
                        : (job.installation_staff_ids?.[0]
                            ? String(job.installation_staff_ids[0])
                            : (job.assigned_to ? String(job.assigned_to) : ''))
                );
                setInstallationSelectedStaffIds(
                    Array.isArray(job.installation_staff_ids) && job.installation_staff_ids.length > 0
                        ? job.installation_staff_ids
                        : (job.assigned_to ? [job.assigned_to] : [])
                );
                setInstallationSelectedTeamId(
                    job.installation_team_id ? String(job.installation_team_id) : ''
                );
                setInstallationTaskInstructions(job.installation_instructions || '');
                setInstallationScheduledDate(job.installation_scheduled_date || '');
            } else {
                setAssignInstallationTask(false);
            }

            if (
                targetStage.slug === 'measurement-completed' ||
                targetStage.id === 3 ||
                Boolean(targetStage.name?.toLowerCase().includes('measurement completed'))
            ) {
                setMeasurementHours('');
                setMeasurementStaffId(job.assigned_to ? String(job.assigned_to) : (currentUser?.id ? String(currentUser.id) : ''));
                setMeasurementDate(new Date().toISOString().split('T')[0]);
                setMeasurementNotes('');
            } else {
                setMeasurementHours('');
                setMeasurementStaffId('');
                setMeasurementDate(new Date().toISOString().split('T')[0]);
                setMeasurementNotes('');
            }

            setEmailBody(generateDefaultEmailContent(targetStage, ''));
            setConfirmModalOpen(true);
        }
    };

    const handleNotesChange = (notes: string) => {
        setTransitionNotes(notes);
        if (pendingStage) {
            setEmailBody(generateDefaultEmailContent(pendingStage, notes));
        }
    };

    const handleDesignFilesSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            const filesArray = Array.from(e.target.files);
            setDesignFiles((prev) => [...prev, ...filesArray]);
        }
    };

    const removeDesignFile = (index: number) => {
        setDesignFiles((prev) => prev.filter((_, idx) => idx !== index));
    };

    const handleCancel = () => {
        setConfirmModalOpen(false);
        setPendingStage(null);
        setTransitionNotes('');
        setDesignTitle('');
        setDesignFiles([]);
        setSelectedExistingFileIds([]);
        setMeasurementHours('');
        setMeasurementStaffId('');
        setMeasurementDate(new Date().toISOString().split('T')[0]);
        setMeasurementNotes('');
        setAssignMeasurementTask(false);
        setMeasurementAssignType('staff');
        setMeasurementSelectedStaffId('');
        setMeasurementSelectedStaffIds([]);
        setMeasurementSelectedTeamId('');
        setMeasurementTaskInstructions('');
        setAssignDesignTask(false);
        setDesignAssignType('staff');
        setDesignSelectedStaffId('');
        setDesignSelectedStaffIds([]);
        setDesignSelectedTeamId('');
        setDesignTaskInstructions('');
        setAssignInstallationTask(false);
        setInstallationAssignType('staff');
        setInstallationSelectedStaffId('');
        setInstallationSelectedStaffIds([]);
        setInstallationSelectedTeamId('');
        setInstallationTaskInstructions('');
        setInstallationScheduledDate('');
        setConfirmed(false);
        setIsSubmitting(false);
        setSubmissionSuccess(false);
        setSubmissionError(null);
    };

    const handleConfirm = (e: React.FormEvent) => {
        e.preventDefault();
        if (!pendingStage || !confirmed || isMeasurementInvalid) return;

        setIsSubmitting(true);
        setSubmissionSuccess(false);
        setSubmissionError(null);

        const formData = new FormData();
        formData.append('_method', 'PATCH');
        formData.append('stage_id', String(pendingStage.id));
        formData.append('notes', transitionNotes);
        formData.append('confirmed', '1');
        formData.append('confirmed_by_name', currentUser?.name || 'Staff Member');
        formData.append('send_email', sendEmail ? '1' : '0');

        if (sendEmail) {
            formData.append('recipient_email', recipientEmail);
            formData.append('recipient_name', recipientName);
            formData.append('email_subject', emailSubject);
            formData.append('email_body', emailBody);
        }

        if (designTitle) {
            formData.append('design_title', designTitle);
        }

        if (selectedExistingFileIds.length > 0) {
            selectedExistingFileIds.forEach((id) => {
                formData.append('existing_design_file_ids[]', String(id));
            });
        }

        if (designFiles.length > 0) {
            designFiles.forEach((file) => {
                formData.append('design_files[]', file);
            });
        }

        if (measurementHours && parseFloat(measurementHours) > 0) {
            formData.append('measurement_hours', measurementHours);
            if (measurementStaffId) {
                formData.append('measurement_staff_id', String(measurementStaffId));
            }
            if (measurementDate) {
                formData.append('measurement_date', measurementDate);
            }
            if (measurementNotes) {
                formData.append('measurement_notes', measurementNotes);
            }
        }

        if (isMeasurementRequiredStage && assignMeasurementTask) {
            formData.append('assign_measurement_task', '1');
            formData.append('measurement_assigned_type', measurementAssignType);
            if (measurementAssignType === 'staff') {
                if (measurementSelectedStaffId) {
                    formData.append('measurement_staff_ids[]', measurementSelectedStaffId);
                }
            } else if (measurementAssignType === 'group') {
                measurementSelectedStaffIds.forEach((id) => {
                    formData.append('measurement_staff_ids[]', String(id));
                });
            } else if (measurementAssignType === 'team') {
                if (measurementSelectedTeamId) {
                    formData.append('measurement_team_id', measurementSelectedTeamId);
                }
            }
            if (measurementTaskInstructions) {
                formData.append('measurement_instructions', measurementTaskInstructions);
            }
        }

        if (isInDesignStage && assignDesignTask) {
            formData.append('assign_design_task', '1');
            formData.append('design_assigned_type', designAssignType);
            if (designAssignType === 'staff') {
                if (designSelectedStaffId) {
                    formData.append('design_staff_id', designSelectedStaffId);
                    formData.append('design_staff_ids[]', designSelectedStaffId);
                }
            } else if (designAssignType === 'group') {
                designSelectedStaffIds.forEach((id) => {
                    formData.append('design_staff_ids[]', String(id));
                });
            } else if (designAssignType === 'team') {
                if (designSelectedTeamId) {
                    formData.append('design_team_id', designSelectedTeamId);
                }
            }
            if (designTaskInstructions) {
                formData.append('design_instructions', designTaskInstructions);
            }
        }

        if (isTransferOrDispatchStage && stageSelectedStaffId) {
            formData.append('assigned_staff_id', stageSelectedStaffId);
        }

        if (isReadyToInstallStage && assignInstallationTask) {
            formData.append('assign_installation_task', '1');
            formData.append('installation_assigned_type', installationAssignType);
            if (installationAssignType === 'staff') {
                if (installationSelectedStaffId) {
                    formData.append('installation_staff_id', installationSelectedStaffId);
                    formData.append('installation_staff_ids[]', installationSelectedStaffId);
                }
            } else if (installationAssignType === 'group') {
                installationSelectedStaffIds.forEach((id) => {
                    formData.append('installation_staff_ids[]', String(id));
                });
            } else if (installationAssignType === 'team') {
                if (installationSelectedTeamId) {
                    formData.append('installation_team_id', installationSelectedTeamId);
                }
            }
            if (installationTaskInstructions) {
                formData.append('installation_instructions', installationTaskInstructions);
            }
            if (installationScheduledDate) {
                formData.append('installation_scheduled_date', installationScheduledDate);
            }
        }

        router.post(route('jobs.update-stage', job.id), formData, {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => {
                setIsSubmitting(false);
                setSubmissionSuccess(true);

                // Celebrate if reaching dispatch/install/completion
                if (
                    pendingStage.slug.includes('install') ||
                    pendingStage.slug.includes('dispatch') ||
                    pendingStage.slug.includes('approved')
                ) {
                    confetti({
                        particleCount: 70,
                        spread: 70,
                        origin: { y: 0.6 },
                    });
                }

                setTimeout(() => {
                    handleCancel();
                }, 2200);
            },
            onError: (errors) => {
                setIsSubmitting(false);
                const firstErr = Object.values(errors)[0];
                setSubmissionError(typeof firstErr === 'string' ? firstErr : 'Failed to update workflow stage.');
            },
        });
    };

    const stageEmails: UnifiedSentEmailLog[] = (job.stage_emails || []).map((e) => {
        const isConfirmation =
            e.email_type === 'order_confirmation' || e.subject?.toLowerCase().includes('order is confirmed');
        const isDesignProof =
            e.email_type === 'design_proof' || e.subject?.toLowerCase().includes('design proof');

        return {
            id: `stage-${e.id}`,
            category: isConfirmation ? 'confirmation' : isDesignProof ? 'design' : 'stage',
            categoryLabel: isConfirmation
                ? 'Order Confirmation & Tracking'
                : isDesignProof
                ? 'Design Proof Sent'
                : `Stage: ${e.workflow_stage?.name || 'Status Update'}`,
            badgeStyle: isConfirmation
                ? 'bg-[#0D1C42] text-[#FCF1D0] border-[#22396F]'
                : isDesignProof
                ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20'
                : 'bg-primary/10 text-primary border-primary/20',
            recipient_email: e.recipient_email,
            recipient_name: e.recipient_name,
            subject: e.subject,
            body_content: e.body_content,
            sent_at: e.sent_at,
            status: e.status || 'SENT',
            sender: e.sender,
        };
    });

    const quoteEmails: UnifiedSentEmailLog[] = (job.quotes || []).flatMap((q) =>
        (q.emails || []).map((e) => ({
            id: `quote-${e.id}`,
            category: 'quote' as const,
            categoryLabel: `Quotation #${q.quote_number}`,
            badgeStyle: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
            recipient_email: e.recipient_email,
            recipient_name: e.recipient_name,
            subject: e.subject,
            body_content: e.body_content,
            sent_at: e.sent_at,
            status: e.status || 'SENT',
            sender: e.sender,
        }))
    );

    const allSentEmails: UnifiedSentEmailLog[] = [...stageEmails, ...quoteEmails].sort((a, b) => {
        const timeA = new Date(a.sent_at).getTime() || 0;
        const timeB = new Date(b.sent_at).getTime() || 0;
        return timeB - timeA;
    });

    return (
        <>
            {variant === 'prominent' ? (
                <div
                    className={`p-4 sm:p-5 rounded-2xl border-2 border-[#22396F]/30 bg-card shadow-sm hover:border-[#22396F]/50 transition-all ${className}`}
                >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                            <div
                                className="h-12 w-12 rounded-2xl flex items-center justify-center text-[#FCF1D0] shrink-0 shadow-md ring-2 ring-white/20"
                                style={{ backgroundColor: currentStage?.color || '#22396F' }}
                            >
                                <Layers className="h-6 w-6" />
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                                        Current Workflow Stage
                                    </span>
                                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                                </div>
                                <div className="flex items-center gap-2 mt-0.5">
                                    <span className="text-base sm:text-lg font-black text-foreground">
                                        {currentStage?.name}
                                    </span>
                                </div>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                    Move work order through measurement, design, production, and dispatch.
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
                            {allSentEmails.length > 0 && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setSentEmailsModalOpen(true)}
                                    className="rounded-xl h-11 text-xs gap-1.5"
                                    title="View all client email communications"
                                >
                                    <Mail className="h-4 w-4 text-primary" />
                                    <span>Sent Mail ({allSentEmails.length})</span>
                                </Button>
                            )}

                            <div className="relative flex-1 sm:w-64">
                                <select
                                    disabled={!canChangeStage}
                                    value={currentStage?.id ?? ''}
                                    onChange={handleSelectChange}
                                    className={`w-full h-11 rounded-xl border-2 border-primary/40 bg-background px-3.5 py-2 text-xs sm:text-sm font-bold text-foreground shadow-sm focus:outline-none focus:ring-2 focus:ring-primary transition-colors ${!canChangeStage ? 'opacity-60 cursor-not-allowed bg-muted/40' : 'hover:border-primary cursor-pointer'}`}
                                    title={!canChangeStage ? "You do not have permission to change workflow stage" : "Select to change workflow stage"}
                                >
                                    {workflowStages.map((stage, idx) => (
                                        <option key={stage.id} value={stage.id}>
                                            #{idx + 1} {stage.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    </div>
                </div>
            ) : (
                <div className={`relative inline-block ${className}`}>
                    <select
                        disabled={!canChangeStage}
                        value={currentStage?.id ?? ''}
                        onChange={handleSelectChange}
                        className={`h-8 rounded-lg border border-border/80 bg-background px-2.5 py-1 text-xs font-semibold text-foreground shadow-xs focus:outline-none focus:ring-1 focus:ring-primary ${!canChangeStage ? 'opacity-60 cursor-not-allowed bg-muted/40' : 'cursor-pointer'}`}
                        title={!canChangeStage ? "You do not have permission to change workflow stage" : "Change stage"}
                    >
                        {workflowStages.map((stage, idx) => (
                            <option key={stage.id} value={stage.id}>
                                #{idx + 1} {stage.name}
                            </option>
                        ))}
                    </select>
                </div>
            )}

            {/* Stage Change Confirmation Modal with Client Email Options & User Authentication */}
            <Dialog open={confirmModalOpen} onOpenChange={(open) => { if (!open && !isSubmitting) handleCancel(); }}>
                <DialogContent className="sm:max-w-2xl md:max-w-3xl w-[95vw] max-h-[90vh] overflow-y-auto p-5 sm:p-7 rounded-2xl">
                    <DialogHeader className="text-left">
                        <DialogTitle className="flex items-center gap-2 text-lg font-bold">
                            <div className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                <Sliders className="h-4 w-4" />
                            </div>
                            <span>Confirm Workflow Stage Update</span>
                        </DialogTitle>
                        <DialogDescription className="text-xs sm:text-sm">
                            Move job <strong className="text-foreground">{job.job_number}</strong> ({job.title}) to the next stage.
                        </DialogDescription>
                    </DialogHeader>

                    {isSubmitting || submissionSuccess || submissionError ? (
                        <DeliveryAnimationState
                            type="stage_email"
                            isSubmitting={isSubmitting}
                            isSuccess={submissionSuccess}
                            recipientName={recipientName}
                            recipientEmail={sendEmail ? recipientEmail : undefined}
                            customTitle={sendEmail ? `Dispatching #${job.job_number} Stage Update to Customer...` : `Updating #${job.job_number} Workflow Stage...`}
                            successTitle={sendEmail ? 'Stage Update & Email Delivered!' : 'Workflow Stage Updated Successfully!'}
                            successMessage={sendEmail ? `Update email has been securely delivered to ${recipientEmail}.` : `Job #${job.job_number} has advanced to ${pendingStage?.name}.`}
                            errorMessage={submissionError || undefined}
                            onRetry={() => setSubmissionError(null)}
                            onClose={() => handleCancel()}
                        />
                    ) : pendingStage ? (
                        <form onSubmit={handleConfirm} className="space-y-4 pt-2">
                            {/* Visual Transition Indicator */}
                            <div className="p-3.5 rounded-xl bg-accent/40 border border-border/80 flex items-center justify-between gap-2">
                                <div className="flex-1 min-w-0">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block">
                                        Current Stage
                                    </span>
                                    <div className="flex items-center gap-1.5 mt-1">
                                        <div
                                            className="h-2.5 w-2.5 rounded-full shrink-0"
                                            style={{ backgroundColor: currentStage?.color || '#EA580C' }}
                                        />
                                        <span className="text-xs font-bold text-foreground truncate">
                                            {currentStage?.name}
                                        </span>
                                    </div>
                                </div>

                                <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />

                                <div className="flex-1 min-w-0 text-right">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary block">
                                        New Target Stage
                                    </span>
                                    <div className="flex items-center justify-end gap-1.5 mt-1">
                                        <span className="text-xs font-bold text-foreground truncate">
                                            {pendingStage.name}
                                        </span>
                                        <div
                                            className="h-2.5 w-2.5 rounded-full shrink-0"
                                            style={{ backgroundColor: pendingStage.color || '#EA580C' }}
                                        />
                                    </div>
                                </div>
                            </div>

                            {pendingStage.description && (
                                <p className="text-xs text-muted-foreground italic bg-secondary/30 p-2.5 rounded-xl border border-border/60">
                                    {pendingStage.description}
                                </p>
                            )}

                            {/* Transition Note / Reason */}
                            <div className="space-y-1.5">
                                <Label htmlFor="stage_transition_note" className="text-xs font-semibold">
                                    Transition Note / Reason (Optional)
                                </Label>
                                <Textarea
                                    id="stage_transition_note"
                                    rows={2}
                                    placeholder="e.g. Dimensions confirmed on site, client approved proofs, dispatched via courier..."
                                    value={transitionNotes}
                                    onChange={(e) => handleNotesChange(e.target.value)}
                                    className="text-xs rounded-xl resize-none"
                                />
                                <p className="text-[11px] text-muted-foreground">
                                    This note is recorded in the job history audit log.
                                </p>
                            </div>

                            {/* Design Proof Attachments Section (Shown when advancing to Design Sent for Approval OR Design Completed) */}
                            {(isDesignSentStage || isDesignCompletedStage) && (
                                <div className="p-4 sm:p-5 rounded-2xl bg-[#0D1C42]/10 border-2 border-[#22396F]/40 space-y-3.5">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <div className="h-7 w-7 rounded-lg bg-[#22396F] text-[#FCF1D0] flex items-center justify-center shrink-0">
                                                <FileText className="h-4 w-4" />
                                            </div>
                                            <div>
                                                <span className="text-xs font-bold text-foreground block">
                                                    {isDesignCompletedStage
                                                        ? 'Completed Artwork & Production Files'
                                                        : 'Design Proof Mockups & Specifications'}
                                                </span>
                                                <span className="text-[11px] text-muted-foreground block">
                                                    {isDesignCompletedStage
                                                        ? 'Upload completed design files (PDF, JPG, PNG) for client review, proofing, or production'
                                                        : 'Files attached will be visible to customer in their review portal'}
                                                </span>
                                            </div>
                                        </div>
                                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#0D1C42] text-[#FCF1D0] border border-[#22396F] shrink-0">
                                            {isDesignCompletedStage ? 'Design Completed' : 'Online Review Portal'}
                                        </span>
                                    </div>

                                    <div>
                                        <Label htmlFor="design_title_input" className="text-[11px] font-semibold">
                                            {isDesignCompletedStage ? 'Artwork / Proof Title' : 'Proof Version Title'}
                                        </Label>
                                        <Input
                                            id="design_title_input"
                                            value={designTitle}
                                            onChange={(e) => setDesignTitle(e.target.value)}
                                            placeholder={isDesignCompletedStage ? `Completed Artwork - ${job.title}` : `Design Proof - ${job.title}`}
                                            className="h-8 text-xs rounded-lg mt-1"
                                        />
                                    </div>

                                    {/* Auto-Selected Designer Artwork Files (Auto-attached when sending for client approval) */}
                                    {isDesignSentStage && allExistingDesignerFiles.length > 0 && (
                                        <div className="space-y-2 p-3 rounded-xl bg-card border border-[#22396F]/30 shadow-2xs">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <span className="text-xs font-bold text-foreground block">
                                                        Auto-Selected Designer Artwork Files ({selectedExistingFileIds.length}/{allExistingDesignerFiles.length})
                                                    </span>
                                                    <span className="text-[10px] text-muted-foreground block">
                                                        Files uploaded by the designer are auto-selected to send with the client review portal link.
                                                    </span>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        if (selectedExistingFileIds.length === allExistingDesignerFiles.length) {
                                                            setSelectedExistingFileIds([]);
                                                        } else {
                                                            setSelectedExistingFileIds(allExistingDesignerFiles.map((f) => f.id));
                                                        }
                                                    }}
                                                    className="text-[11px] font-bold text-primary hover:underline cursor-pointer shrink-0 ml-2"
                                                >
                                                    {selectedExistingFileIds.length === allExistingDesignerFiles.length
                                                        ? 'Deselect All'
                                                        : 'Select All'}
                                                </button>
                                            </div>

                                            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                                                {allExistingDesignerFiles.map((file) => {
                                                    const isChecked = selectedExistingFileIds.includes(file.id);
                                                    const isPdf = file.is_pdf || file.file_type === 'application/pdf' || file.file_name.toLowerCase().endsWith('.pdf');
                                                    return (
                                                        <div
                                                            key={file.id}
                                                            className={`flex items-center justify-between p-2 rounded-lg border text-xs transition-colors ${
                                                                isChecked
                                                                    ? 'bg-[#22396F]/10 border-[#22396F]/40'
                                                                    : 'bg-muted/30 border-border/80 opacity-60'
                                                            }`}
                                                        >
                                                            <label className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={isChecked}
                                                                    onChange={(e) => {
                                                                        if (e.target.checked) {
                                                                            setSelectedExistingFileIds((prev) => [...prev, file.id]);
                                                                        } else {
                                                                            setSelectedExistingFileIds((prev) => prev.filter((id) => id !== file.id));
                                                                        }
                                                                    }}
                                                                    className="h-4 w-4 rounded border-border text-primary focus:ring-primary cursor-pointer shrink-0"
                                                                />
                                                                {isPdf ? (
                                                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 shrink-0">
                                                                        PDF
                                                                    </span>
                                                                ) : (
                                                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30 shrink-0">
                                                                        IMG
                                                                    </span>
                                                                )}
                                                                <span className="font-semibold truncate text-foreground text-xs" title={file.file_name}>
                                                                    {file.file_name}
                                                                </span>
                                                                <span className="text-[10px] text-muted-foreground shrink-0">
                                                                    ({(file.file_size / (1024 * 1024)).toFixed(2)} MB)
                                                                </span>
                                                            </label>

                                                            <a
                                                                href={file.file_url}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-bold text-primary hover:bg-primary/10 transition-colors ml-2 shrink-0"
                                                                title="Open / Preview File"
                                                            >
                                                                <Eye className="h-3 w-3" />
                                                                <span>Preview</span>
                                                            </a>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}

                                    <div>
                                        <Label className="text-[11px] font-semibold block mb-1">
                                            {isDesignSentStage && allExistingDesignerFiles.length > 0
                                                ? 'Attach Additional Files (Optional)'
                                                : 'Attach Design Files (PDF, JPG, PNG)'}
                                        </Label>
                                        <input
                                            type="file"
                                            id="design_files_input"
                                            multiple
                                            accept=".pdf,.jpg,.jpeg,.png,image/png,image/jpeg,application/pdf"
                                            onChange={handleDesignFilesSelect}
                                            className="hidden"
                                        />
                                        <label
                                            htmlFor="design_files_input"
                                            className="flex flex-col items-center justify-center p-4 sm:p-5 border-2 border-dashed border-[#22396F]/40 hover:border-[#22396F] rounded-xl bg-card hover:bg-[#22396F]/5 cursor-pointer transition-colors text-center"
                                        >
                                            <UploadCloud className="h-6 w-6 text-primary mb-1" />
                                            <span className="text-xs font-bold text-foreground">
                                                Click to select files or drag &amp; drop
                                            </span>
                                            <span className="text-[10px] text-muted-foreground mt-0.5">
                                                Vector PDF drawings, high-resolution JPG or PNG up to 35MB each
                                            </span>
                                        </label>

                                        {designFiles.length > 0 && (
                                            <div className="mt-2.5 space-y-1.5 max-h-48 overflow-y-auto pr-1">
                                                {designFiles.map((file, idx) => {
                                                    const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
                                                    return (
                                                        <div
                                                            key={idx}
                                                            className="flex items-center justify-between p-2 rounded-lg bg-card border border-border/80 text-xs shadow-2xs"
                                                        >
                                                            <div className="flex items-center gap-2 min-w-0 flex-1">
                                                                {isPdf ? (
                                                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30 shrink-0">
                                                                        PDF
                                                                    </span>
                                                                ) : (
                                                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-500/30 shrink-0">
                                                                        IMG
                                                                    </span>
                                                                )}
                                                                <span className="font-semibold truncate text-foreground">
                                                                    {file.name}
                                                                </span>
                                                                <span className="text-[10px] text-muted-foreground shrink-0">
                                                                    ({(file.size / (1024 * 1024)).toFixed(2)} MB)
                                                                </span>
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() => removeDesignFile(idx)}
                                                                className="p-1 rounded-md text-red-500 hover:text-red-700 hover:bg-red-500/10 transition-colors cursor-pointer"
                                                                title="Remove file"
                                                            >
                                                                <X className="h-3.5 w-3.5" />
                                                            </button>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Measurement Task Assignment Section (Shown when advancing to Measurement Required) */}
                            {isMeasurementRequiredStage && (
                                <div className="p-4 sm:p-5 rounded-2xl bg-[#0D1C42]/10 border-2 border-[#22396F]/40 space-y-3.5">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <div className="h-7 w-7 rounded-lg bg-[#22396F] text-[#FCF1D0] flex items-center justify-center shrink-0">
                                                <Compass className="h-4 w-4" />
                                            </div>
                                            <div>
                                                <span className="text-xs font-bold text-foreground block">
                                                    Assign Measurement Task
                                                </span>
                                                <span className="text-[11px] text-muted-foreground block">
                                                    Notify individual staff, multiple staff, or a team crew on their portal
                                                </span>
                                            </div>
                                        </div>
                                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#0D1C42] text-[#FCF1D0] border border-[#22396F] shrink-0">
                                            Portal Alert
                                        </span>
                                    </div>

                                    {/* Assignment Type Selector */}
                                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-background border border-border/80">
                                        <button
                                            type="button"
                                            onClick={() => setMeasurementAssignType('staff')}
                                            className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                                measurementAssignType === 'staff'
                                                    ? 'bg-[#22396F] text-[#FCF1D0] shadow-xs'
                                                    : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            <UserCheck className="h-3.5 w-3.5" />
                                            <span>Individual Staff</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setMeasurementAssignType('group')}
                                            className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                                measurementAssignType === 'group'
                                                    ? 'bg-[#22396F] text-[#FCF1D0] shadow-xs'
                                                    : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            <Users className="h-3.5 w-3.5" />
                                            <span>Group of Staff</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setMeasurementAssignType('team')}
                                            className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                                measurementAssignType === 'team'
                                                    ? 'bg-[#22396F] text-[#FCF1D0] shadow-xs'
                                                    : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            <Compass className="h-3.5 w-3.5" />
                                            <span>Team Crew</span>
                                        </button>
                                    </div>

                                    {/* Individual Staff Dropdown */}
                                    {measurementAssignType === 'staff' && (
                                        <div>
                                            <Label htmlFor="workflow_measurement_staff_select" className="text-[11px] font-semibold text-muted-foreground block mb-1">
                                                Select Individual Staff Member
                                            </Label>
                                            <select
                                                id="workflow_measurement_staff_select"
                                                value={measurementSelectedStaffId}
                                                onChange={(e) => setMeasurementSelectedStaffId(e.target.value)}
                                                className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                                            >
                                                <option value="">-- Choose Staff Member --</option>
                                                {staffMembers.map((member) => (
                                                    <option key={member.id} value={member.id}>
                                                        {member.name} ({member.email})
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}

                                    {/* Group of Staff Multi-select */}
                                    {measurementAssignType === 'group' && (
                                        <div>
                                            <Label className="text-[11px] font-semibold text-muted-foreground block mb-1.5">
                                                Select Staff Members ({measurementSelectedStaffIds.length} selected)
                                            </Label>
                                            <div className="max-h-36 overflow-y-auto rounded-xl border border-border/80 bg-background p-2 space-y-1">
                                                {staffMembers.map((member) => {
                                                    const isSelected = measurementSelectedStaffIds.includes(member.id);
                                                    return (
                                                        <button
                                                            type="button"
                                                            key={member.id}
                                                            onClick={() => {
                                                                setMeasurementSelectedStaffIds((prev) =>
                                                                    isSelected
                                                                        ? prev.filter((id) => id !== member.id)
                                                                        : [...prev, member.id]
                                                                );
                                                            }}
                                                            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer text-left ${
                                                                isSelected
                                                                    ? 'bg-[#22396F] text-[#FCF1D0]'
                                                                    : 'hover:bg-accent/40 text-foreground'
                                                            }`}
                                                        >
                                                            <span className="font-semibold">{member.name}</span>
                                                            {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}

                                    {/* Team Crew Dropdown */}
                                    {measurementAssignType === 'team' && (
                                        <div>
                                            <Label htmlFor="workflow_measurement_team_select" className="text-[11px] font-semibold text-muted-foreground block mb-1">
                                                Select Team Crew
                                            </Label>
                                            <select
                                                id="workflow_measurement_team_select"
                                                value={measurementSelectedTeamId}
                                                onChange={(e) => setMeasurementSelectedTeamId(e.target.value)}
                                                className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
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

                                    {/* Measurement Instructions */}
                                    <div>
                                        <Label htmlFor="workflow_measurement_instructions" className="text-[11px] font-semibold text-muted-foreground block mb-1">
                                            Site Instructions / Requirements (Optional)
                                        </Label>
                                        <Textarea
                                            id="workflow_measurement_instructions"
                                            rows={2}
                                            value={measurementTaskInstructions}
                                            onChange={(e) => setMeasurementTaskInstructions(e.target.value)}
                                            placeholder="e.g. Bring laser meter, confirm structural wall clearance, take before photos..."
                                            className="text-xs rounded-xl resize-none"
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Design Task Assignment Section (Shown when changing to In Design Desk stage) */}
                            {isInDesignStage && (
                                <div className="p-4 sm:p-5 rounded-2xl bg-[#0D1C42]/5 border-2 border-purple-500/40 space-y-3.5">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <div className="h-7 w-7 rounded-lg bg-purple-600 text-white flex items-center justify-center shrink-0">
                                                <Palette className="h-4 w-4" />
                                            </div>
                                            <div>
                                                <span className="text-xs font-bold text-foreground block">
                                                    Assign Design Task
                                                </span>
                                                <span className="text-[11px] text-muted-foreground block">
                                                    Assign to staff, group of graphic designers, or team crew to claim
                                                </span>
                                            </div>
                                        </div>
                                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30 shrink-0">
                                            Design Queue
                                        </span>
                                    </div>

                                    {/* Assignment Type Selector */}
                                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-background border border-border/80">
                                        <button
                                            type="button"
                                            onClick={() => setDesignAssignType('staff')}
                                            className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                                designAssignType === 'staff'
                                                    ? 'bg-purple-600 text-white shadow-xs'
                                                    : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            <UserCheck className="h-3.5 w-3.5" />
                                            <span>Individual Staff</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDesignAssignType('group')}
                                            className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                                designAssignType === 'group'
                                                    ? 'bg-purple-600 text-white shadow-xs'
                                                    : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            <Users className="h-3.5 w-3.5" />
                                            <span>Group of Staff</span>
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setDesignAssignType('team')}
                                            className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                                                designAssignType === 'team'
                                                    ? 'bg-purple-600 text-white shadow-xs'
                                                    : 'text-muted-foreground hover:text-foreground'
                                            }`}
                                        >
                                            <Compass className="h-3.5 w-3.5" />
                                            <span>Team Crew</span>
                                        </button>
                                    </div>

                                    {/* Individual Staff Dropdown */}
                                    {designAssignType === 'staff' && (
                                        <div>
                                            <Label htmlFor="workflow_design_staff_select" className="text-[11px] font-semibold text-muted-foreground block mb-1">
                                                Select Graphic Designer / Staff Member
                                            </Label>
                                            <select
                                                id="workflow_design_staff_select"
                                                value={designSelectedStaffId}
                                                onChange={(e) => setDesignSelectedStaffId(e.target.value)}
                                                className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500"
                                            >
                                                <option value="">-- Choose Graphic Designer / Staff --</option>
                                                {staffMembers.map((member) => (
                                                    <option key={member.id} value={member.id}>
                                                        {member.name} ({member.department || 'Graphic Designer'})
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}

                                    {/* Group of Staff Multi-select */}
                                    {designAssignType === 'group' && (
                                        <div>
                                            <div className="flex items-center justify-between mb-1.5">
                                                <Label className="text-[11px] font-semibold text-muted-foreground block">
                                                    Select Graphic Designers ({designSelectedStaffIds.length} selected)
                                                </Label>
                                                <span className="text-[10px] text-purple-600 dark:text-purple-400 font-semibold">
                                                    First to claim will lock task
                                                </span>
                                            </div>
                                            <div className="max-h-36 overflow-y-auto rounded-xl border border-border/80 bg-background p-2 space-y-1">
                                                {staffMembers.map((member) => {
                                                    const isSelected = designSelectedStaffIds.includes(member.id);
                                                    return (
                                                        <button
                                                            type="button"
                                                            key={member.id}
                                                            onClick={() => {
                                                                setDesignSelectedStaffIds((prev) =>
                                                                    isSelected
                                                                        ? prev.filter((id) => id !== member.id)
                                                                        : [...prev, member.id]
                                                                );
                                                            }}
                                                            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer text-left ${
                                                                isSelected
                                                                    ? 'bg-purple-600 text-white'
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
                                    {designAssignType === 'team' && (
                                        <div>
                                            <Label htmlFor="workflow_design_team_select" className="text-[11px] font-semibold text-muted-foreground block mb-1">
                                                Select Design Team Crew
                                            </Label>
                                            <select
                                                id="workflow_design_team_select"
                                                value={designSelectedTeamId}
                                                onChange={(e) => setDesignSelectedTeamId(e.target.value)}
                                                className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-purple-500"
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

                                    {/* Design Instructions */}
                                    <div>
                                        <Label htmlFor="workflow_design_instructions" className="text-[11px] font-semibold text-muted-foreground block mb-1">
                                            Design Instructions / Artwork Brief (Optional)
                                        </Label>
                                        <Textarea
                                            id="workflow_design_instructions"
                                            rows={2}
                                            value={designTaskInstructions}
                                            onChange={(e) => setDesignTaskInstructions(e.target.value)}
                                            placeholder="e.g. Follow vector logo specifications, prepare CMYK acrylic mockup, verify bleed dimensions..."
                                            className="text-xs rounded-xl resize-none"
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Single Staff Assignment for Ready to Transfer, Ready to Dispatch (RIV / ROCK) */}
                            {isTransferOrDispatchStage && (
                                <div className="p-4 sm:p-5 rounded-2xl bg-[#0D1C42]/10 border-2 border-[#22396F]/40 space-y-3.5">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <div className="h-7 w-7 rounded-lg bg-[#22396F] text-[#FCF1D0] flex items-center justify-center shrink-0">
                                                <UserCheck className="h-4 w-4" />
                                            </div>
                                            <div>
                                                <span className="text-xs font-bold text-foreground block">
                                                    Assign Staff for {pendingStage?.name}
                                                </span>
                                                <span className="text-[11px] text-muted-foreground block">
                                                    Assign a dedicated staff member to handle this stage
                                                </span>
                                            </div>
                                        </div>
                                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-indigo-600/20 text-indigo-600 dark:text-indigo-400 border border-indigo-600/30 shrink-0">
                                            Stage Assignment
                                        </span>
                                    </div>

                                    <div>
                                        <Label htmlFor="workflow_transfer_dispatch_staff_select" className="text-[11px] font-semibold text-muted-foreground block mb-1">
                                            Select Assigned Staff
                                        </Label>
                                        <select
                                            id="workflow_transfer_dispatch_staff_select"
                                            value={stageSelectedStaffId}
                                            onChange={(e) => setStageSelectedStaffId(e.target.value)}
                                            className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#22396F]"
                                        >
                                            <option value="">-- Choose Staff Member (Optional) --</option>
                                            {staffMembers.map((member) => (
                                                <option key={member.id} value={member.id}>
                                                    {member.name} ({member.department || 'Operations / Staff'})
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                            )}

                            {/* Installation Task Assignment (Shown when changing to Ready to Install / Call Client and Set Date) */}
                            {isReadyToInstallStage && (
                                <div className="p-4 sm:p-5 rounded-2xl bg-[#0D1C42]/10 border-2 border-[#22396F]/40 space-y-3.5">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <div className="h-7 w-7 rounded-lg bg-[#22396F] text-[#FCF1D0] flex items-center justify-center shrink-0">
                                                <Wrench className="h-4 w-4" />
                                            </div>
                                            <div>
                                                <span className="text-xs font-bold text-foreground block">
                                                    Assign Installation &amp; Delivery Task
                                                </span>
                                                <span className="text-[11px] text-muted-foreground block">
                                                    Designate installation technician, group pool, or team crew for on-site install
                                                </span>
                                            </div>
                                        </div>
                                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-600/20 text-emerald-600 dark:text-emerald-400 border border-emerald-600/30 shrink-0">
                                            Installation Stage
                                        </span>
                                    </div>

                                    {/* Assignment Type Selector */}
                                    <div>
                                        <Label className="text-[11px] font-semibold text-muted-foreground block mb-1.5">
                                            Who will handle installation?
                                        </Label>
                                        <div className="grid grid-cols-3 gap-2">
                                            {[
                                                { type: 'staff' as const, label: 'Single Staff', icon: UserCheck },
                                                { type: 'group' as const, label: 'Group / Pool', icon: Users },
                                                { type: 'team' as const, label: 'Team Crew', icon: Layers },
                                            ].map((opt) => {
                                                const Icon = opt.icon;
                                                const isActive = installationAssignType === opt.type;
                                                return (
                                                    <button
                                                        type="button"
                                                        key={opt.type}
                                                        onClick={() => setInstallationAssignType(opt.type)}
                                                        className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                                                            isActive
                                                                ? 'bg-[#22396F] text-[#FCF1D0] border-[#22396F] shadow-xs'
                                                                : 'bg-background hover:bg-muted text-foreground border-border/80'
                                                        }`}
                                                    >
                                                        <Icon className="h-3.5 w-3.5" />
                                                        <span>{opt.label}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Single Staff Dropdown */}
                                    {installationAssignType === 'staff' && (
                                        <div>
                                            <Label htmlFor="workflow_install_staff_select" className="text-[11px] font-semibold text-muted-foreground block mb-1">
                                                Select Installer / Field Specialist
                                            </Label>
                                            <select
                                                id="workflow_install_staff_select"
                                                value={installationSelectedStaffId}
                                                onChange={(e) => setInstallationSelectedStaffId(e.target.value)}
                                                className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#22396F]"
                                            >
                                                <option value="">-- Choose Installer / Staff --</option>
                                                {staffMembers.map((member) => (
                                                    <option key={member.id} value={member.id}>
                                                        {member.name} ({member.department || 'Installer'})
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}

                                    {/* Group of Staff Multi-select */}
                                    {installationAssignType === 'group' && (
                                        <div>
                                            <div className="flex items-center justify-between mb-1.5">
                                                <Label className="text-[11px] font-semibold text-muted-foreground block">
                                                    Select Installers ({installationSelectedStaffIds.length} selected)
                                                </Label>
                                                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                                                    Eligible crew pool
                                                </span>
                                            </div>
                                            <div className="max-h-36 overflow-y-auto rounded-xl border border-border/80 bg-background p-2 space-y-1">
                                                {staffMembers.map((member) => {
                                                    const isSelected = installationSelectedStaffIds.includes(member.id);
                                                    return (
                                                        <button
                                                            type="button"
                                                            key={member.id}
                                                            onClick={() => {
                                                                setInstallationSelectedStaffIds((prev) =>
                                                                    isSelected
                                                                        ? prev.filter((id) => id !== member.id)
                                                                        : [...prev, member.id]
                                                                );
                                                            }}
                                                            className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer text-left ${
                                                                isSelected
                                                                    ? 'bg-[#22396F] text-[#FCF1D0]'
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
                                    {installationAssignType === 'team' && (
                                        <div>
                                            <Label htmlFor="workflow_install_team_select" className="text-[11px] font-semibold text-muted-foreground block mb-1">
                                                Select Installation Team Crew
                                            </Label>
                                            <select
                                                id="workflow_install_team_select"
                                                value={installationSelectedTeamId}
                                                onChange={(e) => setInstallationSelectedTeamId(e.target.value)}
                                                className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#22396F]"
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

                                    {/* Target Scheduled Installation Date */}
                                    <div>
                                        <Label htmlFor="workflow_install_date" className="text-[11px] font-semibold text-muted-foreground block mb-1">
                                            Target Installation Date (Optional)
                                        </Label>
                                        <div className="relative">
                                            <Input
                                                id="workflow_install_date"
                                                type="date"
                                                value={installationScheduledDate}
                                                onChange={(e) => setInstallationScheduledDate(e.target.value)}
                                                className="h-9 text-xs rounded-xl pl-9"
                                            />
                                            <Calendar className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                                        </div>
                                    </div>

                                    {/* Installation Instructions */}
                                    <div>
                                        <Label htmlFor="workflow_install_instructions" className="text-[11px] font-semibold text-muted-foreground block mb-1">
                                            Installation Instructions / Site Access Details (Optional)
                                        </Label>
                                        <Textarea
                                            id="workflow_install_instructions"
                                            rows={2}
                                            value={installationTaskInstructions}
                                            onChange={(e) => setInstallationTaskInstructions(e.target.value)}
                                            placeholder="e.g. Bring scaffolding, check client contact for gate access code, confirm ladder height..."
                                            className="text-xs rounded-xl resize-none"
                                        />
                                    </div>
                                </div>
                            )}

                            {/* On-Site Field Measurement Time Record (Shown when changing to Measurement Completed) */}
                            {isMeasurementCompletedStage && (
                                <div className="p-4 sm:p-5 rounded-2xl bg-[#0D1C42]/10 border-2 border-[#22396F]/40 space-y-3.5">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <div className="h-7 w-7 rounded-lg bg-[#22396F] text-[#FCF1D0] flex items-center justify-center shrink-0">
                                                <Clock className="h-4 w-4" />
                                            </div>
                                            <div>
                                                <span className="text-xs font-bold text-foreground block">
                                                    Field Measurement Time Record
                                                </span>
                                                <span className="text-[11px] text-muted-foreground block">
                                                    Record on-site staff time spent measuring for company records and labor tracking
                                                </span>
                                            </div>
                                        </div>
                                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#0D1C42] text-[#FCF1D0] border border-[#22396F] shrink-0">
                                            Company Record
                                        </span>
                                    </div>

                                    {/* Quick presets for hours */}
                                    <div>
                                        <Label className="text-[11px] font-semibold text-muted-foreground block mb-1.5">
                                            Quick Duration Presets
                                        </Label>
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            {[
                                                { label: '30m', val: '0.5' },
                                                { label: '45m', val: '0.75' },
                                                { label: '1.0h', val: '1.0' },
                                                { label: '1.5h', val: '1.5' },
                                                { label: '2.0h', val: '2.0' },
                                                { label: '2.5h', val: '2.5' },
                                                { label: '3.0h', val: '3.0' },
                                                { label: '4.0h', val: '4.0' },
                                            ].map((preset) => (
                                                <button
                                                    type="button"
                                                    key={preset.val}
                                                    onClick={() => setMeasurementHours(preset.val)}
                                                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                                                        measurementHours === preset.val
                                                            ? 'bg-[#22396F] text-[#FCF1D0] border-[#22396F]'
                                                            : 'bg-background hover:bg-muted text-foreground border-border/80'
                                                    }`}
                                                >
                                                    {preset.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <Label htmlFor="meas_hours_input" className="text-[11px] font-semibold">
                                                Time Spent on Site (Hours) <span className="text-red-500">*</span>
                                            </Label>
                                            <div className="relative mt-1">
                                                <Input
                                                    id="meas_hours_input"
                                                    type="number"
                                                    step="any"
                                                    min="0.01"
                                                    max="999"
                                                    placeholder="e.g. 1.5"
                                                    value={measurementHours}
                                                    onChange={(e) => setMeasurementHours(e.target.value)}
                                                    className="h-8 text-xs rounded-lg pl-7 pr-12 font-bold"
                                                    required={isMeasurementCompletedStage}
                                                />
                                                <Clock className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                                                <span className="text-[11px] font-bold text-muted-foreground absolute right-2.5 top-1/2 -translate-y-1/2">
                                                    hrs
                                                </span>
                                            </div>
                                            <p className="text-[10px] text-muted-foreground mt-0.5">
                                                Current cumulative job hours: {job.actual_hours || 0} hrs.
                                            </p>
                                        </div>

                                        <div>
                                            <Label htmlFor="meas_staff_select" className="text-[11px] font-semibold">
                                                Staff / Field Technician <span className="text-red-500">*</span>
                                            </Label>
                                            <div className="relative mt-1">
                                                <select
                                                    id="meas_staff_select"
                                                    value={measurementStaffId}
                                                    onChange={(e) => setMeasurementStaffId(e.target.value)}
                                                    className="w-full h-8 rounded-lg border border-border/80 bg-background px-2.5 text-xs font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
                                                >
                                                    {currentUser && (
                                                        <option value={currentUser.id}>
                                                            {currentUser.name} (Current User)
                                                        </option>
                                                    )}
                                                    {staffMembers
                                                        ?.filter((s) => s.id !== currentUser?.id)
                                                        .map((staff) => (
                                                            <option key={staff.id} value={staff.id}>
                                                                {staff.name} {staff.department ? `(${staff.department})` : ''}
                                                            </option>
                                                        ))}
                                                </select>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <Label htmlFor="meas_date_input" className="text-[11px] font-semibold">
                                                Site Visit Date
                                            </Label>
                                            <div className="relative mt-1">
                                                <Input
                                                    id="meas_date_input"
                                                    type="date"
                                                    value={measurementDate}
                                                    onChange={(e) => setMeasurementDate(e.target.value)}
                                                    className="h-8 text-xs rounded-lg pl-7"
                                                />
                                                <Calendar className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                                            </div>
                                        </div>

                                        <div>
                                            <Label htmlFor="meas_notes_input" className="text-[11px] font-semibold">
                                                Measurement Notes / Site Findings (Optional)
                                            </Label>
                                            <Input
                                                id="meas_notes_input"
                                                type="text"
                                                placeholder="e.g. Dimensions confirmed, fascia access checked..."
                                                value={measurementNotes}
                                                onChange={(e) => setMeasurementNotes(e.target.value)}
                                                className="h-8 text-xs rounded-lg mt-1"
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Email Client Notification Section */}
                            <div className="p-4 rounded-2xl bg-secondary/40 border border-border/80 space-y-3">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Mail className="h-4 w-4 text-primary" />
                                        <span className="text-xs font-bold text-foreground">
                                            Email Status Notification to Client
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
                                                <Label htmlFor="client_recipient_email" className="text-[11px]">
                                                    Client Email Address
                                                </Label>
                                                <Input
                                                    id="client_recipient_email"
                                                    type="email"
                                                    required={sendEmail}
                                                    value={recipientEmail}
                                                    onChange={(e) => setRecipientEmail(e.target.value)}
                                                    placeholder="client@company.com"
                                                    className="h-8 text-xs rounded-lg mt-1"
                                                />
                                            </div>
                                            <div>
                                                <Label htmlFor="client_recipient_name" className="text-[11px]">
                                                    Recipient Name
                                                </Label>
                                                <Input
                                                    id="client_recipient_name"
                                                    value={recipientName}
                                                    onChange={(e) => setRecipientName(e.target.value)}
                                                    placeholder="Client Name"
                                                    className="h-8 text-xs rounded-lg mt-1"
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <Label htmlFor="client_email_subject" className="text-[11px]">
                                                Email Subject Line
                                            </Label>
                                            <Input
                                                id="client_email_subject"
                                                required={sendEmail}
                                                value={emailSubject}
                                                onChange={(e) => setEmailSubject(e.target.value)}
                                                className="h-8 text-xs rounded-lg mt-1"
                                            />
                                        </div>

                                        <div>
                                            <div className="flex items-center justify-between mb-1">
                                                <Label htmlFor="client_email_body" className="text-[11px]">
                                                    Email Message Content (Editable)
                                                </Label>
                                                <span className="text-[10px] text-muted-foreground">
                                                    Will be logged in Sent Mail
                                                </span>
                                            </div>
                                            <Textarea
                                                id="client_email_body"
                                                required={sendEmail}
                                                rows={5}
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
                                    id="confirm_user_auth_tick"
                                    required
                                    checked={confirmed}
                                    onChange={(e) => setConfirmed(e.target.checked)}
                                    className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-primary cursor-pointer"
                                />
                                <label
                                    htmlFor="confirm_user_auth_tick"
                                    className="text-xs text-foreground cursor-pointer font-medium leading-snug select-none"
                                >
                                    I, <strong className="font-extrabold text-primary">{currentUser?.name || 'Staff Specialist'}</strong>, authenticate and confirm this workflow status update for job <strong>#{job.job_number}</strong>.
                                </label>
                            </div>

                            <DialogFooter className="pt-2 flex flex-col-reverse sm:flex-row gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={handleCancel}
                                    disabled={isSubmitting}
                                    className="h-10 sm:h-9 rounded-xl text-xs"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={isSubmitting || !confirmed || isMeasurementInvalid}
                                    className="h-10 sm:h-9 gap-1.5 font-bold rounded-xl bg-[#22396F] hover:bg-[#0D1C42] text-[#FCF1D0] text-xs disabled:opacity-50"
                                >
                                    <CheckCircle2 className="h-4 w-4" />
                                    <span>
                                        {isSubmitting
                                            ? 'Updating & Sending...'
                                            : isMeasurementInvalid
                                            ? 'Enter Field Time to Confirm'
                                            : confirmed
                                            ? 'Confirm Stage Update'
                                            : 'Please Tick Box to Confirm'}
                                    </span>
                                </Button>
                            </DialogFooter>
                        </form>
                    ) : null}
                </DialogContent>
            </Dialog>

            {/* Sent Mail Logs Modal */}
            <Dialog open={sentEmailsModalOpen} onOpenChange={setSentEmailsModalOpen}>
                <DialogContent className="max-w-xl max-h-[80vh] overflow-y-auto p-5 sm:p-6 rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <History className="h-5 w-5 text-primary" />
                            <span>Client Sent Mail History (#{job.job_number})</span>
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Complete audit trail of all emails dispatched to {job.client_name} (order confirmation & live tracking, workflow status updates, and quotations).
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-2.5 pt-2">
                        {allSentEmails && allSentEmails.length > 0 ? (
                            allSentEmails.map((log) => {
                                const isExpanded = expandedEmailId === log.id;
                                return (
                                    <div
                                        key={log.id}
                                        className="rounded-xl border border-border/70 bg-card overflow-hidden transition-all shadow-xs"
                                    >
                                        {/* Clickable Accordion Header */}
                                        <button
                                            type="button"
                                            onClick={() => setExpandedEmailId(isExpanded ? null : log.id)}
                                            className="w-full text-left p-3.5 flex items-start justify-between gap-3 hover:bg-accent/20 transition-colors cursor-pointer"
                                        >
                                            <div className="space-y-1.5 flex-1 min-w-0">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span
                                                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${log.badgeStyle}`}
                                                    >
                                                        {log.categoryLabel}
                                                    </span>
                                                    <span className="text-[11px] text-muted-foreground">
                                                        Sent to: <span className="font-semibold text-foreground">{log.recipient_email}</span>
                                                    </span>
                                                </div>

                                                <p className="text-xs font-bold text-foreground truncate">
                                                    {log.subject}
                                                </p>

                                                <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                                                    <span>{formatDateTime(log.sent_at)}</span>
                                                    {log.sender?.name && <span>• By: {log.sender.name}</span>}
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-2 shrink-0 pt-0.5">
                                                <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold uppercase px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20">
                                                    {log.status || 'SENT'}
                                                </span>
                                                <div className="p-1 rounded-md text-muted-foreground hover:text-foreground">
                                                    {isExpanded ? (
                                                        <ChevronUp className="h-4 w-4" />
                                                    ) : (
                                                        <ChevronDown className="h-4 w-4" />
                                                    )}
                                                </div>
                                            </div>
                                        </button>

                                        {/* Accordion Preview Body */}
                                        {isExpanded && (
                                            <div className="p-3.5 pt-0 border-t border-border/50 bg-secondary/15 space-y-3 text-xs">
                                                <div className="pt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] bg-background/50 p-2.5 rounded-lg border border-border/40">
                                                    <div>
                                                        <span className="text-muted-foreground">Recipient: </span>
                                                        <span className="font-semibold text-foreground">
                                                            {log.recipient_email} {log.recipient_name ? `(${log.recipient_name})` : ''}
                                                        </span>
                                                    </div>
                                                    <div>
                                                        <span className="text-muted-foreground">Sent By: </span>
                                                        <span className="font-semibold text-foreground">
                                                            {log.sender?.name || 'HS Creations Staff'}
                                                        </span>
                                                    </div>
                                                </div>

                                                <div>
                                                    <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                                                        Email Content Preview
                                                    </span>
                                                    <div className="p-3 rounded-lg bg-background border border-border/60 text-[11px] font-mono text-muted-foreground whitespace-pre-line max-h-56 overflow-y-auto leading-relaxed select-text">
                                                        {log.body_content}
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })
                        ) : (
                            <p className="text-xs text-muted-foreground text-center py-6">
                                No client email communications logged yet.
                            </p>
                        )}
                    </div>

                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setSentEmailsModalOpen(false)}
                            className="rounded-xl text-xs"
                        >
                            Close
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
