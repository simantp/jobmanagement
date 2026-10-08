import React, { useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import { JobTicket, PageProps, WorkflowStage } from '@/types';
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
} from 'lucide-react';
import { formatDate } from '@/lib/utils';
import confetti from 'canvas-confetti';
import { hasPermission } from '@/lib/permissions';

interface WorkflowStageDropdownProps {
    job: JobTicket;
    workflowStages?: WorkflowStage[];
    className?: string;
    variant?: 'compact' | 'prominent';
}

export function WorkflowStageDropdown({
    job,
    workflowStages = [],
    className = '',
    variant = 'compact',
}: WorkflowStageDropdownProps) {
    const { auth } = usePage<PageProps>().props;
    const currentUser = auth.user;
    const canChangeStage = auth.user?.role === 'admin' || hasPermission(auth.user, 'workflow.change_stage');

    const [confirmModalOpen, setConfirmModalOpen] = useState(false);
    const [sentEmailsModalOpen, setSentEmailsModalOpen] = useState(false);
    const [pendingStage, setPendingStage] = useState<WorkflowStage | null>(null);
    const [transitionNotes, setTransitionNotes] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Email options
    const [sendEmail, setSendEmail] = useState(Boolean(job.client_email));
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

        return `${clientGreeting}\n\nWe are pleased to inform you that your work order #${job.job_number} ("${job.title}") has progressed to the following workflow stage:\n\nNew Status: ${targetStage.name}${stageDesc}${customNoteText}\n\nOur team is actively overseeing this phase. If you have any questions or require modifications, please do not hesitate to contact us.\n\nBest regards,\n${currentUser?.name || 'HS Creations Team'}\nHS Creations`;
    };

    const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        const stageId = parseInt(e.target.value, 10);
        if (!stageId || stageId === currentStage?.id) return;

        const targetStage = workflowStages.find((s) => s.id === stageId);
        if (targetStage) {
            setPendingStage(targetStage);
            setTransitionNotes('');
            setConfirmed(false);
            setSendEmail(Boolean(job.client_email));
            setRecipientEmail(job.client_email || '');
            setRecipientName(job.contact_person || job.client_name || '');
            setEmailSubject(`Update on Job #${job.job_number}: Now at ${targetStage.name} - HS Creations`);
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

    const handleCancel = () => {
        setConfirmModalOpen(false);
        setPendingStage(null);
        setTransitionNotes('');
        setConfirmed(false);
    };

    const handleConfirm = (e: React.FormEvent) => {
        e.preventDefault();
        if (!pendingStage || !confirmed) return;

        setIsSubmitting(true);
        router.patch(
            route('jobs.update-stage', job.id),
            {
                stage_id: pendingStage.id,
                notes: transitionNotes,
                confirmed: true,
                confirmed_by_name: currentUser?.name || 'Staff Member',
                send_email: sendEmail,
                recipient_email: sendEmail ? recipientEmail : null,
                recipient_name: sendEmail ? recipientName : null,
                email_subject: sendEmail ? emailSubject : null,
                email_body: sendEmail ? emailBody : null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setConfirmModalOpen(false);
                    setPendingStage(null);
                    setTransitionNotes('');
                    setConfirmed(false);
                    setIsSubmitting(false);

                    // Celebrate if reaching dispatch/install/completion
                    if (
                        pendingStage.slug.includes('install') ||
                        pendingStage.slug.includes('dispatch') ||
                        pendingStage.slug.includes('approved')
                    ) {
                        confetti({
                            particleCount: 50,
                            spread: 70,
                            origin: { y: 0.6 },
                        });
                    }
                },
                onError: () => {
                    setIsSubmitting(false);
                },
            }
        );
    };

    const stageEmailsCount = job.stage_emails?.length || 0;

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
                            {stageEmailsCount > 0 && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setSentEmailsModalOpen(true)}
                                    className="rounded-xl h-11 text-xs gap-1.5"
                                    title="View workflow status emails sent to client"
                                >
                                    <Mail className="h-4 w-4 text-primary" />
                                    <span>Sent Mail ({stageEmailsCount})</span>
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
            <Dialog open={confirmModalOpen} onOpenChange={(open) => !open && handleCancel()}>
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

                    {pendingStage && (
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
                                    disabled={isSubmitting || !confirmed}
                                    className="h-10 sm:h-9 gap-1.5 font-bold rounded-xl bg-[#22396F] hover:bg-[#0D1C42] text-[#FCF1D0] text-xs disabled:opacity-50"
                                >
                                    <CheckCircle2 className="h-4 w-4" />
                                    <span>
                                        {isSubmitting
                                            ? 'Updating & Sending...'
                                            : confirmed
                                            ? 'Confirm Stage Update'
                                            : 'Please Tick Box to Confirm'}
                                    </span>
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            {/* Sent Mail Logs Modal */}
            <Dialog open={sentEmailsModalOpen} onOpenChange={setSentEmailsModalOpen}>
                <DialogContent className="max-w-xl max-h-[80vh] overflow-y-auto p-5 sm:p-6 rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <History className="h-5 w-5 text-primary" />
                            <span>Workflow Status Sent Mail Logs (#{job.job_number})</span>
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Audit trail of status update emails dispatched to {job.client_name}.
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-3 pt-2">
                        {job.stage_emails && job.stage_emails.length > 0 ? (
                            job.stage_emails.map((log) => (
                                <div
                                    key={log.id}
                                    className="p-3.5 rounded-xl bg-card border border-border/70 space-y-2 text-xs"
                                >
                                    <div className="flex items-center justify-between pb-1 border-b border-border/50">
                                        <div className="flex items-center gap-2">
                                            <span className="font-bold text-foreground">
                                                Sent to: {log.recipient_email}
                                            </span>
                                            {log.recipient_name && (
                                                <span className="text-muted-foreground">({log.recipient_name})</span>
                                            )}
                                        </div>
                                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold uppercase">
                                            {log.status}
                                        </span>
                                    </div>
                                    <p className="font-semibold text-foreground">
                                        Subject: {log.subject}
                                    </p>
                                    <div className="p-2.5 rounded-lg bg-secondary/30 text-[11px] font-mono text-muted-foreground whitespace-pre-line max-h-36 overflow-y-auto">
                                        {log.body_content}
                                    </div>
                                    <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1">
                                        <span>Sent at: {formatDate(log.sent_at)}</span>
                                        {log.sender && <span>Confirmed by: {log.sender.name}</span>}
                                    </div>
                                </div>
                            ))
                        ) : (
                            <p className="text-xs text-muted-foreground text-center py-4">
                                No status update emails logged yet.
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
