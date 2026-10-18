import React, { useState } from 'react';
import { Head, useForm, usePage } from '@inertiajs/react';
import { JobTicket } from '@/types';
import {
    CheckCircle2,
    Clock,
    MapPin,
    Calendar,
    Mail,
    Phone,
    ShieldCheck,
    AlertCircle,
    Layers,
    MessageSquare,
    Send,
    Loader2,
    Sparkles,
} from 'lucide-react';
import { formatDate } from '@/lib/utils';
import { StatusBadge, PriorityBadge } from '@/Components/ui/badge';
import { ThemeToggle } from '@/Components/ThemeToggle';
import { DeliveryAnimationState } from '@/Components/DeliveryAnimationState';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from '@/Components/ui/dialog';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { Label } from '@/Components/ui/label';
import { Textarea } from '@/Components/ui/textarea';

interface PublicTrackingProps {
    job?: JobTicket;
    isCompleted?: boolean;
}

export default function PublicTracking({
    job,
    isCompleted = false,
}: PublicTrackingProps) {
    const page = usePage();
    const flashSuccess = (page.props.flash as { success?: string })?.success;

    const [inquiryModalOpen, setInquiryModalOpen] = useState(false);
    const [inquirySent, setInquirySent] = useState(false);

    // Form for customer question inquiry
    const form = useForm({
        name: job?.contact_person || job?.client_name || '',
        email: job?.client_email || '',
        phone: job?.client_phone || '',
        subject: `Inquiry regarding Job #${job?.job_number || ''} - ${job?.title || ''}`,
        message: '',
    });

    const handleSendInquiry = (e: React.FormEvent) => {
        e.preventDefault();
        if (!job?.tracking_token) return;
        form.post(route('jobs.public.inquiry', job.tracking_token), {
            preserveScroll: true,
            onSuccess: () => {
                setInquirySent(true);
                form.reset('message');
                setTimeout(() => {
                    setInquiryModalOpen(false);
                    setInquirySent(false);
                }, 2800);
            },
        });
    };

    if (!job) {
        return (
            <div className="min-h-screen bg-[#f8fafc] text-[#1e293b] flex items-center justify-center p-6">
                <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-4 shadow-sm">
                    <Loader2 className="h-8 w-8 animate-spin text-[#22396F] mx-auto" />
                    <h2 className="text-base font-bold text-[#010736]">Loading Job Tracking Details...</h2>
                    <p className="text-xs text-slate-500">Connecting to HS Creations operations dispatch...</p>
                </div>
            </div>
        );
    }

    const currentStageName = job.current_stage?.name || (job.status ? job.status.replace(/_/g, ' ') : 'Production Pending');
    const stageColor = job.current_stage?.color || '#22396F';

    return (
        <div className="min-h-screen bg-[#f8fafc] text-[#1e293b]">
            <Head title={`Live Job Tracking - ${job.job_number} | HS Creations`} />

            {/* Header Banner */}
            <header className="bg-[#010736] text-[#FCF1D0] border-b border-[#22396F]/40 sticky top-0 z-30 shadow-md">
                <div className="max-w-4xl mx-auto px-4 py-4 sm:px-6 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <img
                            src="/images/logo.png"
                            alt="HS Creations Logo"
                            className="h-9 w-auto object-contain bg-white/10 rounded-lg p-1"
                            onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                            }}
                        />
                        <div>
                            <span className="font-black text-lg tracking-tight text-[#FCF1D0] block leading-tight">
                                HS Creations
                            </span>
                            <span className="text-[11px] text-[#FCF1D0]/75 tracking-wider uppercase font-semibold">
                                Live Customer Job Tracking
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <div className="p-0.5 rounded-full bg-white/10 border border-white/20">
                            <ThemeToggle />
                        </div>
                        <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-[#0D1C42] border border-[#22396F] text-[#FCF1D0]">
                            {job.job_number}
                        </span>
                    </div>
                </div>
            </header>

            <main className="max-w-4xl mx-auto px-4 py-6 sm:px-6 sm:py-8 space-y-6">
                {/* Inquiry Sent Success Banner */}
                {(inquirySent || flashSuccess) && (
                    <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 sm:p-5 flex items-start gap-3 shadow-xs animate-in fade-in slide-in-from-top-2">
                        <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                            <h4 className="text-sm font-bold text-emerald-900">
                                Message Sent Successfully!
                            </h4>
                            <p className="text-xs text-emerald-700 leading-relaxed">
                                {flashSuccess || 'Thank you! Your question has been delivered directly to our project management team. We will review your message and respond shortly.'}
                            </p>
                        </div>
                    </div>
                )}

                {/* Deactivated Notice if Job is Completed */}
                {isCompleted ? (
                    <div className="rounded-3xl border border-[#22396F]/30 bg-white p-6 sm:p-8 shadow-sm text-center space-y-5">
                        <div className="h-16 w-16 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 mx-auto flex items-center justify-center">
                            <CheckCircle2 className="h-9 w-9" />
                        </div>

                        <div className="max-w-lg mx-auto space-y-2">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 uppercase tracking-wider">
                                Order Completed &amp; Finalized
                            </span>
                            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#010736] tracking-tight">
                                Job Tracking Closed
                            </h1>
                            <p className="text-sm text-slate-600 leading-relaxed">
                                Work order <strong>{job.job_number}</strong> (<em>{job.title}</em>) has been successfully finished and delivered.
                                As this order is complete, the live customer tracking link has been deactivated.
                            </p>
                        </div>

                        {/* Summary details */}
                        <div className="bg-[#f8fafc] border border-slate-200 rounded-2xl p-4 sm:p-5 max-w-md mx-auto text-left text-xs space-y-2.5">
                            <div className="flex justify-between py-1 border-b border-slate-200/80">
                                <span className="text-slate-500 font-medium">Client / Company:</span>
                                <span className="font-bold text-slate-800">{job.client_name}</span>
                            </div>
                            <div className="flex justify-between py-1 border-b border-slate-200/80">
                                <span className="text-slate-500 font-medium">Service / Trade:</span>
                                <span className="font-semibold text-slate-700">{job.service_type || 'Custom Fabrication'}</span>
                            </div>
                            {job.location && (
                                <div className="flex justify-between py-1">
                                    <span className="text-slate-500 font-medium">Delivery / Site:</span>
                                    <span className="font-semibold text-slate-700 truncate max-w-[200px]">{job.location}</span>
                                </div>
                            )}
                        </div>

                        <div className="pt-2 text-xs text-slate-500">
                            Thank you for partnering with <strong>HS Creations</strong>! Need assistance or future sign services?
                            <div className="mt-3 flex items-center justify-center gap-3">
                                <Button
                                    type="button"
                                    onClick={() => setInquiryModalOpen(true)}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#22396F] text-[#FCF1D0] font-bold hover:bg-[#010736] transition-colors"
                                >
                                    <Mail className="h-4 w-4" />
                                    <span>Contact HS Creations</span>
                                </Button>
                            </div>
                        </div>
                    </div>
                ) : (
                    <>
                        {/* Live Status Active Banner */}
                        <div className="rounded-3xl border border-[#22396F]/30 bg-white p-6 sm:p-7 shadow-sm space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
                                <div>
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="flex h-2.5 w-2.5 relative">
                                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                                        </span>
                                        <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                                            Live Order Tracking
                                        </span>
                                    </div>
                                    <h1 className="text-xl sm:text-2xl font-black text-[#010736] tracking-tight">
                                        {job.title}
                                    </h1>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                        Client: <strong className="text-slate-800">{job.client_name}</strong>
                                        {job.contact_person && ` (Attn: ${job.contact_person})`}
                                    </p>
                                </div>

                                <div className="flex items-center gap-2 self-start sm:self-auto">
                                    <StatusBadge status={job.status} />
                                    <PriorityBadge priority={job.priority} />
                                </div>
                            </div>

                            {/* Deactivation reminder info pill */}
                            <div className="p-3 sm:p-3.5 rounded-xl bg-[#0D1C42]/5 border border-[#22396F]/20 text-xs text-slate-600 flex items-start gap-2.5">
                                <ShieldCheck className="h-4 w-4 text-[#22396F] shrink-0 mt-0.5" />
                                <div className="leading-relaxed">
                                    <strong className="text-[#010736]">Live Status Link:</strong> This tracking page automatically updates as our team advances your order through fabrication and delivery. This link will be deactivated once the job is fully completed.
                                </div>
                            </div>

                            {/* Meta Grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 mb-1">
                                        <Layers className="h-3.5 w-3.5 text-[#22396F]" />
                                        Service / Trade
                                    </div>
                                    <div className="text-sm font-bold text-slate-800">
                                        {job.service_type || 'Custom Production'}
                                    </div>
                                </div>

                                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 mb-1">
                                        <Calendar className="h-3.5 w-3.5 text-[#22396F]" />
                                        Target Completion
                                    </div>
                                    <div className="text-sm font-bold text-slate-800">
                                        {job.due_date ? formatDate(job.due_date) : 'To be confirmed'}
                                    </div>
                                </div>

                                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80">
                                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 mb-1">
                                        <MapPin className="h-3.5 w-3.5 text-[#22396F]" />
                                        Site Location
                                    </div>
                                    <div className="text-sm font-bold text-slate-800 truncate" title={job.location || 'In-House Fabrication'}>
                                        {job.location || 'In-House Fabrication'}
                                    </div>
                                </div>
                            </div>

                            {/* Description / Scope */}
                            {job.description && (
                                <div className="pt-2">
                                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                                        Project Scope &amp; Specifications
                                    </h3>
                                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                                        {job.description}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Current Production Status (Shows ONLY the current status/stage) */}
                        <div className="rounded-3xl border border-[#22396F]/30 bg-white p-6 sm:p-7 shadow-sm space-y-4">
                            <div className="flex items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-base sm:text-lg font-black text-[#010736] tracking-tight">
                                        Current Production Status
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        Active milestone update for your work order
                                    </p>
                                </div>

                                <div className="flex items-center gap-2">
                                    <span className="flex h-2 w-2 relative">
                                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                                        <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-600" />
                                    </span>
                                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#22396F]">
                                        Active Stage
                                    </span>
                                </div>
                            </div>

                            {/* Prominent Current Status Card */}
                            <div className="p-5 sm:p-6 rounded-2xl border-2 border-[#22396F] bg-[#0D1C42]/5 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2.5">
                                    <div className="flex items-center gap-2.5">
                                        <div
                                            className="px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-black text-white shadow-xs tracking-wide"
                                            style={{ backgroundColor: stageColor }}
                                        >
                                            {currentStageName}
                                        </div>
                                        <StatusBadge status={job.status} />
                                    </div>

                                    <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1.5">
                                        <Clock className="h-3.5 w-3.5 text-[#22396F]" />
                                        <span>Order #{job.job_number}</span>
                                    </div>
                                </div>

                                {job.current_stage?.description ? (
                                    <p className="text-xs sm:text-sm text-slate-700 leading-relaxed font-medium">
                                        {job.current_stage.description}
                                    </p>
                                ) : (
                                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                                        Our production technicians and signage specialists are actively handling this stage. We ensure strict quality control and safety standards across every stage of fabrication and dispatch.
                                    </p>
                                )}

                                <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between text-[11px] text-slate-500">
                                    <span>Milestones are recorded live by our team.</span>
                                    <span className="font-semibold text-[#010736]">HS Creations Fabrication</span>
                                </div>
                            </div>
                        </div>

                        {/* Customer Support & Contact Box */}
                        <div className="rounded-3xl border border-[#22396F]/30 bg-white p-6 sm:p-7 shadow-sm space-y-3">
                            <h2 className="text-base font-black text-[#010736] tracking-tight">
                                Have Questions Regarding Your Order?
                            </h2>
                            <p className="text-xs text-slate-600 leading-relaxed">
                                Our project managers and signage specialists are available to answer any questions or provide updates. Click below to message our team directly regarding order <strong>{job.job_number}</strong>.
                            </p>

                            <div className="pt-2 flex flex-wrap gap-2.5">
                                <Button
                                    type="button"
                                    onClick={() => setInquiryModalOpen(true)}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#22396F] hover:bg-[#010736] text-[#FCF1D0] text-xs font-bold transition-colors cursor-pointer"
                                >
                                    <Mail className="h-4 w-4" />
                                    <span>Email Support Team</span>
                                </Button>
                            </div>
                        </div>
                    </>
                )}
            </main>

            {/* Interactive Question / Inquiry Modal */}
            <Dialog open={inquiryModalOpen} onOpenChange={setInquiryModalOpen}>
                <DialogContent className="sm:max-w-md bg-white border border-[#22396F]/30 text-[#010736] p-6 rounded-2xl shadow-2xl">
                    {form.processing || inquirySent ? (
                        <div className="py-2">
                            <DeliveryAnimationState
                                type="customer_inquiry"
                                isSubmitting={form.processing}
                                isSuccess={inquirySent}
                                recipientName={form.data.name || 'Customer'}
                                onClose={() => {
                                    setInquiryModalOpen(false);
                                    setInquirySent(false);
                                }}
                            />
                        </div>
                    ) : (
                        <>
                            <DialogHeader className="space-y-1.5 pb-2 border-b border-slate-100">
                                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#22396F]">
                                    <MessageSquare className="h-4 w-4" />
                                    <span>Order Inquiry</span>
                                </div>
                                <DialogTitle className="text-lg font-black text-[#010736] tracking-tight">
                                    Have Questions Regarding Your Order?
                                </DialogTitle>
                                <DialogDescription className="text-xs text-slate-500">
                                    Send your question directly to our project managers regarding order <strong>#{job.job_number}</strong> (<em>{job.title}</em>).
                                </DialogDescription>
                            </DialogHeader>

                            <form onSubmit={handleSendInquiry} className="space-y-3.5 pt-2">
                        <div className="space-y-1">
                            <Label htmlFor="inquiry_name" className="text-xs font-bold text-slate-700">
                                Your Name <span className="text-destructive">*</span>
                            </Label>
                            <Input
                                id="inquiry_name"
                                type="text"
                                value={form.data.name}
                                onChange={(e) => form.setData('name', e.target.value)}
                                placeholder="Your full name or company contact"
                                required
                                className="h-9 text-xs bg-slate-50 border-slate-200"
                            />
                            {form.errors.name && (
                                <p className="text-[11px] text-destructive">{form.errors.name}</p>
                            )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <Label htmlFor="inquiry_email" className="text-xs font-bold text-slate-700">
                                    Email Address <span className="text-destructive">*</span>
                                </Label>
                                <Input
                                    id="inquiry_email"
                                    type="email"
                                    value={form.data.email}
                                    onChange={(e) => form.setData('email', e.target.value)}
                                    placeholder="your-email@example.com"
                                    required
                                    className="h-9 text-xs bg-slate-50 border-slate-200"
                                />
                                {form.errors.email && (
                                    <p className="text-[11px] text-destructive">{form.errors.email}</p>
                                )}
                            </div>

                            <div className="space-y-1">
                                <Label htmlFor="inquiry_phone" className="text-xs font-bold text-slate-700">
                                    Phone Number (Optional)
                                </Label>
                                <Input
                                    id="inquiry_phone"
                                    type="tel"
                                    value={form.data.phone}
                                    onChange={(e) => form.setData('phone', e.target.value)}
                                    placeholder="e.g. 0412 345 678"
                                    className="h-9 text-xs bg-slate-50 border-slate-200"
                                />
                                {form.errors.phone && (
                                    <p className="text-[11px] text-destructive">{form.errors.phone}</p>
                                )}
                            </div>
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="inquiry_subject" className="text-xs font-bold text-slate-700">
                                Subject / Topic
                            </Label>
                            <Input
                                id="inquiry_subject"
                                type="text"
                                value={form.data.subject}
                                onChange={(e) => form.setData('subject', e.target.value)}
                                placeholder="e.g. Delivery ETA, Artwork Question, Installation Date"
                                className="h-9 text-xs bg-slate-50 border-slate-200"
                            />
                            {form.errors.subject && (
                                <p className="text-[11px] text-destructive">{form.errors.subject}</p>
                            )}
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="inquiry_message" className="text-xs font-bold text-slate-700">
                                Your Question / Message <span className="text-destructive">*</span>
                            </Label>
                            <Textarea
                                id="inquiry_message"
                                rows={4}
                                value={form.data.message}
                                onChange={(e) => form.setData('message', e.target.value)}
                                placeholder="Please describe what you would like to ask or clarify regarding your order..."
                                required
                                className="text-xs bg-slate-50 border-slate-200 resize-none"
                            />
                            {form.errors.message && (
                                <p className="text-[11px] text-destructive">{form.errors.message}</p>
                            )}
                        </div>

                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-start gap-2">
                            <ShieldCheck className="h-4 w-4 text-[#22396F] shrink-0 mt-0.5" />
                            <span>
                                An administrator will receive your inquiry by email and an update will be recorded in our job records.
                            </span>
                        </div>

                        <DialogFooter className="pt-2 flex flex-col-reverse sm:flex-row gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setInquiryModalOpen(false)}
                                disabled={form.processing}
                                className="w-full sm:w-auto text-xs"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={form.processing || !form.data.message.trim()}
                                className="w-full sm:w-auto bg-[#22396F] hover:bg-[#010736] text-[#FCF1D0] font-bold text-xs flex items-center justify-center gap-1.5"
                            >
                                {form.processing ? (
                                    <>
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        <span>Sending Question...</span>
                                    </>
                                ) : (
                                    <>
                                        <Send className="h-3.5 w-3.5" />
                                        <span>Send Question</span>
                                    </>
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                    </>
                    )}
                </DialogContent>
            </Dialog>

            {/* Footer */}
            <footer className="max-w-4xl mx-auto px-4 py-8 text-center text-xs text-slate-500 border-t border-slate-200/80 mt-8 space-y-1">
                <div className="font-bold text-[#010736]">HS Creations Pty Ltd</div>
                <div>Sydney, NSW Australia &bull; Premium Signage, Fabrication &amp; Print Solutions</div>
                <div className="text-[11px] text-slate-400">Secure Live Job Tracking Portal</div>
            </footer>
        </div>
    );
}
