import React, { useState } from 'react';
import { useForm, usePage } from '@inertiajs/react';
import { JobDesignProof, JobDesignProofFile, JobTicket, PageProps } from '@/types';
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
    Layers,
    CheckCircle2,
    Clock,
    AlertCircle,
    Copy,
    Check,
    ExternalLink,
    Download,
    FileText,
    ShieldCheck,
    Eye,
    Maximize2,
    Calendar,
    UserCheck,
    Loader2,
} from 'lucide-react';
import { formatDate, formatDateTime } from '@/lib/utils';
import confetti from 'canvas-confetti';
import { hasPermission } from '@/lib/permissions';

interface JobDesignProofManagerProps {
    job: JobTicket;
    isAdmin: boolean;
}

export function JobDesignProofManager({ job, isAdmin }: JobDesignProofManagerProps) {
    const { auth } = usePage<PageProps>().props;
    const currentUser = auth.user;
    const canApprove = isAdmin || hasPermission(currentUser, 'workflow.change_stage');

    const proofs = job.design_proofs || [];
    const [selectedProofId, setSelectedProofId] = useState<number | null>(null);
    const activeProof =
        (selectedProofId ? proofs.find((p) => p.id === selectedProofId) : null) ||
        proofs[0] ||
        null;

    const [copiedToken, setCopiedToken] = useState(false);
    const [adminApproveModalOpen, setAdminApproveModalOpen] = useState(false);
    const [lightboxImage, setLightboxImage] = useState<string | null>(null);
    const [viewingPdf, setViewingPdf] = useState<JobDesignProofFile | null>(null);

    const adminApproveForm = useForm({
        approved_by_name: job.contact_person || job.client_name || '',
        notes: 'Customer confirmed approval via direct telephone / in-person consultation.',
    });

    const copyPublicLink = (url?: string) => {
        if (!url) return;
        navigator.clipboard.writeText(url);
        setCopiedToken(true);
        setTimeout(() => setCopiedToken(false), 2500);
    };

    const handleAdminApprove = (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeProof) return;
        adminApproveForm.patch(route('jobs.design-proofs.admin-approve', [job.id, activeProof.id]), {
            preserveScroll: true,
            onSuccess: () => {
                setAdminApproveModalOpen(false);
                confetti({
                    particleCount: 70,
                    spread: 60,
                    origin: { y: 0.7 },
                });
            },
        });
    };

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'approved':
                return {
                    label: 'Approved for Production',
                    bg: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
                    icon: CheckCircle2,
                };
            case 'changes_requested':
                return {
                    label: 'Revisions Requested',
                    bg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
                    icon: AlertCircle,
                };
            default:
                return {
                    label: 'Awaiting Customer Review',
                    bg: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
                    icon: Clock,
                };
        }
    };

    const isDesignCompletedStage =
        job.current_stage?.slug === 'design-completed' ||
        Boolean(job.current_stage?.name?.toLowerCase().includes('design completed'));

    if (proofs.length === 0 || isDesignCompletedStage) {
        return null;
    }

    const files = activeProof?.files || [];
    const statusConfig = activeProof ? getStatusBadge(activeProof.status) : null;

    return (
        <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-6 shadow-sm space-y-5">
            {/* Header with Title & Active Status */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/60">
                <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-[#22396F] text-[#FCF1D0] flex items-center justify-center shrink-0 shadow-sm">
                        <Layers className="h-5 w-5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm sm:text-base font-bold text-foreground">
                                Design Proofs &amp; Client Approval
                            </h3>
                            {activeProof && statusConfig && (
                                <span
                                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${statusConfig.bg}`}
                                >
                                    {React.createElement(statusConfig.icon, {
                                        className: 'h-3 w-3',
                                    })}
                                    <span>{statusConfig.label}</span>
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                            Customer mockups, revision history, and online client portal sign-off.
                        </p>
                    </div>
                </div>

                {/* Header Action Buttons */}
                {activeProof && (
                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => copyPublicLink(activeProof.public_url)}
                            className="rounded-xl text-xs h-8 gap-1.5"
                            title="Copy customer design portal link"
                        >
                            {copiedToken ? (
                                <>
                                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                                    <span className="text-emerald-600 font-semibold">Copied Link</span>
                                </>
                            ) : (
                                <>
                                    <Copy className="h-3.5 w-3.5" />
                                    <span>Copy Client Link</span>
                                </>
                            )}
                        </Button>

                        <Button
                            variant="outline"
                            size="sm"
                            asChild
                            className="rounded-xl text-xs h-8 gap-1.5"
                        >
                            <a href={activeProof.public_url} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="h-3.5 w-3.5" />
                                <span>Open Client Portal</span>
                            </a>
                        </Button>

                        {canApprove && activeProof.status !== 'approved' && (
                            <Button
                                size="sm"
                                onClick={() => setAdminApproveModalOpen(true)}
                                className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs h-8 gap-1.5"
                            >
                                <ShieldCheck className="h-3.5 w-3.5" />
                                <span>Mark Approved</span>
                            </Button>
                        )}
                    </div>
                )}
            </div>

            {/* Proof Details Card */}
            {activeProof && (
                <div className="space-y-4">
                    <div className="p-4 rounded-xl bg-secondary/30 border border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div className="space-y-1">
                            <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-foreground text-sm">
                                    {activeProof.proof_number}
                                </span>
                                <span className="text-muted-foreground">&bull;</span>
                                <span className="font-semibold text-foreground">
                                    {activeProof.title}
                                </span>
                            </div>
                            <div className="flex items-center gap-2 text-muted-foreground text-[11px] flex-wrap">
                                <span>Sent: {formatDateTime(activeProof.sent_at || activeProof.created_at)}</span>
                                {activeProof.creator?.name && <span>&bull; By: {activeProof.creator.name}</span>}
                            </div>
                        </div>

                        {/* Revision switcher if multiple proofs exist */}
                        {proofs.length > 1 && (
                            <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[11px] font-bold text-muted-foreground uppercase">
                                    Revisions:
                                </span>
                                <div className="flex items-center gap-1">
                                    {proofs.map((p) => (
                                        <button
                                            key={p.id}
                                            type="button"
                                            onClick={() => setSelectedProofId(p.id)}
                                            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                                                p.id === activeProof.id
                                                    ? 'bg-[#22396F] text-[#FCF1D0]'
                                                    : 'bg-card border border-border/80 hover:bg-accent/40 text-muted-foreground'
                                            }`}
                                        >
                                            V{p.version}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Client Approval Banner */}
                    {activeProof.status === 'approved' && (
                        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-foreground flex items-start gap-2.5">
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                            <div>
                                <span className="font-bold text-emerald-800 dark:text-emerald-300 block">
                                    Approved by {activeProof.approved_by_name || 'Client'} on {formatDateTime(activeProof.approved_at || activeProof.updated_at)}
                                </span>
                                {activeProof.client_notes && (
                                    <p className="text-muted-foreground text-[11px] mt-0.5">
                                        Client Sign-off Note: &ldquo;{activeProof.client_notes}&rdquo;
                                    </p>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Client Revision Request Banner */}
                    {activeProof.status === 'changes_requested' && (
                        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-foreground flex items-start gap-2.5">
                            <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                            <div>
                                <span className="font-bold text-amber-800 dark:text-amber-300 block">
                                    Customer Requested Adjustments
                                </span>
                                {activeProof.client_notes && (
                                    <p className="text-muted-foreground text-[11px] mt-0.5">
                                        Feedback: &ldquo;{activeProof.client_notes}&rdquo;
                                    </p>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Attached Mockup Files Grid */}
                    <div className="space-y-2.5">
                        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">
                            Attached Design Files ({files.length})
                        </span>

                        {files.length === 0 ? (
                            <p className="text-xs text-muted-foreground italic">
                                No files attached to this proof version.
                            </p>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                {files.map((file) => {
                                    const isImg = file.is_image || file.file_type?.startsWith('image/');
                                    const isPdf = file.is_pdf || file.file_type === 'application/pdf' || file.file_name.toLowerCase().endsWith('.pdf');
                                    return (
                                        <div
                                            key={file.id}
                                            className="group rounded-xl border border-border/80 bg-background overflow-hidden flex flex-col justify-between hover:border-[#22396F]/50 transition-all text-xs"
                                        >
                                            {isImg ? (
                                                <div
                                                    className="relative aspect-16/10 bg-slate-900/10 dark:bg-black/40 overflow-hidden flex items-center justify-center cursor-pointer"
                                                    onClick={() => setLightboxImage(file.file_url)}
                                                >
                                                    <img
                                                        src={file.file_url}
                                                        alt={file.file_name}
                                                        className="w-full h-full object-contain transition-transform group-hover:scale-102"
                                                        loading="lazy"
                                                    />
                                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-white">
                                                        <Maximize2 className="h-4 w-4" />
                                                        <span className="text-[11px] font-bold">Zoom</span>
                                                    </div>
                                                </div>
                                            ) : isPdf ? (
                                                <div
                                                    className="relative aspect-16/10 bg-red-950/5 dark:bg-red-950/20 border-b border-border/40 flex flex-col items-center justify-center p-3 cursor-pointer group/pdf hover:bg-red-950/15 transition-colors"
                                                    onClick={() => setViewingPdf(file)}
                                                >
                                                    <div className="h-11 w-11 rounded-xl bg-red-600/15 text-red-600 dark:text-red-400 flex items-center justify-center mb-1.5 shadow-2xs group-hover/pdf:scale-105 transition-transform">
                                                        <FileText className="h-5 w-5" />
                                                    </div>
                                                    <span className="text-[10px] font-black uppercase tracking-wider text-red-700 dark:text-red-400 bg-red-500/10 border border-red-500/20 px-2 py-0.5 rounded-full">
                                                        PDF Document
                                                    </span>
                                                    <span className="text-[10px] text-muted-foreground mt-1 flex items-center gap-1 font-semibold">
                                                        <Eye className="h-3 w-3 text-red-600" /> View Document
                                                    </span>
                                                </div>
                                            ) : (
                                                <div className="p-4 flex items-center gap-2.5 bg-secondary/15">
                                                    <FileText className="h-6 w-6 text-primary shrink-0" />
                                                    <span className="font-semibold text-foreground truncate">
                                                        {file.file_name}
                                                    </span>
                                                </div>
                                            )}

                                            <div className="p-2.5 flex items-center justify-between gap-2 border-t border-border/60 bg-card">
                                                <div className="min-w-0 flex-1">
                                                    <p className="font-semibold truncate text-foreground text-[11px]" title={file.file_name}>
                                                        {file.file_name}
                                                    </p>
                                                    <span className="text-[10px] text-muted-foreground">
                                                        {(file.file_size / (1024 * 1024)).toFixed(2)} MB
                                                    </span>
                                                </div>

                                                <div className="flex items-center gap-1 shrink-0">
                                                    {isPdf && (
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => setViewingPdf(file)}
                                                            className="h-7 px-2 text-[11px] font-bold text-red-600 hover:text-red-700 hover:bg-red-500/10"
                                                            title="View PDF Document"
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
                                                            onClick={() => setLightboxImage(file.file_url)}
                                                            className="h-7 px-2 text-[11px] font-bold text-[#22396F] dark:text-[#FCF1D0] hover:bg-[#22396F]/10"
                                                            title="Zoom Image"
                                                        >
                                                            <Maximize2 className="h-3.5 w-3.5 mr-1" />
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
                                                        <a href={file.file_url} target="_blank" rel="noopener noreferrer">
                                                            <ExternalLink className="h-3.5 w-3.5" />
                                                        </a>
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        asChild
                                                        className="h-7 w-7 p-0"
                                                        title="Download"
                                                    >
                                                        <a
                                                            href={route('design-proofs.public.download', [
                                                                activeProof.public_token,
                                                                file.id,
                                                            ])}
                                                            download={file.file_name}
                                                        >
                                                            <Download className="h-3.5 w-3.5" />
                                                        </a>
                                                    </Button>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}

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

            {/* In-App PDF Viewer Dialog */}
            <Dialog open={!!viewingPdf} onOpenChange={(open) => !open && setViewingPdf(null)}>
                <DialogContent className="max-w-4xl sm:max-w-5xl h-[90vh] flex flex-col p-4 sm:p-6 bg-card rounded-2xl border border-border">
                    <DialogHeader className="flex flex-row items-center justify-between pb-3 border-b border-border/60 shrink-0">
                        <div className="flex items-center gap-2.5 min-w-0 pr-6">
                            <div className="h-9 w-9 rounded-xl bg-red-600/15 text-red-600 flex items-center justify-center shrink-0 shadow-2xs">
                                <FileText className="h-4 w-4" />
                            </div>
                            <div className="min-w-0">
                                <DialogTitle className="text-sm sm:text-base font-bold truncate">
                                    {viewingPdf?.file_name}
                                </DialogTitle>
                                <DialogDescription className="text-xs text-muted-foreground">
                                    Vector Artwork &amp; Design Proof Specifications
                                </DialogDescription>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            {viewingPdf && (
                                <>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        asChild
                                        className="h-8 text-xs gap-1.5"
                                    >
                                        <a href={viewingPdf.file_url} target="_blank" rel="noopener noreferrer">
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
                                        <a href={viewingPdf.file_url} download={viewingPdf.file_name}>
                                            <Download className="h-3.5 w-3.5" />
                                            <span>Download</span>
                                        </a>
                                    </Button>
                                </>
                            )}
                        </div>
                    </DialogHeader>

                    <div className="flex-1 w-full min-h-0 bg-muted/20 rounded-xl overflow-hidden border border-border/60 mt-3">
                        {viewingPdf && (
                            <iframe
                                src={viewingPdf.file_url}
                                className="w-full h-full border-0 rounded-xl"
                                title={viewingPdf.file_name}
                            />
                        )}
                    </div>
                </DialogContent>
            </Dialog>

            {/* Manual Admin/Staff Approval Dialog */}
            <Dialog open={adminApproveModalOpen} onOpenChange={setAdminApproveModalOpen}>
                <DialogContent className="max-w-md p-6 rounded-2xl">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <ShieldCheck className="h-5 w-5 text-emerald-600" />
                            <span>Mark Design Approved</span>
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Record verbal, telephone, or in-person design acceptance from the client.
                        </DialogDescription>
                    </DialogHeader>

                    {activeProof && (
                        <form onSubmit={handleAdminApprove} className="space-y-3.5 pt-2">
                            <div>
                                <Label htmlFor="proof_admin_name" className="text-xs">
                                    Authorized Client Contact Name
                                </Label>
                                <Input
                                    id="proof_admin_name"
                                    value={adminApproveForm.data.approved_by_name}
                                    onChange={(e) => adminApproveForm.setData('approved_by_name', e.target.value)}
                                    placeholder="Client Contact Name"
                                    className="h-9 text-xs rounded-lg mt-1"
                                />
                            </div>

                            <div>
                                <Label htmlFor="proof_admin_notes" className="text-xs">
                                    Authorization Note / Method
                                </Label>
                                <Textarea
                                    id="proof_admin_notes"
                                    rows={2}
                                    value={adminApproveForm.data.notes}
                                    onChange={(e) => adminApproveForm.setData('notes', e.target.value)}
                                    placeholder="e.g. Client confirmed proof over phone; approved color and layout."
                                    className="text-xs rounded-lg resize-none mt-1"
                                />
                            </div>

                            <div className="p-3 rounded-xl bg-accent/40 border border-border/80 text-[11px] text-muted-foreground">
                                This will advance the workflow stage of Job <strong>#{job.job_number}</strong> to <strong>Design Approved</strong> and log a status note on the activity timeline.
                            </div>

                            <DialogFooter className="gap-2 pt-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setAdminApproveModalOpen(false)}
                                    className="rounded-xl text-xs"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    disabled={adminApproveForm.processing}
                                    className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs gap-1.5"
                                >
                                    {adminApproveForm.processing ? (
                                        <>
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                            <span>Approving...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Check className="h-3.5 w-3.5" />
                                            <span>Confirm Approval</span>
                                        </>
                                    )}
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
