import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Mail,
    Send,
    CheckCircle2,
    ShieldCheck,
    FileCheck2,
    MessageSquare,
    PenTool,
    Palette,
    Building2,
    UserCheck,
    Inbox,
    AlertCircle,
    ArrowRight,
    Sparkles,
    Check,
    FolderKanban,
    Plus,
    Ruler,
} from 'lucide-react';
import { Button } from '@/Components/ui/button';
import confetti from 'canvas-confetti';

export type DeliveryAnimationType =
    | 'stage_email'
    | 'quote_approve'
    | 'quote_feedback'
    | 'design_approve'
    | 'design_feedback'
    | 'quote_send'
    | 'lead_create'
    | 'lead_convert'
    | 'customer_inquiry'
    | 'measurement_complete';

interface DeliveryAnimationStateProps {
    type: DeliveryAnimationType;
    isSubmitting: boolean;
    isSuccess: boolean;
    recipientName?: string;
    recipientEmail?: string;
    customTitle?: string;
    successTitle?: string;
    successMessage?: string;
    onClose?: () => void;
    errorMessage?: string;
    onRetry?: () => void;
}

export function DeliveryAnimationState({
    type,
    isSubmitting,
    isSuccess,
    recipientName,
    recipientEmail,
    customTitle,
    successTitle,
    successMessage,
    onClose,
    errorMessage,
    onRetry,
}: DeliveryAnimationStateProps) {
    const [stepIndex, setStepIndex] = useState(0);

    // Dynamic progress messages during transmission
    const progressSteps: Record<DeliveryAnimationType, string[]> = {
        stage_email: [
            'Preparing stage notification payload...',
            'Connecting to secure mail transport...',
            'Transmitting work order update to customer...',
            'Awaiting recipient mailbox handshake...',
        ],
        quote_send: [
            'Generating itemized quotation documents...',
            'Connecting to customer email gateway...',
            'Dispatching secure review link & quotation...',
            'Confirming delivery receipt...',
        ],
        quote_approve: [
            'Verifying customer digital signature...',
            'Registering authorized approval timestamp...',
            'Advancing job order to production schedule...',
            'Notifying workshop fabrication team...',
        ],
        quote_feedback: [
            'Compiling customer questions & modification requests...',
            'Securing communication channel...',
            'Delivering revision notes to HS Creations desk...',
            'Alerting project estimator for review...',
        ],
        design_approve: [
            'Authorizing design mockup specifications...',
            'Applying official fabrication clearance stamp...',
            'Transferring design files to production queue...',
            'Notifying manufacturing workshop...',
        ],
        design_feedback: [
            'Packaging design adjustment instructions...',
            'Transmitting marked feedback to design studio...',
            'Alerting graphic design team...',
            'Queueing mockup revision cycle...',
        ],
        lead_create: [
            'Validating client details and site specifications...',
            'Processing and compressing attachment photos...',
            'Generating unique job identifier and tracking token...',
            'Registering lead in operations dispatch queue...',
        ],
        lead_convert: [
            'Converting lead into active production work order...',
            'Assigning production resources & scheduling duration...',
            'Establishing client live tracking credentials...',
            'Dispatching confirmation notice & live tracking access...',
        ],
        customer_inquiry: [
            'Packaging inquiry with job order reference...',
            'Establishing secure channel to operations desk...',
            'Delivering question to administration team...',
            'Updating job communication timeline records...',
        ],
        measurement_complete: [
            'Verifying site survey dimensions & compulsory photo records...',
            'Logging technician on-site labor hours & survey notes...',
            'Updating workflow stage to Measurement Completed...',
            'Notifying project management & drafting queue...',
        ],
    };

    const steps = progressSteps[type] || progressSteps.stage_email;

    useEffect(() => {
        if (!isSubmitting) {
            setStepIndex(0);
            return;
        }

        const interval = setInterval(() => {
            setStepIndex((prev) => (prev + 1) % steps.length);
        }, 1600);

        return () => clearInterval(interval);
    }, [isSubmitting, steps.length]);

    // Trigger celebratory confetti on success
    useEffect(() => {
        if (isSuccess) {
            try {
                confetti({
                    particleCount: 80,
                    spread: 70,
                    origin: { y: 0.6 },
                    colors: ['#22396F', '#FCF1D0', '#10B981', '#0EA5E9'],
                });
            } catch (e) {
                // Ignore if confetti context unavailable
            }
        }
    }, [isSuccess]);

    // Configuration for each workflow type
    const getConfig = () => {
        switch (type) {
            case 'stage_email':
                return {
                    primaryColor: 'text-[#22396F] dark:text-[#FCF1D0]',
                    accentBg: 'bg-[#22396F]',
                    defaultTitle: 'Sending Stage Update to Customer...',
                    defaultSuccessTitle: 'Stage Update Delivered Successfully!',
                    defaultSuccessMessage: recipientEmail
                        ? `Notification has been dispatched to ${recipientEmail}.`
                        : 'Customer notification dispatched successfully.',
                    icon: Mail,
                    destIcon: Inbox,
                    sourceLabel: 'HS Creations HQ',
                    destLabel: recipientName || 'Customer Inbox',
                };
            case 'quote_send':
                return {
                    primaryColor: 'text-[#22396F] dark:text-[#FCF1D0]',
                    accentBg: 'bg-[#22396F]',
                    defaultTitle: 'Sending Quotation to Customer...',
                    defaultSuccessTitle: 'Quotation Dispatched Successfully!',
                    defaultSuccessMessage: recipientEmail
                        ? `Official quote sent directly to ${recipientEmail}.`
                        : 'Official quotation sent to customer inbox.',
                    icon: Send,
                    destIcon: Inbox,
                    sourceLabel: 'Sales Desk',
                    destLabel: recipientName || 'Customer Inbox',
                };
            case 'quote_approve':
                return {
                    primaryColor: 'text-emerald-600 dark:text-emerald-400',
                    accentBg: 'bg-emerald-600',
                    defaultTitle: 'Authorizing Quotation Approval...',
                    defaultSuccessTitle: 'Quotation Officially Approved!',
                    defaultSuccessMessage:
                        'Your digital authorization has been logged. Job order transferred to production.',
                    icon: FileCheck2,
                    destIcon: ShieldCheck,
                    sourceLabel: recipientName || 'Customer Sign-off',
                    destLabel: 'Production Queue',
                };
            case 'quote_feedback':
                return {
                    primaryColor: 'text-amber-600 dark:text-amber-400',
                    accentBg: 'bg-amber-600',
                    defaultTitle: 'Transmitting Question & Revisions...',
                    defaultSuccessTitle: 'Feedback Delivered to Our Team!',
                    defaultSuccessMessage:
                        'Your question or change request has been received by HS Creations estimator.',
                    icon: MessageSquare,
                    destIcon: Building2,
                    sourceLabel: recipientName || 'Customer',
                    destLabel: 'HS Creations Desk',
                };
            case 'design_approve':
                return {
                    primaryColor: 'text-emerald-600 dark:text-emerald-400',
                    accentBg: 'bg-emerald-600',
                    defaultTitle: 'Approving Design Proof for Production...',
                    defaultSuccessTitle: 'Design Proof Approved!',
                    defaultSuccessMessage:
                        'Manufacturing clearance granted. Design moved to fabrication queue.',
                    icon: Palette,
                    destIcon: ShieldCheck,
                    sourceLabel: recipientName || 'Customer Sign-off',
                    destLabel: 'Fabrication Workshop',
                };
            case 'design_feedback':
                return {
                    primaryColor: 'text-purple-600 dark:text-purple-400',
                    accentBg: 'bg-purple-600',
                    defaultTitle: 'Sending Revision Notes to Design Team...',
                    defaultSuccessTitle: 'Revisions Delivered to Studio!',
                    defaultSuccessMessage:
                        'Our design team has received your notes and will revise the proofs shortly.',
                    icon: PenTool,
                    destIcon: Building2,
                    sourceLabel: recipientName || 'Customer',
                    destLabel: 'Design Studio',
                };
            case 'lead_create':
                return {
                    primaryColor: 'text-[#22396F] dark:text-[#FCF1D0]',
                    accentBg: 'bg-[#22396F]',
                    defaultTitle: 'Creating New Lead / Job Record...',
                    defaultSuccessTitle: 'Lead Created Successfully!',
                    defaultSuccessMessage: 'New lead recorded in the system and queued for team review.',
                    icon: Plus,
                    destIcon: FolderKanban,
                    sourceLabel: 'Lead Intake',
                    destLabel: 'Operations Queue',
                };
            case 'lead_convert':
                return {
                    primaryColor: 'text-emerald-600 dark:text-emerald-400',
                    accentBg: 'bg-emerald-600',
                    defaultTitle: 'Confirming & Converting Lead to Job...',
                    defaultSuccessTitle: 'Job Confirmed & Dispatched!',
                    defaultSuccessMessage: recipientEmail
                        ? `Work order activated and confirmation email sent to ${recipientEmail}.`
                        : 'Work order activated and transferred to production schedule.',
                    icon: CheckCircle2,
                    destIcon: Mail,
                    sourceLabel: 'Lead Qualification',
                    destLabel: recipientName ? `${recipientName} & Production` : 'Production Queue',
                };
            case 'customer_inquiry':
                return {
                    primaryColor: 'text-[#22396F] dark:text-[#FCF1D0]',
                    accentBg: 'bg-[#22396F]',
                    defaultTitle: 'Submitting Inquiry to Support Team...',
                    defaultSuccessTitle: 'Inquiry Successfully Sent!',
                    defaultSuccessMessage:
                        'Your question has been sent to our operations team and recorded on your job timeline. We will respond promptly.',
                    icon: MessageSquare,
                    destIcon: Building2,
                    sourceLabel: recipientName || 'Customer Question',
                    destLabel: 'HS Creations Desk',
                };
            case 'measurement_complete':
                return {
                    primaryColor: 'text-emerald-600 dark:text-emerald-400',
                    accentBg: 'bg-emerald-600',
                    defaultTitle: 'Finalizing On-Site Survey & Measurements...',
                    defaultSuccessTitle: 'Measurements Successfully Completed!',
                    defaultSuccessMessage: recipientEmail
                        ? `Survey verified, labor logged, and notification dispatched to ${recipientEmail}.`
                        : 'Survey verified, labor hours logged, and job progressed to Measurement Completed.',
                    icon: Ruler,
                    destIcon: CheckCircle2,
                    sourceLabel: recipientName || 'On-Site Specialist',
                    destLabel: 'Drafting & Review Desk',
                };
        }
    };

    const config = getConfig();
    const ActiveIcon = config.icon;
    const DestIcon = config.destIcon;

    return (
        <div className="py-6 px-4 sm:px-6 flex flex-col items-center justify-center text-center select-none">
            <AnimatePresence mode="wait">
                {/* 1. ERROR STATE */}
                {errorMessage && (
                    <motion.div
                        key="error-state"
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="w-full flex flex-col items-center space-y-4"
                    >
                        <div className="h-16 w-16 rounded-full bg-destructive/10 border-2 border-destructive flex items-center justify-center text-destructive">
                            <AlertCircle className="h-8 w-8" />
                        </div>
                        <div className="space-y-1">
                            <h3 className="text-base font-extrabold text-foreground">
                                Transmission Failed
                            </h3>
                            <p className="text-xs text-muted-foreground max-w-sm">
                                {errorMessage}
                            </p>
                        </div>
                        {onRetry && (
                            <Button
                                type="button"
                                onClick={onRetry}
                                className="bg-[#22396F] hover:bg-[#0D1C42] text-[#FCF1D0] font-bold text-xs rounded-xl h-9 px-4 gap-1.5"
                            >
                                Try Again
                            </Button>
                        )}
                    </motion.div>
                )}

                {/* 2. SUBMITTING / TRANSMITTING ANIMATION STATE */}
                {isSubmitting && !errorMessage && !isSuccess && (
                    <motion.div
                        key="submitting-state"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="w-full flex flex-col items-center space-y-6"
                    >
                        {/* Interactive Animation Track */}
                        <div className="w-full max-w-md bg-secondary/50 dark:bg-[#010736] border border-border/80 dark:border-[#22396F]/50 rounded-2xl p-5 relative overflow-hidden shadow-sm">
                            {/* Animated Highway Track */}
                            <div className="flex items-center justify-between relative z-10">
                                {/* Source Node */}
                                <div className="flex flex-col items-center gap-1.5">
                                    <div className="h-11 w-11 rounded-xl bg-[#0D1C42] text-[#FCF1D0] border border-[#22396F] flex items-center justify-center shadow-sm">
                                        <Building2 className="h-5 w-5" />
                                    </div>
                                    <span className="text-[10px] font-bold uppercase tracking-tight text-muted-foreground">
                                        {config.sourceLabel}
                                    </span>
                                </div>

                                {/* Connecting Transmission Track with Particles */}
                                <div className="flex-1 mx-3 sm:mx-6 relative h-10 flex items-center justify-center">
                                    {/* Static Track Line */}
                                    <div className="w-full h-1 bg-border/80 dark:bg-slate-700/60 rounded-full" />

                                    {/* Animated Signal Wave Pulse */}
                                    <motion.div
                                        className="absolute h-1 bg-[#22396F] dark:bg-[#FCF1D0] rounded-full"
                                        animate={{
                                            left: ['0%', '100%'],
                                            width: ['20px', '40px', '20px'],
                                            opacity: [0.2, 1, 0.2],
                                        }}
                                        transition={{
                                            repeat: Infinity,
                                            duration: 1.6,
                                            ease: 'easeInOut',
                                        }}
                                    />

                                    {/* Moving Flying Icon Vehicle */}
                                    <motion.div
                                        className="absolute z-20"
                                        animate={{
                                            left: ['10%', '85%', '10%'],
                                            y: [-4, 4, -4],
                                            rotate: [-6, 6, -6],
                                        }}
                                        transition={{
                                            repeat: Infinity,
                                            duration: 2.4,
                                            ease: 'easeInOut',
                                        }}
                                    >
                                        <div className="relative">
                                            {/* Pulsing Signal Halo */}
                                            <motion.div
                                                className="absolute -inset-2 rounded-full bg-[#22396F]/30 dark:bg-[#22396F]/50"
                                                animate={{
                                                    scale: [1, 1.6, 1],
                                                    opacity: [0.7, 0, 0.7],
                                                }}
                                                transition={{
                                                    repeat: Infinity,
                                                    duration: 1.2,
                                                }}
                                            />
                                            <div className="h-9 w-9 rounded-full bg-[#22396F] text-[#FCF1D0] flex items-center justify-center shadow-md border-2 border-white dark:border-[#0D1C42]">
                                                <ActiveIcon className="h-4 w-4" />
                                            </div>
                                        </div>
                                    </motion.div>
                                </div>

                                {/* Destination Node */}
                                <div className="flex flex-col items-center gap-1.5">
                                    <div className="h-11 w-11 rounded-xl bg-secondary dark:bg-[#0D1C42] text-foreground dark:text-[#FCF1D0] border border-border dark:border-[#22396F] flex items-center justify-center shadow-sm">
                                        <DestIcon className="h-5 w-5" />
                                    </div>
                                    <span className="text-[10px] font-bold uppercase tracking-tight text-muted-foreground truncate max-w-[90px]">
                                        {config.destLabel}
                                    </span>
                                </div>
                            </div>

                            {/* Signal Indicator Dots */}
                            <div className="mt-4 pt-3 border-t border-border/60 dark:border-[#22396F]/40 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                                <span className="inline-block h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
                                <span className="text-foreground font-bold">Transfer In Progress</span>
                                <span className="mx-1.5">&bull;</span>
                                <span>High-Priority Dispatch</span>
                            </div>
                        </div>

                        {/* Text Status & Cycling Steps */}
                        <div className="space-y-2 max-w-sm">
                            <h3 className="text-sm sm:text-base font-extrabold text-foreground">
                                {customTitle || config.defaultTitle}
                            </h3>
                            <div className="h-6 flex items-center justify-center overflow-hidden">
                                <AnimatePresence mode="wait">
                                    <motion.p
                                        key={stepIndex}
                                        initial={{ opacity: 0, y: 8 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -8 }}
                                        transition={{ duration: 0.25 }}
                                        className="text-xs font-medium text-muted-foreground"
                                    >
                                        {steps[stepIndex]}
                                    </motion.p>
                                </AnimatePresence>
                            </div>
                        </div>

                        {/* Step Progress Bar Dots */}
                        <div className="flex items-center gap-1.5">
                            {steps.map((_, i) => (
                                <motion.div
                                    key={i}
                                    className={`h-1.5 rounded-full transition-all duration-300 ${
                                        i === stepIndex
                                            ? 'w-6 bg-[#22396F] dark:bg-[#FCF1D0]'
                                            : 'w-1.5 bg-border dark:bg-slate-700'
                                    }`}
                                />
                            ))}
                        </div>
                    </motion.div>
                )}

                {/* 3. SUCCESS CELEBRATION STATE */}
                {isSuccess && !errorMessage && (
                    <motion.div
                        key="success-state"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ type: 'spring', stiffness: 350, damping: 25 }}
                        className="w-full flex flex-col items-center space-y-5"
                    >
                        {/* Stamp / Checkmark Pop */}
                        <div className="relative">
                            {/* Animated Particle Rings */}
                            <motion.div
                                className="absolute -inset-3 rounded-full bg-emerald-500/20"
                                initial={{ scale: 0.5, opacity: 0 }}
                                animate={{ scale: [1, 1.4, 1], opacity: [0.6, 0, 0] }}
                                transition={{ repeat: Infinity, duration: 2 }}
                            />

                            <motion.div
                                initial={{ scale: 0, rotate: -25 }}
                                animate={{ scale: 1, rotate: 0 }}
                                transition={{
                                    type: 'spring',
                                    stiffness: 400,
                                    damping: 20,
                                    delay: 0.1,
                                }}
                                className="h-16 w-16 sm:h-20 sm:w-20 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-lg border-4 border-white dark:border-[#0D1C42]"
                            >
                                <Check className="h-8 w-8 sm:h-10 sm:w-10 stroke-[3]" />
                            </motion.div>
                        </div>

                        <div className="space-y-1.5 max-w-sm">
                            <motion.h3
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.2 }}
                                className="text-base sm:text-lg font-black text-foreground tracking-tight"
                            >
                                {successTitle || config.defaultSuccessTitle}
                            </motion.h3>
                            <motion.p
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.25 }}
                                className="text-xs text-muted-foreground leading-relaxed"
                            >
                                {successMessage || config.defaultSuccessMessage}
                            </motion.p>
                        </div>

                        {/* Recipient Details Pill */}
                        {(recipientEmail || recipientName) && (
                            <motion.div
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.3 }}
                                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 text-xs font-semibold"
                            >
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                                <span>Delivered: {recipientEmail || recipientName}</span>
                            </motion.div>
                        )}

                        {onClose && (
                            <motion.div
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.35 }}
                                className="pt-2"
                            >
                                <Button
                                    type="button"
                                    onClick={onClose}
                                    className="bg-[#22396F] hover:bg-[#0D1C42] text-[#FCF1D0] font-bold text-xs rounded-xl h-9 px-6 gap-2 shadow-sm"
                                >
                                    <span>Continue</span>
                                    <ArrowRight className="h-3.5 w-3.5" />
                                </Button>
                            </motion.div>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
