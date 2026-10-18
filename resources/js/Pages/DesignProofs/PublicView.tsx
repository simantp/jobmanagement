import React, { useState } from 'react';
import { Head, useForm } from '@inertiajs/react';
import { JobDesignProof, JobTicket } from '@/types';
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
    CheckCircle2,
    Clock,
    AlertCircle,
    Printer,
    FileText,
    MessageSquare,
    Check,
    Send,
    MapPin,
    Calendar,
    Download,
    ExternalLink,
    Maximize2,
    Eye,
    ShieldCheck,
    Layers,
    UserCheck,
    Loader2,
} from 'lucide-react';
import { formatDate, formatDateTime } from '@/lib/utils';
import confetti from 'canvas-confetti';
import { DeliveryAnimationState } from '@/Components/DeliveryAnimationState';
import { ThemeToggle } from '@/Components/ThemeToggle';

interface PublicViewProps {
    proof?: JobDesignProof;
    job?: JobTicket;
    flash?: {
        success?: string;
        error?: string;
    };
}

export default function PublicView({ proof, job, flash }: PublicViewProps) {
    const [approveModalOpen, setApproveModalOpen] = useState(false);
    const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
    const [approveSuccess, setApproveSuccess] = useState(false);
    const [feedbackSuccess, setFeedbackSuccess] = useState(false);
    const [lightboxImage, setLightboxImage] = useState<string | null>(null);

    // Form for client approval
    const approveForm = useForm({
        name: job?.contact_person || job?.client_name || '',
        email: job?.client_email || '',
        notes: '',
        accept_terms: false,
    });

    // Form for client feedback / change request
    const feedbackForm = useForm({
        name: job?.contact_person || job?.client_name || '',
        email: job?.client_email || '',
        feedback: '',
    });

    // Guard against delayed prop resolution or undefined initial mount
    if (!proof || !job) {
        return (
            <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 text-foreground flex items-center justify-center p-6">
                <div className="max-w-md w-full bg-card rounded-2xl border border-border/80 p-6 text-center space-y-4 shadow-sm">
                    <Loader2 className="h-8 w-8 animate-spin text-[#22396F] dark:text-[#FCF1D0] mx-auto" />
                    <h2 className="text-lg font-bold text-foreground">Loading Design Proof...</h2>
                    <p className="text-sm text-muted-foreground">
                        Please wait while we connect and retrieve the latest proof details.
                    </p>
                </div>
            </div>
        );
    }

    const handleApprove = (e: React.FormEvent) => {
        e.preventDefault();
        if (!proof?.public_token) return;
        setApproveSuccess(false);
        approveForm.post(route('design-proofs.public.approve', proof.public_token), {
            preserveScroll: true,
            onSuccess: () => {
                setApproveSuccess(true);
                setTimeout(() => {
                    setApproveModalOpen(false);
                    setApproveSuccess(false);
                }, 2200);
            },
        });
    };

    const handleFeedback = (e: React.FormEvent) => {
        e.preventDefault();
        if (!proof?.public_token) return;
        setFeedbackSuccess(false);
        feedbackForm.post(route('design-proofs.public.changes', proof.public_token), {
            preserveScroll: true,
            onSuccess: () => {
                setFeedbackSuccess(true);
                feedbackForm.reset('feedback');
                setTimeout(() => {
                    setFeedbackModalOpen(false);
                    setFeedbackSuccess(false);
                }, 2200);
            },
        });
    };

    const handlePrint = () => {
        window.print();
    };

    const isApproved = proof.status === 'approved';
    const isChangesRequested = proof.status === 'changes_requested';
    const isPending = proof.status === 'pending';

    const files = proof.files || [];
    const imageFiles = files.filter((f) => f.is_image || f.file_type?.startsWith('image/'));
    const docFiles = files.filter((f) => !f.is_image && !f.file_type?.startsWith('image/'));

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 text-foreground py-8 px-4 sm:px-6 lg:px-8 print:p-0 print:bg-white print:text-black">
            <Head title={`Design Proof #${proof.proof_number} - ${job.client_name} | HS Creations`} />

            <div className="max-w-5xl mx-auto space-y-6">
                {/* Print & Action Controls (Hidden on print) */}
                <div className="flex flex-wrap items-center justify-between gap-3 print:hidden bg-card border border-border/80 p-3.5 sm:p-4 rounded-2xl shadow-sm">
                    <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm tracking-tight">
                            <span className="text-[#22396F] dark:text-[#FCF1D0]">HS </span>
                            <span className="text-[#010736] dark:text-[#22396F]">Creations</span>
                        </span>
                        <span className="text-muted-foreground text-xs">&bull; Customer Design Review Portal</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <ThemeToggle />
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handlePrint}
                            className="rounded-xl text-xs h-8 gap-1.5"
                        >
                            <Printer className="h-3.5 w-3.5" />
                            <span>Print / Save PDF</span>
                        </Button>

                        {!isApproved && (
                            <>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setFeedbackModalOpen(true)}
                                    className="rounded-xl text-xs h-8 gap-1.5"
                                >
                                    <MessageSquare className="h-3.5 w-3.5 text-amber-500" />
                                    <span>Ask Question / Request Changes</span>
                                </Button>

                                <Button
                                    size="sm"
                                    onClick={() => setApproveModalOpen(true)}
                                    className="rounded-xl bg-[#22396F] hover:bg-[#0D1C42] text-[#FCF1D0] font-bold text-xs h-8 gap-1.5 shadow-md"
                                >
                                    <Check className="h-4 w-4" />
                                    <span>Approve Design</span>
                                </Button>
                            </>
                        )}
                    </div>
                </div>

                {/* Success Banner */}
                {flash?.success && (
                    <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 flex items-center gap-3 text-xs sm:text-sm font-medium shadow-sm print:hidden">
                        <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                        <span>{flash.success}</span>
                    </div>
                )}

                {/* Status Banners */}
                {isApproved && (
                    <div className="p-4 sm:p-5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
                        <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                <CheckCircle2 className="h-6 w-6" />
                            </div>
                            <div>
                                <h3 className="font-bold text-sm sm:text-base text-foreground">
                                    Design Proof Officially Approved
                                </h3>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                    Approved by <strong>{proof.approved_by_name || 'Customer'}</strong> on {formatDateTime(proof.approved_at || proof.updated_at)}.
                                    {proof.client_notes && ` Note: "${proof.client_notes}"`}
                                </p>
                            </div>
                        </div>
                        <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-600 text-white shrink-0 self-start sm:self-auto">
                            Approved for Production
                        </span>
                    </div>
                )}

                {isChangesRequested && (
                    <div className="p-4 sm:p-5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 flex items-start gap-3 shadow-sm">
                        <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                            <h3 className="font-bold text-xs sm:text-sm text-foreground">
                                Revisions / Adjustments Requested by Client
                            </h3>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                Our design desk is currently revising the proofs per your feedback: &ldquo;{proof.client_notes}&rdquo;. You will receive an updated proof shortly.
                            </p>
                        </div>
                    </div>
                )}

                {/* Main Design Proof Document Card */}
                <div className="bg-card border border-border/80 rounded-2xl shadow-sm overflow-hidden">
                    {/* Header Banner */}
                    <div className="p-6 sm:p-8 bg-[#010736] text-[#FCF1D0]">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="text-[11px] font-extrabold uppercase tracking-widest text-[#FCF1D0]/70">
                                        HS CREATIONS &bull; SIGNAGE DESIGN DESK
                                    </span>
                                </div>
                                <h1 className="text-xl sm:text-2xl font-black mt-1 text-[#FCF1D0]">
                                    {proof.title || `Design Proof #${proof.proof_number}`}
                                </h1>
                                <p className="text-xs text-[#FCF1D0]/80 mt-1">
                                    Job Reference: <strong className="text-[#FCF1D0]">{job.job_number}</strong> &bull; {job.title}
                                </p>
                            </div>

                            <div className="flex flex-col sm:items-end gap-1.5 shrink-0">
                                <span className="text-[11px] font-bold text-[#FCF1D0]/70 uppercase">
                                    Proof Number
                                </span>
                                <span className="font-mono text-sm sm:text-base font-bold bg-[#0D1C42] border border-[#22396F] px-3 py-1 rounded-lg text-[#FCF1D0]">
                                    {proof.proof_number}
                                </span>
                                <span className="text-[11px] text-[#FCF1D0]/80">
                                    Version {proof.version} &bull; {formatDate(proof.created_at)}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Metadata Details Row */}
                    <div className="p-5 sm:p-6 border-b border-border/80 bg-secondary/15 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                        <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                                Client / Company
                            </span>
                            <span className="font-bold text-foreground text-sm block">
                                {job.client_name}
                            </span>
                            {job.contact_person && (
                                <span className="text-muted-foreground block">
                                    Attn: {job.contact_person}
                                </span>
                            )}
                            {job.client_email && (
                                <span className="text-muted-foreground block">
                                    {job.client_email}
                                </span>
                            )}
                        </div>

                        <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                                Order Scope &amp; Site
                            </span>
                            {job.service_type && (
                                <span className="font-bold text-foreground block">
                                    {job.service_type}
                                </span>
                            )}
                            {job.location && (
                                <span className="text-muted-foreground flex items-center gap-1 mt-0.5">
                                    <MapPin className="h-3 w-3 text-primary shrink-0" />
                                    <span>{job.location}</span>
                                </span>
                            )}
                            <span className="text-muted-foreground block mt-0.5">
                                Current Stage: <strong>{job.current_stage?.name || 'In Production'}</strong>
                            </span>
                        </div>

                        <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                                Approval Status
                            </span>
                            <div className="mt-0.5">
                                {isApproved && (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        <span>Approved for Production</span>
                                    </span>
                                )}
                                {isChangesRequested && (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 border border-amber-500/20">
                                        <AlertCircle className="h-3.5 w-3.5" />
                                        <span>Changes Requested</span>
                                    </span>
                                )}
                                {isPending && (
                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-500/10 text-blue-600 border border-blue-500/20">
                                        <Clock className="h-3.5 w-3.5" />
                                        <span>Awaiting Your Review</span>
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Staff Notes if any */}
                    {proof.notes && (
                        <div className="p-5 sm:p-6 border-b border-border/80 bg-card">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block mb-1">
                                Design Desk Notes &amp; Specifications
                            </span>
                            <div className="p-3.5 rounded-xl bg-secondary/30 border border-border/70 text-xs font-mono text-muted-foreground whitespace-pre-line leading-relaxed">
                                {proof.notes}
                            </div>
                        </div>
                    )}

                    {/* Design Proof Files Gallery */}
                    <div className="p-5 sm:p-8 space-y-6">
                        <div className="flex items-center justify-between">
                            <div>
                                <h2 className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                                    <Layers className="h-5 w-5 text-primary" />
                                    <span>Design Proof Files ({files.length})</span>
                                </h2>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                    Inspect the visual mockup proofs below. Click any image to view full screen.
                                </p>
                            </div>
                        </div>

                        {files.length === 0 ? (
                            <div className="p-10 rounded-2xl border-2 border-dashed border-border/80 text-center space-y-2">
                                <FileText className="h-10 w-10 text-muted-foreground mx-auto" />
                                <p className="text-xs font-semibold text-foreground">
                                    No file attachments uploaded for this proof.
                                </p>
                                <p className="text-[11px] text-muted-foreground">
                                    Please refer to the specifications and notes above.
                                </p>
                            </div>
                        ) : (
                            <div className="space-y-6">
                                {/* Visual Image Proofs */}
                                {imageFiles.length > 0 && (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                        {imageFiles.map((file) => (
                                            <div
                                                key={file.id}
                                                className="group rounded-2xl border border-border/80 bg-background overflow-hidden shadow-xs hover:border-primary/50 transition-all flex flex-col"
                                            >
                                                {/* Image Preview Area */}
                                                <div
                                                    className="relative aspect-16/10 bg-slate-900/10 dark:bg-black/40 overflow-hidden flex items-center justify-center cursor-pointer"
                                                    onClick={() => setLightboxImage(file.file_url)}
                                                >
                                                    <img
                                                        src={file.file_url}
                                                        alt={file.file_name}
                                                        className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-102"
                                                        loading="lazy"
                                                    />
                                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 text-white">
                                                        <Maximize2 className="h-6 w-6" />
                                                        <span className="text-xs font-bold">Click to Expand</span>
                                                    </div>
                                                </div>

                                                {/* File Details Bar */}
                                                <div className="p-3.5 flex items-center justify-between gap-3 border-t border-border/70 bg-card">
                                                    <div className="min-w-0 flex-1">
                                                        <p className="text-xs font-bold text-foreground truncate">
                                                            {file.file_name}
                                                        </p>
                                                        <span className="text-[10px] text-muted-foreground">
                                                            {(((file.file_size || 0)) / (1024 * 1024)).toFixed(2)} MB &bull; High Resolution
                                                        </span>
                                                    </div>

                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            asChild
                                                            className="h-8 text-xs rounded-lg gap-1"
                                                        >
                                                            <a href={file.file_url} target="_blank" rel="noopener noreferrer">
                                                                <ExternalLink className="h-3.5 w-3.5" />
                                                                <span>Open</span>
                                                            </a>
                                                        </Button>

                                                        <Button
                                                            size="sm"
                                                            asChild
                                                            className="h-8 text-xs rounded-lg gap-1 bg-[#22396F] text-[#FCF1D0] hover:bg-[#0D1C42]"
                                                        >
                                                            <a
                                                                href={proof?.public_token ? route('design-proofs.public.download', [proof.public_token, file.id]) : file.file_url}
                                                                download={file.file_name}
                                                            >
                                                                <Download className="h-3.5 w-3.5" />
                                                                <span>Download</span>
                                                            </a>
                                                        </Button>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* PDF & Document Attachments */}
                                {docFiles.length > 0 && (
                                    <div className="space-y-3">
                                        <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                            Document &amp; Vector Specifications ({docFiles.length})
                                        </h3>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            {docFiles.map((file) => (
                                                <div
                                                    key={file.id}
                                                    className="p-3.5 rounded-xl border border-border/80 bg-background flex items-center justify-between gap-3"
                                                >
                                                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                                        <div className="h-9 w-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                                            <FileText className="h-5 w-5" />
                                                        </div>
                                                        <div className="min-w-0 flex-1">
                                                            <p className="text-xs font-bold text-foreground truncate">
                                                                {file.file_name}
                                                            </p>
                                                            <span className="text-[10px] text-muted-foreground">
                                                                {(((file.file_size || 0)) / (1024 * 1024)).toFixed(2)} MB &bull; {file.file_type || 'Document'}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-1.5 shrink-0">
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            asChild
                                                            className="h-8 text-xs rounded-lg gap-1"
                                                        >
                                                            <a href={file.file_url} target="_blank" rel="noopener noreferrer">
                                                                <Eye className="h-3.5 w-3.5" />
                                                                <span>View</span>
                                                            </a>
                                                        </Button>

                                                        <Button
                                                            size="sm"
                                                            asChild
                                                            className="h-8 text-xs rounded-lg gap-1 bg-[#22396F] text-[#FCF1D0] hover:bg-[#0D1C42]"
                                                        >
                                                            <a
                                                                href={proof?.public_token ? route('design-proofs.public.download', [proof.public_token, file.id]) : file.file_url}
                                                                download={file.file_name}
                                                            >
                                                                <Download className="h-3.5 w-3.5" />
                                                                <span>Download</span>
                                                            </a>
                                                        </Button>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Bottom Action Footer for Client */}
                    {!isApproved && (
                        <div className="p-6 sm:p-8 bg-secondary/20 border-t border-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                                <h3 className="text-sm font-bold text-foreground">
                                    Next Step: Approve or Request Changes
                                </h3>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                    Once approved, your work order will move directly to production &amp; fabrication.
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2.5">
                                <Button
                                    variant="outline"
                                    onClick={() => setFeedbackModalOpen(true)}
                                    className="rounded-xl text-xs h-10 gap-1.5"
                                >
                                    <MessageSquare className="h-4 w-4 text-amber-500" />
                                    <span>Request Revisions</span>
                                </Button>

                                <Button
                                    onClick={() => setApproveModalOpen(true)}
                                    className="rounded-xl bg-[#22396F] hover:bg-[#0D1C42] text-[#FCF1D0] font-bold text-xs h-10 px-5 gap-1.5 shadow-md"
                                >
                                    <Check className="h-4 w-4" />
                                    <span>Confirm &amp; Approve Design</span>
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Lightbox Modal */}
            {lightboxImage && (
                <div
                    className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xs flex items-center justify-center p-4"
                    onClick={() => setLightboxImage(null)}
                >
                    <div className="relative max-w-5xl max-h-[90vh] w-full flex items-center justify-center">
                        <img
                            src={lightboxImage}
                            alt="Design Proof Fullscreen"
                            className="max-w-full max-h-[85vh] object-contain rounded-xl shadow-2xl"
                        />
                        <button
                            type="button"
                            onClick={() => setLightboxImage(null)}
                            className="absolute top-2 right-2 bg-white/20 hover:bg-white/40 text-white rounded-full p-2 transition-colors cursor-pointer"
                        >
                            <span className="sr-only">Close</span>
                            &times;
                        </button>
                    </div>
                </div>
            )}

            {/* MODAL 1: Client Approval Dialog */}
            <Dialog open={approveModalOpen} onOpenChange={(open) => { if (!open && !approveForm.processing) setApproveModalOpen(false); }}>
                <DialogContent className="max-w-md p-6 rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <ShieldCheck className="h-5 w-5 text-emerald-600" />
                            <span>Approve Design Proof</span>
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Confirm that you approve Proof #{proof.proof_number} for production and fabrication.
                        </DialogDescription>
                    </DialogHeader>

                    {approveForm.processing || approveSuccess ? (
                        <DeliveryAnimationState
                            type="design_approve"
                            isSubmitting={approveForm.processing}
                            isSuccess={approveSuccess}
                            recipientName={approveForm.data.name || 'Customer'}
                            customTitle={`Authorizing Design Proof #${proof.proof_number}...`}
                            successTitle="Design Proof Approved!"
                            successMessage="Manufacturing clearance granted. Specifications have been transferred to HS Creations fabrication workshop."
                            onClose={() => setApproveModalOpen(false)}
                        />
                    ) : (
                        <form onSubmit={handleApprove} className="space-y-4 pt-2">
                            <div>
                                <Label htmlFor="approver_name" className="text-xs">
                                    Your Full Name *
                                </Label>
                                <Input
                                    id="approver_name"
                                    required
                                    value={approveForm.data.name}
                                    onChange={(e) => approveForm.setData('name', e.target.value)}
                                    placeholder="e.g. Jane Doe"
                                    className="h-9 text-xs rounded-lg mt-1"
                                />
                            </div>

                            <div>
                                <Label htmlFor="approver_email" className="text-xs">
                                    Confirmation Email (Optional)
                                </Label>
                                <Input
                                    id="approver_email"
                                    type="email"
                                    value={approveForm.data.email}
                                    onChange={(e) => approveForm.setData('email', e.target.value)}
                                    placeholder="client@company.com"
                                    className="h-9 text-xs rounded-lg mt-1"
                                />
                            </div>

                            <div>
                                <Label htmlFor="approval_notes" className="text-xs">
                                    Notes / Sign-Off Comments (Optional)
                                </Label>
                                <Textarea
                                    id="approval_notes"
                                    rows={2}
                                    value={approveForm.data.notes}
                                    onChange={(e) => approveForm.setData('notes', e.target.value)}
                                    placeholder="e.g. Approved with satin finish; proceed as per mockup."
                                    className="text-xs rounded-lg resize-none mt-1"
                                />
                            </div>

                            <div className="p-3 rounded-xl bg-accent/40 border border-border/80">
                                <label className="flex items-start gap-2.5 cursor-pointer text-xs">
                                    <input
                                        type="checkbox"
                                        required
                                        checked={approveForm.data.accept_terms}
                                        onChange={(e) => approveForm.setData('accept_terms', e.target.checked)}
                                        className="mt-0.5 h-4 w-4 rounded border-border text-primary focus:ring-primary cursor-pointer"
                                    />
                                    <span className="text-[11px] text-muted-foreground leading-relaxed">
                                        I confirm that I have reviewed the design proofs and approve them for production. I understand that subsequent changes may impact timeline and cost.
                                    </span>
                                </label>
                            </div>

                            <DialogFooter className="gap-2 pt-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setApproveModalOpen(false)}
                                    className="rounded-xl text-xs"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={approveForm.processing || !approveForm.data.accept_terms}
                                    className="rounded-xl bg-[#22396F] hover:bg-[#0D1C42] text-[#FCF1D0] font-bold text-xs gap-1.5"
                                >
                                    <Check className="h-3.5 w-3.5" />
                                    <span>Confirm Design Approval</span>
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            {/* MODAL 2: Client Revision Request Dialog */}
            <Dialog open={feedbackModalOpen} onOpenChange={(open) => { if (!open && !feedbackForm.processing) setFeedbackModalOpen(false); }}>
                <DialogContent className="max-w-md p-6 rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <MessageSquare className="h-5 w-5 text-amber-500" />
                            <span>Request Design Revisions</span>
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Submit adjustments, color changes, or questions to our design desk.
                        </DialogDescription>
                    </DialogHeader>

                    {feedbackForm.processing || feedbackSuccess ? (
                        <DeliveryAnimationState
                            type="design_feedback"
                            isSubmitting={feedbackForm.processing}
                            isSuccess={feedbackSuccess}
                            recipientName={feedbackForm.data.name || 'Customer'}
                            recipientEmail={feedbackForm.data.email}
                            customTitle="Sending Revisions to Design Studio..."
                            successTitle="Revisions Delivered to Studio!"
                            successMessage="Your revision request has been securely delivered to the HS Creations design team."
                            onClose={() => setFeedbackModalOpen(false)}
                        />
                    ) : (
                        <form onSubmit={handleFeedback} className="space-y-4 pt-2">
                        <div>
                            <Label htmlFor="feedback_name" className="text-xs">
                                Your Full Name *
                            </Label>
                            <Input
                                id="feedback_name"
                                required
                                value={feedbackForm.data.name}
                                onChange={(e) => feedbackForm.setData('name', e.target.value)}
                                placeholder="Your Name"
                                className="h-9 text-xs rounded-lg mt-1"
                            />
                        </div>

                        <div>
                            <Label htmlFor="feedback_email" className="text-xs">
                                Contact Email (Optional)
                            </Label>
                            <Input
                                id="feedback_email"
                                type="email"
                                value={feedbackForm.data.email}
                                onChange={(e) => feedbackForm.setData('email', e.target.value)}
                                placeholder="client@company.com"
                                className="h-9 text-xs rounded-lg mt-1"
                            />
                        </div>

                        <div>
                            <Label htmlFor="feedback_text" className="text-xs">
                                Detailed Revision Notes / Questions *
                            </Label>
                            <Textarea
                                id="feedback_text"
                                required
                                rows={4}
                                value={feedbackForm.data.feedback}
                                onChange={(e) => feedbackForm.setData('feedback', e.target.value)}
                                placeholder="e.g. Please change the logo text color from white to gold, and adjust letter spacing slightly on the sub-heading..."
                                className="text-xs rounded-lg resize-none mt-1"
                            />
                        </div>

                        <DialogFooter className="gap-2 pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setFeedbackModalOpen(false)}
                                className="rounded-xl text-xs"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={feedbackForm.processing || !feedbackForm.data.feedback.trim()}
                                className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs gap-1.5"
                            >
                                <Send className="h-3.5 w-3.5" />
                                <span>{feedbackForm.processing ? 'Sending...' : 'Send Revision Request'}</span>
                            </Button>
                        </DialogFooter>
                    </form>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
