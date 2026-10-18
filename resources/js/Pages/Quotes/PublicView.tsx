import React, { useState } from 'react';
import { Head, useForm } from '@inertiajs/react';
import { JobQuote, JobTicket, QuoteStatus } from '@/types';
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
    HelpCircle,
    Phone,
    Mail,
    Building2,
    ShieldCheck,
    Loader2,
} from 'lucide-react';
import { formatDate } from '@/lib/utils';
import confetti from 'canvas-confetti';
import { DeliveryAnimationState } from '@/Components/DeliveryAnimationState';
import { ThemeToggle } from '@/Components/ThemeToggle';

interface PublicViewProps {
    quote?: JobQuote;
    job?: JobTicket;
    flash?: {
        success?: string;
        error?: string;
    };
}

export default function PublicView({ quote, job, flash }: PublicViewProps) {
    const [approveModalOpen, setApproveModalOpen] = useState(false);
    const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
    const [approveSuccess, setApproveSuccess] = useState(false);
    const [feedbackSuccess, setFeedbackSuccess] = useState(false);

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
    if (!quote || !job) {
        return (
            <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 text-foreground flex items-center justify-center p-6">
                <div className="max-w-md w-full bg-card rounded-2xl border border-border/80 p-6 text-center space-y-4 shadow-sm">
                    <Loader2 className="h-8 w-8 animate-spin text-[#22396F] dark:text-[#FCF1D0] mx-auto" />
                    <h2 className="text-lg font-bold text-foreground">Loading Quotation Details...</h2>
                    <p className="text-sm text-muted-foreground">
                        Please wait while we connect and retrieve the latest quote details.
                    </p>
                </div>
            </div>
        );
    }

    const handleApprove = (e: React.FormEvent) => {
        e.preventDefault();
        if (!quote?.public_token) return;
        setApproveSuccess(false);
        approveForm.post(route('quotes.public.approve', quote.public_token), {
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
        if (!quote?.public_token) return;
        setFeedbackSuccess(false);
        feedbackForm.post(route('quotes.public.changes', quote.public_token), {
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

    const isApproved = quote.status === 'approved';
    const isChangesRequested = quote.status === 'changes_requested';

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-zinc-950 text-foreground py-8 px-4 sm:px-6 lg:px-8 print:p-0 print:bg-white print:text-black">
            <Head title={`Quotation #${quote.quote_number} - ${job.client_name} | HS Creations`} />

            <div className="max-w-4xl mx-auto space-y-6">
                {/* Print & Action Controls (Hidden on print) */}
                <div className="flex flex-wrap items-center justify-between gap-3 print:hidden bg-card border border-border/80 p-3.5 sm:p-4 rounded-2xl shadow-sm">
                    <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm tracking-tight">
                            <span className="text-[#22396F] dark:text-[#FCF1D0]">HS </span>
                            <span className="text-[#010736] dark:text-[#22396F]">Creations</span>
                        </span>
                        <span className="text-muted-foreground text-xs">&bull; Customer Quotation Portal</span>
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
                                    <span>Approve Quotation</span>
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

                {/* Status Notice */}
                {isApproved && (
                    <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-start sm:items-center justify-between gap-3 print:hidden">
                        <div className="flex items-center gap-3">
                            <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <div>
                                <h4 className="font-extrabold text-sm text-emerald-900 dark:text-emerald-200">
                                    Quotation Officially Approved!
                                </h4>
                                <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5">
                                    Approved by {quote.approved_by_name || job.client_name} on{' '}
                                    {formatDate(quote.approved_at || quote.updated_at)}. Our production and dispatch team have been notified.
                                </p>
                            </div>
                        </div>
                        <span className="px-3 py-1 rounded-full text-xs font-black bg-emerald-600 text-white uppercase tracking-wider shrink-0">
                            Approved
                        </span>
                    </div>
                )}

                {isChangesRequested && (
                    <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 print:hidden">
                        <HelpCircle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                        <div className="space-y-1 text-xs">
                            <h4 className="font-bold text-amber-900 dark:text-amber-200">
                                Feedback / Revisions In Progress
                            </h4>
                            <p className="text-amber-800 dark:text-amber-300">
                                You requested revisions or asked a question. Our estimators are reviewing your note: &ldquo;{quote.client_notes}&rdquo;.
                            </p>
                        </div>
                    </div>
                )}

                {/* Printable Formal Quotation Document Card */}
                <div className="bg-card border border-border/80 rounded-3xl p-6 sm:p-10 shadow-xl space-y-8 print:border-none print:shadow-none print:p-0">
                    {/* Header: Company & Quote Info */}
                    <div className="flex flex-col sm:flex-row justify-between items-start gap-6 pb-6 border-b border-border/80">
                        <div>
                            <div className="flex items-center gap-2">
                                <span className="font-black text-2xl sm:text-3xl tracking-tight">
                                    <span className="text-[#22396F] dark:text-[#FCF1D0]">HS </span>
                                    <span className="text-[#010736] dark:text-[#22396F]">Creations</span>
                                </span>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                                Premium Signage, Custom Fabrication, Laser Cutting & Large-Format Printing.
                            </p>
                            <div className="text-xs text-muted-foreground mt-2 space-y-0.5">
                                <p>Sydney, New South Wales, Australia</p>
                                <p>Email: admin@hscreations.com.au</p>
                            </div>
                        </div>

                        <div className="sm:text-right space-y-1">
                            <span className="inline-block px-3 py-1 rounded-lg text-xs font-black uppercase tracking-wider bg-primary/10 text-primary border border-primary/20">
                                Quotation
                            </span>
                            <h2 className="text-xl sm:text-2xl font-mono font-black text-foreground">
                                #{quote.quote_number}
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                Reference: <strong className="text-foreground">{job.job_number}</strong>
                            </p>
                            <p className="text-xs text-muted-foreground">
                                Date Issued: {formatDate(quote.created_at)}
                            </p>
                            {quote.valid_until && (
                                <p className="text-xs text-muted-foreground">
                                    Valid Until: <strong className="text-foreground">{formatDate(quote.valid_until)}</strong>
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Bill To & Project Details */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 p-4 sm:p-6 rounded-2xl bg-secondary/30 border border-border/60 text-xs">
                        <div className="space-y-1.5">
                            <span className="font-bold text-muted-foreground uppercase tracking-wider block text-[11px]">
                                Prepared For (Client)
                            </span>
                            <h3 className="text-base font-extrabold text-foreground">
                                {job.client_name}
                            </h3>
                            {job.contact_person && (
                                <p className="text-muted-foreground">
                                    Attn: <strong className="text-foreground">{job.contact_person}</strong>
                                </p>
                            )}
                            {job.client_email && (
                                <p className="text-muted-foreground">{job.client_email}</p>
                            )}
                            {job.client_phone && (
                                <p className="text-muted-foreground">{job.client_phone}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <span className="font-bold text-muted-foreground uppercase tracking-wider block text-[11px]">
                                Project Scope & Location
                            </span>
                            <h3 className="text-sm font-bold text-foreground">
                                {job.title}
                            </h3>
                            <p className="text-muted-foreground">
                                Service: <strong className="text-foreground">{job.service_type || 'Custom Fabrication'}</strong>
                            </p>
                            {job.location && (
                                <p className="text-muted-foreground flex items-center gap-1 mt-1">
                                    <MapPin className="h-3.5 w-3.5 text-primary shrink-0" />
                                    <span>{job.location}</span>
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Itemized Table */}
                    <div className="space-y-3">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                            Itemized Deliverables & Pricing Schedule
                        </h4>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs sm:text-sm">
                                <thead>
                                    <tr className="border-b-2 border-border text-muted-foreground font-bold">
                                        <th className="py-3 px-2 w-12 text-center">#</th>
                                        <th className="py-3 px-2">Description & Specifications</th>
                                        <th className="py-3 px-2 text-center w-20">Qty</th>
                                        <th className="py-3 px-2 text-center w-20">Unit</th>
                                        <th className="py-3 px-2 text-right w-28">Unit Price</th>
                                        <th className="py-3 px-2 text-right w-32">Total (ex. GST)</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/60">
                                    {quote.items && quote.items.length > 0 ? (
                                        quote.items.map((item, idx) => (
                                            <tr key={item.id} className="hover:bg-accent/20">
                                                <td className="py-3 px-2 text-center text-muted-foreground font-mono">
                                                    {idx + 1}
                                                </td>
                                                <td className="py-3 px-2 font-medium text-foreground">
                                                    {item.description}
                                                </td>
                                                <td className="py-3 px-2 text-center text-muted-foreground">
                                                    {Number(item.quantity)}
                                                </td>
                                                <td className="py-3 px-2 text-center text-muted-foreground">
                                                    {item.unit}
                                                </td>
                                                <td className="py-3 px-2 text-right font-mono text-muted-foreground">
                                                    ${Number(item.unit_price).toFixed(2)}
                                                </td>
                                                <td className="py-3 px-2 text-right font-mono font-bold text-foreground">
                                                    ${Number(item.total).toFixed(2)}
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan={6} className="py-4 text-center text-muted-foreground">
                                                No line items recorded.
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Summary & Totals */}
                    <div className="flex flex-col sm:flex-row justify-between items-start gap-6 pt-4 border-t-2 border-border">
                        <div className="space-y-2 max-w-md text-xs text-muted-foreground">
                            {quote.notes && (
                                <div className="p-4 rounded-2xl bg-secondary/20 border border-border/60">
                                    <span className="font-bold text-foreground block text-[11px] uppercase tracking-wider mb-1">
                                        Terms & Conditions
                                    </span>
                                    <p className="leading-relaxed whitespace-pre-line">{quote.notes}</p>
                                </div>
                            )}
                        </div>

                        <div className="w-full sm:w-80 space-y-2 text-xs sm:text-sm">
                            <div className="flex justify-between text-muted-foreground">
                                <span>Subtotal (excl. GST):</span>
                                <span className="font-mono">${Number(quote.subtotal).toFixed(2)}</span>
                            </div>
                            {Number(quote.discount_amount) > 0 && (
                                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                                    <span>Discount Applied:</span>
                                    <span className="font-mono">-${Number(quote.discount_amount).toFixed(2)}</span>
                                </div>
                            )}
                            <div className="flex justify-between text-muted-foreground">
                                <span>GST ({Number(quote.tax_rate)}%):</span>
                                <span className="font-mono">${Number(quote.tax_amount).toFixed(2)}</span>
                            </div>
                            <div className="flex justify-between items-center pt-3 border-t-2 border-border font-extrabold text-base sm:text-lg text-foreground">
                                <span>Total Amount:</span>
                                <span className="text-primary font-mono font-black">
                                    ${Number(quote.grand_total).toLocaleString('en-AU', { minimumFractionDigits: 2 })} AUD
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Customer Action Callout (Bottom of Quote, hidden in print) */}
                    {!isApproved && (
                        <div className="p-6 rounded-3xl bg-card border border-[#22396F]/30 flex flex-col sm:flex-row items-center justify-between gap-4 print:hidden">
                            <div className="space-y-1 text-center sm:text-left">
                                <h3 className="font-extrabold text-base text-foreground">
                                    Ready to proceed with this quotation?
                                </h3>
                                <p className="text-xs text-muted-foreground">
                                    You can instantly accept this quotation online to authorize production and schedule delivery.
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <Button
                                    variant="outline"
                                    onClick={() => setFeedbackModalOpen(true)}
                                    className="rounded-xl text-xs"
                                >
                                    <MessageSquare className="h-3.5 w-3.5 mr-1" />
                                    Questions / Revisions
                                </Button>
                                <Button
                                    onClick={() => setApproveModalOpen(true)}
                                    className="rounded-xl bg-[#22396F] hover:bg-[#0D1C42] text-[#FCF1D0] font-bold text-xs shadow-md"
                                >
                                    <Check className="h-4 w-4 mr-1" />
                                    Approve Quote Online
                                </Button>
                            </div>
                        </div>
                    )}

                    {/* Footer */}
                    <div className="pt-6 border-t border-border/60 text-center text-xs text-muted-foreground">
                        <p>Thank you for partnering with <strong>HS Creations</strong>.</p>
                        <p className="text-[11px] mt-1">
                            This document serves as an official quotation. For inquiries, please reach out to admin@hscreations.com.au.
                        </p>
                    </div>
                </div>
            </div>

            {/* MODAL: Customer Approval */}
            <Dialog open={approveModalOpen} onOpenChange={(open) => { if (!open && !approveForm.processing) setApproveModalOpen(false); }}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                            <span>Approve Quotation #{quote.quote_number}</span>
                        </DialogTitle>
                        <DialogDescription>
                            Confirm acceptance of this quotation and terms for ${Number(quote.grand_total).toFixed(2)} AUD.
                        </DialogDescription>
                    </DialogHeader>

                    {approveForm.processing || approveSuccess ? (
                        <DeliveryAnimationState
                            type="quote_approve"
                            isSubmitting={approveForm.processing}
                            isSuccess={approveSuccess}
                            recipientName={approveForm.data.name || 'Customer'}
                            customTitle={`Authorizing Quotation #${quote.quote_number}...`}
                            successTitle="Quotation Officially Approved!"
                            successMessage="Thank you! Your authorized acceptance has been logged. Job order transferred to HS Creations production queue."
                            onClose={() => setApproveModalOpen(false)}
                        />
                    ) : (
                        <form onSubmit={handleApprove} className="space-y-3.5 pt-2">
                            <div>
                                <Label htmlFor="client_name">Your Full Name / Authorized Representative</Label>
                                <Input
                                    id="client_name"
                                    required
                                    value={approveForm.data.name}
                                    onChange={(e) => approveForm.setData('name', e.target.value)}
                                    placeholder="e.g. John Smith"
                                    className="rounded-xl mt-1 text-xs"
                                />
                            </div>

                            <div>
                                <Label htmlFor="client_email">Confirmation Email (Optional)</Label>
                                <Input
                                    id="client_email"
                                    type="email"
                                    value={approveForm.data.email}
                                    onChange={(e) => approveForm.setData('email', e.target.value)}
                                    placeholder="john@company.com"
                                    className="rounded-xl mt-1 text-xs"
                                />
                            </div>

                            <div>
                                <Label htmlFor="client_notes">Order Comments / PO Number (Optional)</Label>
                                <Textarea
                                    id="client_notes"
                                    rows={3}
                                    value={approveForm.data.notes}
                                    onChange={(e) => approveForm.setData('notes', e.target.value)}
                                    placeholder="Add PO number, site access instructions, or preferred delivery timing..."
                                    className="rounded-xl mt-1 text-xs"
                                />
                            </div>

                            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-secondary/40 border border-border/80">
                                <input
                                    type="checkbox"
                                    id="accept_terms"
                                    required
                                    checked={approveForm.data.accept_terms}
                                    onChange={(e) => approveForm.setData('accept_terms', e.target.checked)}
                                    className="mt-0.5 rounded border-border text-emerald-600 focus:ring-emerald-500"
                                />
                                <label htmlFor="accept_terms" className="text-xs text-foreground leading-snug cursor-pointer">
                                    I confirm acceptance of Quotation #{quote.quote_number} and agree to HS Creations standard trading terms.
                                </label>
                            </div>

                            <DialogFooter className="pt-2">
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
                                    className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
                                >
                                    Confirm & Authorize Quote
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>

            {/* MODAL: Request Changes / Comment */}
            <Dialog open={feedbackModalOpen} onOpenChange={(open) => { if (!open && !feedbackForm.processing) setFeedbackModalOpen(false); }}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <MessageSquare className="h-5 w-5 text-amber-600" />
                            <span>Request Revisions or Ask a Question</span>
                        </DialogTitle>
                        <DialogDescription>
                            Let our estimators know what adjustments or information you need.
                        </DialogDescription>
                    </DialogHeader>

                    {feedbackForm.processing || feedbackSuccess ? (
                        <DeliveryAnimationState
                            type="quote_feedback"
                            isSubmitting={feedbackForm.processing}
                            isSuccess={feedbackSuccess}
                            recipientName={feedbackForm.data.name || 'Customer'}
                            recipientEmail={feedbackForm.data.email}
                            customTitle="Transmitting Question & Revisions..."
                            successTitle="Delivered to HS Creations Desk!"
                            successMessage="Your revision request or inquiry has been received. Our team will review and reply shortly."
                            onClose={() => setFeedbackModalOpen(false)}
                        />
                    ) : (
                        <form onSubmit={handleFeedback} className="space-y-3.5 pt-2">
                            <div>
                                <Label htmlFor="feedback_name">Your Name</Label>
                                <Input
                                    id="feedback_name"
                                    required
                                    value={feedbackForm.data.name}
                                    onChange={(e) => feedbackForm.setData('name', e.target.value)}
                                    className="rounded-xl mt-1 text-xs"
                                />
                            </div>

                            <div>
                                <Label htmlFor="feedback_email">Your Email</Label>
                                <Input
                                    id="feedback_email"
                                    type="email"
                                    value={feedbackForm.data.email}
                                    onChange={(e) => feedbackForm.setData('email', e.target.value)}
                                    className="rounded-xl mt-1 text-xs"
                                />
                            </div>

                            <div>
                                <Label htmlFor="feedback_content">Questions / Requested Changes</Label>
                                <Textarea
                                    id="feedback_content"
                                    required
                                    rows={4}
                                    value={feedbackForm.data.feedback}
                                    onChange={(e) => feedbackForm.setData('feedback', e.target.value)}
                                    placeholder="e.g. Can we adjust the vinyl substrate to matte finish, or provide an alternate size option?"
                                    className="rounded-xl mt-1 text-xs"
                                />
                            </div>

                            <DialogFooter className="pt-2">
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
                                    disabled={feedbackForm.processing}
                                    className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs"
                                >
                                    Send Message
                                </Button>
                            </DialogFooter>
                        </form>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
