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
    CheckCircle2,
    Mail,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { DeliveryAnimationState } from '@/Components/DeliveryAnimationState';

interface WorkflowStageTrackerProps {
    job: JobTicket;
    workflowStages?: WorkflowStage[];
    compact?: boolean;
}

export function WorkflowStageTracker({
    job,
    workflowStages = [],
    compact = false,
}: WorkflowStageTrackerProps) {
    const { auth } = usePage<PageProps>().props;
    const currentUser = auth.user;

    const [changeModalOpen, setChangeModalOpen] = useState(false);
    const [selectedStage, setSelectedStage] = useState<WorkflowStage | null>(null);
    const [transitionNotes, setTransitionNotes] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submissionSuccess, setSubmissionSuccess] = useState(false);
    const [submissionError, setSubmissionError] = useState<string | null>(null);

    // Email options (Default unchecked per user requirement)
    const [sendEmail, setSendEmail] = useState(false);
    const [recipientEmail, setRecipientEmail] = useState(job.client_email || '');
    const [recipientName, setRecipientName] = useState(job.contact_person || job.client_name || '');
    const [emailSubject, setEmailSubject] = useState('');
    const [emailBody, setEmailBody] = useState('');

    // Authentication tick
    const [confirmed, setConfirmed] = useState(false);

    if (!workflowStages || workflowStages.length === 0) {
        return null;
    }

    const currentStageId = job.current_stage_id || job.current_stage?.id;
    const currentStage =
        job.current_stage ||
        workflowStages.find((s) => s.id === currentStageId) ||
        workflowStages[0];

    const currentStageIndex = workflowStages.findIndex(
        (s) => s.id === (currentStage?.id ?? 0)
    );

    const generateEmailBody = (targetStage: WorkflowStage, notes: string) => {
        const clientGreeting = job.client_name ? `Dear ${job.client_name},` : 'Dear Valued Customer,';
        const stageDesc = targetStage.description ? `\nStage Details: ${targetStage.description}` : '';
        const customNoteText = notes ? `\n\nNotes from our team: ${notes}` : '';

        return `${clientGreeting}\n\nWe are pleased to inform you that your work order #${job.job_number} ("${job.title}") has progressed to the following workflow stage:\n\nNew Status: ${targetStage.name}${stageDesc}${customNoteText}\n\nOur team is actively overseeing this phase. If you have any questions or require modifications, please do not hesitate to contact us.\n\nBest regards,\n${currentUser?.name || 'HS Creations Team'}\nHS Creations`;
    };

    const handleSelectTargetStage = (stage: WorkflowStage) => {
        setSelectedStage(stage);
        setTransitionNotes('');
        setConfirmed(false);
        setSendEmail(false);
        setRecipientEmail(job.client_email || '');
        setRecipientName(job.contact_person || job.client_name || '');
        setEmailSubject(`Update on Job #${job.job_number}: Now at ${stage.name} - HS Creations`);
        setEmailBody(generateEmailBody(stage, ''));
        setChangeModalOpen(true);
    };

    const handleNotesChange = (notes: string) => {
        setTransitionNotes(notes);
        if (selectedStage) {
            setEmailBody(generateEmailBody(selectedStage, notes));
        }
    };

    const handleCloseChangeModal = () => {
        setChangeModalOpen(false);
        setSelectedStage(null);
        setTransitionNotes('');
        setConfirmed(false);
        setIsSubmitting(false);
        setSubmissionSuccess(false);
        setSubmissionError(null);
    };

    const handleConfirmStageChange = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedStage || !confirmed) return;

        setIsSubmitting(true);
        setSubmissionSuccess(false);
        setSubmissionError(null);

        router.patch(
            route('jobs.update-stage', job.id),
            {
                stage_id: selectedStage.id,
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
                    setIsSubmitting(false);
                    setSubmissionSuccess(true);

                    // Celebrate if reaching dispatch/install/completion
                    if (
                        selectedStage.slug.includes('install') ||
                        selectedStage.slug.includes('dispatch') ||
                        selectedStage.slug.includes('approved')
                    ) {
                        confetti({
                            particleCount: 70,
                            spread: 70,
                            origin: { y: 0.6 },
                        });
                    }

                    setTimeout(() => {
                        handleCloseChangeModal();
                    }, 2200);
                },
                onError: (errors) => {
                    setIsSubmitting(false);
                    const firstErr = Object.values(errors)[0];
                    setSubmissionError(typeof firstErr === 'string' ? firstErr : 'Failed to update workflow stage.');
                },
            }
        );
    };

    return (
        <div className="w-full">
            {/* Stage Selector Grid */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground mb-3">
                <span className="font-semibold text-foreground/80 flex items-center gap-1.5">
                    <Sliders className="h-3.5 w-3.5 text-primary" />
                    All {workflowStages.length} Workflow Stages
                </span>
                <span className="text-[11px] bg-secondary/80 px-2 py-0.5 rounded-md font-mono">
                    Stage {currentStageIndex >= 0 ? currentStageIndex + 1 : 1} of {workflowStages.length}
                </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-2.5">
                {workflowStages.map((stage, idx) => {
                    const isCurrent = stage.id === currentStage?.id;
                    const isPast = currentStageIndex > idx;

                    return (
                        <button
                            key={stage.id}
                            type="button"
                            onClick={() => handleSelectTargetStage(stage)}
                            className={`group relative text-left p-2.5 rounded-xl border text-xs transition-all duration-200 flex flex-col justify-between min-h-[68px] ${
                                isCurrent
                                    ? 'border-transparent text-white shadow-lg ring-2 ring-offset-2 ring-primary scale-[1.02] z-10'
                                    : isPast
                                    ? 'border-border/70 bg-accent/25 hover:bg-accent/50 text-foreground/90 hover:border-primary/40'
                                    : 'border-border/50 bg-card hover:bg-accent/30 text-muted-foreground hover:text-foreground hover:border-border'
                            }`}
                            style={
                                isCurrent
                                    ? { backgroundColor: stage.color || '#EA580C' }
                                    : {}
                            }
                            title={`Click to set stage to: ${stage.name}`}
                        >
                            <div className="flex items-center justify-between w-full mb-1">
                                <div className="flex items-center gap-1.5">
                                    <span
                                        className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded ${
                                            isCurrent
                                                ? 'bg-white/25 text-white'
                                                : 'bg-muted text-muted-foreground'
                                        }`}
                                    >
                                        #{idx + 1}
                                    </span>
                                    {!isCurrent && (
                                        <span
                                            className="h-2 w-2 rounded-full shrink-0"
                                            style={{ backgroundColor: stage.color || '#EA580C' }}
                                        />
                                    )}
                                </div>

                                {isCurrent ? (
                                    <span className="text-[9px] uppercase font-black tracking-wider px-1.5 py-0.5 rounded bg-white text-black font-mono">
                                        Active
                                    </span>
                                ) : isPast ? (
                                    <CheckCircle2 className="h-3 w-3 text-emerald-500 shrink-0" />
                                ) : null}
                            </div>

                            <span className="font-bold line-clamp-2 leading-tight">
                                {stage.name}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Stage Change Confirmation Modal */}
            <Dialog open={changeModalOpen} onOpenChange={(open) => { if (!open && !isSubmitting) handleCloseChangeModal(); }}>
                <DialogContent className="sm:max-w-xl md:max-w-2xl w-[95vw] max-h-[90vh] overflow-y-auto p-5 sm:p-7 rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-lg font-bold">
                            <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                                <Sliders className="h-4 w-4" />
                            </div>
                            Update Workflow Stage
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Move job <strong className="text-foreground">{job.job_number}</strong> to {selectedStage?.name}.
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
                            successMessage={sendEmail ? `Update email has been securely delivered to ${recipientEmail}.` : `Job #${job.job_number} has advanced to ${selectedStage?.name}.`}
                            errorMessage={submissionError || undefined}
                            onRetry={() => setSubmissionError(null)}
                            onClose={() => handleCloseChangeModal()}
                        />
                    ) : selectedStage ? (
                        <form onSubmit={handleConfirmStageChange} className="space-y-4 py-2">
                            {/* Target Stage Summary */}
                            <div className="p-3 rounded-xl bg-accent/40 border border-border/80 flex items-center justify-between text-xs">
                                <div>
                                    <span className="text-muted-foreground block text-[10px] uppercase font-bold">
                                        Selected Target Stage
                                    </span>
                                    <span className="font-bold text-foreground text-sm">
                                        {selectedStage.name}
                                    </span>
                                </div>
                                <div
                                    className="h-3.5 w-3.5 rounded-full"
                                    style={{ backgroundColor: selectedStage.color || '#EA580C' }}
                                />
                            </div>

                            {/* Optional transition note */}
                            <div>
                                <Label htmlFor="tracker_stage_note" className="text-xs font-semibold">
                                    Transition Reason / Note (Optional)
                                </Label>
                                <Textarea
                                    id="tracker_stage_note"
                                    rows={2}
                                    placeholder="e.g. Dimensions confirmed on-site, Skipped measurement, Re-sending 2nd design revision..."
                                    value={transitionNotes}
                                    onChange={(e) => handleNotesChange(e.target.value)}
                                    className="mt-1 text-xs rounded-xl"
                                />
                            </div>

                            {/* Email Client Notification Section */}
                            <div className="p-3.5 rounded-2xl bg-secondary/40 border border-border/80 space-y-3">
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
                                    <div className="space-y-2.5 pt-2 border-t border-border/60">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                            <div>
                                                <Label htmlFor="tracker_recipient_email" className="text-[11px]">
                                                    Client Email Address
                                                </Label>
                                                <Input
                                                    id="tracker_recipient_email"
                                                    type="email"
                                                    required={sendEmail}
                                                    value={recipientEmail}
                                                    onChange={(e) => setRecipientEmail(e.target.value)}
                                                    className="h-8 text-xs rounded-lg mt-1"
                                                />
                                            </div>
                                            <div>
                                                <Label htmlFor="tracker_recipient_name" className="text-[11px]">
                                                    Recipient Name
                                                </Label>
                                                <Input
                                                    id="tracker_recipient_name"
                                                    value={recipientName}
                                                    onChange={(e) => setRecipientName(e.target.value)}
                                                    className="h-8 text-xs rounded-lg mt-1"
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <Label htmlFor="tracker_email_subject" className="text-[11px]">
                                                Email Subject Line
                                            </Label>
                                            <Input
                                                id="tracker_email_subject"
                                                required={sendEmail}
                                                value={emailSubject}
                                                onChange={(e) => setEmailSubject(e.target.value)}
                                                className="h-8 text-xs rounded-lg mt-1"
                                            />
                                        </div>

                                        <div>
                                            <Label htmlFor="tracker_email_body" className="text-[11px]">
                                                Email Message Content (Editable)
                                            </Label>
                                            <Textarea
                                                id="tracker_email_body"
                                                required={sendEmail}
                                                rows={4}
                                                value={emailBody}
                                                onChange={(e) => setEmailBody(e.target.value)}
                                                className="text-xs font-mono rounded-lg leading-relaxed mt-1"
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* User Authentication & Confirmation Tick */}
                            <div className="p-3 rounded-2xl bg-primary/10 border-2 border-primary/30 flex items-start gap-3">
                                <input
                                    type="checkbox"
                                    id="tracker_confirm_user_auth_tick"
                                    required
                                    checked={confirmed}
                                    onChange={(e) => setConfirmed(e.target.checked)}
                                    className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-primary cursor-pointer"
                                />
                                <label
                                    htmlFor="tracker_confirm_user_auth_tick"
                                    className="text-xs text-foreground cursor-pointer font-medium leading-snug select-none"
                                >
                                    I, <strong className="font-extrabold text-primary">{currentUser?.name || 'Staff Specialist'}</strong>, authenticate and confirm this workflow status update for job <strong>#{job.job_number}</strong>.
                                </label>
                            </div>

                            <DialogFooter className="pt-2 flex flex-col-reverse sm:flex-row gap-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setChangeModalOpen(false)}
                                    disabled={isSubmitting}
                                    className="rounded-xl text-xs"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={isSubmitting || !confirmed}
                                    className="rounded-xl bg-[#22396F] hover:bg-[#0D1C42] text-[#FCF1D0] font-bold text-xs"
                                >
                                    {isSubmitting ? 'Updating...' : 'Confirm Stage Move'}
                                </Button>
                            </DialogFooter>
                        </form>
                    ) : null}
                </DialogContent>
            </Dialog>
        </div>
    );
}
