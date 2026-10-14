import React, { useState } from 'react';
import { Head } from '@inertiajs/react';
import { JobTicket, WorkflowStage, JobAttachment } from '@/types';
import {
    CheckCircle2,
    Clock,
    MapPin,
    Calendar,
    Phone,
    Mail,
    Building2,
    ShieldCheck,
    AlertCircle,
    Check,
    Layers,
    Image as ImageIcon,
    ExternalLink,
} from 'lucide-react';
import { formatDate } from '@/lib/utils';
import { StatusBadge, PriorityBadge } from '@/Components/ui/badge';
import { PhotoLightbox } from '@/Components/PhotoLightbox';
import { ThemeToggle } from '@/Components/ThemeToggle';

interface PublicTrackingProps {
    job: JobTicket;
    workflowStages: WorkflowStage[];
    isCompleted: boolean;
}

export default function PublicTracking({
    job,
    workflowStages,
    isCompleted,
}: PublicTrackingProps) {
    const [selectedPhoto, setSelectedPhoto] = useState<JobAttachment | null>(null);
    const photos = (job.attachments || []).filter((att) => att.file_type === 'photo');

    // Find current stage index in workflow
    const currentStageIndex = workflowStages.findIndex(
        (s) => s.id === job.current_stage_id
    );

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
                                // fallback if image not found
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
                {/* Deactivated Notice if Job is Completed */}
                {isCompleted ? (
                    <div className="rounded-3xl border border-[#22396F]/30 bg-white p-6 sm:p-8 shadow-sm text-center space-y-5">
                        <div className="h-16 w-16 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200 mx-auto flex items-center justify-center">
                            <CheckCircle2 className="h-9 w-9" />
                        </div>

                        <div className="max-w-lg mx-auto space-y-2">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 uppercase tracking-wider">
                                Order Completed & Finalized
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
                            <div className="mt-2 flex items-center justify-center gap-3">
                                <a
                                    href="mailto:admin@hscreations.com.au"
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#22396F] text-[#FCF1D0] font-bold hover:bg-[#010736] transition-colors"
                                >
                                    <Mail className="h-3.5 w-3.5" />
                                    <span>Contact HS Creations</span>
                                </a>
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
                                        <span className="flex h-2 w-2 relative">
                                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                                        </span>
                                        <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                                            Active Production Tracking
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
                                    <strong className="text-[#010736]">Live Status Link:</strong> This tracking page automatically updates as our team advances your order through fabrication and installation. This link will be deactivated once the job is fully completed.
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
                                        Project Scope & Specifications
                                    </h3>
                                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                                        {job.description}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Interactive Workflow Progress Stepper */}
                        {workflowStages.length > 0 && (
                            <div className="rounded-3xl border border-[#22396F]/30 bg-white p-6 sm:p-7 shadow-sm space-y-4">
                                <div className="flex items-center justify-between gap-2">
                                    <div>
                                        <h2 className="text-base sm:text-lg font-black text-[#010736] tracking-tight">
                                            Production Workflow Stages
                                        </h2>
                                        <p className="text-xs text-slate-500">
                                            Step-by-step progress through our manufacturing pipeline
                                        </p>
                                    </div>

                                    {job.current_stage && (
                                        <span
                                            className="px-3 py-1 rounded-full text-xs font-bold text-white shadow-xs shrink-0"
                                            style={{ backgroundColor: job.current_stage.color || '#22396F' }}
                                        >
                                            Current: {job.current_stage.name}
                                        </span>
                                    )}
                                </div>

                                {/* Step Progress Bar */}
                                <div className="py-3">
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                                        {workflowStages.map((stage, idx) => {
                                            const isPassed = currentStageIndex > -1 && idx < currentStageIndex;
                                            const isCurrent = currentStageIndex === idx || (!job.current_stage && idx === 0);
                                            const isUpcoming = currentStageIndex > -1 && idx > currentStageIndex;

                                            return (
                                                <div
                                                    key={stage.id}
                                                    className={`p-3.5 rounded-2xl border transition-all ${
                                                        isCurrent
                                                            ? 'border-2 border-[#22396F] bg-[#0D1C42]/5 shadow-sm'
                                                            : isPassed
                                                            ? 'border-emerald-200 bg-emerald-50/50'
                                                            : 'border-slate-200 bg-slate-50/50 opacity-70'
                                                    }`}
                                                >
                                                    <div className="flex items-center justify-between gap-2 mb-1.5">
                                                        <div className="flex items-center gap-2">
                                                            <div
                                                                className={`h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold ${
                                                                    isPassed
                                                                        ? 'bg-emerald-500 text-white'
                                                                        : isCurrent
                                                                        ? 'bg-[#22396F] text-[#FCF1D0]'
                                                                        : 'bg-slate-200 text-slate-600'
                                                                }`}
                                                            >
                                                                {isPassed ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                                                            </div>
                                                            <span className="font-bold text-xs text-slate-900">
                                                                {stage.name}
                                                            </span>
                                                        </div>

                                                        {isCurrent && (
                                                            <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#22396F] text-[#FCF1D0]">
                                                                Now Active
                                                            </span>
                                                        )}
                                                        {isPassed && (
                                                            <span className="text-[10px] font-bold text-emerald-700">
                                                                Done
                                                            </span>
                                                        )}
                                                    </div>

                                                    {stage.description && (
                                                        <p className="text-[11px] text-slate-500 line-clamp-2 pl-8">
                                                            {stage.description}
                                                        </p>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Site Photos / Progress Snapshots */}
                        {photos.length > 0 && (
                            <div className="rounded-3xl border border-[#22396F]/30 bg-white p-6 sm:p-7 shadow-sm space-y-4">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h2 className="text-base sm:text-lg font-black text-[#010736] tracking-tight">
                                            Site &amp; Progress Photos
                                        </h2>
                                        <p className="text-xs text-slate-500">
                                            Visual updates and site photographs from our field team
                                        </p>
                                    </div>
                                    <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                                        {photos.length} {photos.length === 1 ? 'Photo' : 'Photos'}
                                    </span>
                                </div>

                                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                                    {photos.map((photo) => (
                                        <div
                                            key={photo.id}
                                            onClick={() => setSelectedPhoto(photo)}
                                            className="group relative aspect-square rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 cursor-pointer hover:border-[#22396F] transition-all shadow-2xs hover:shadow-md"
                                        >
                                            <img
                                                src={photo.file_path ? (photo.file_path.startsWith('http') ? photo.file_path : `/storage/${photo.file_path}`) : ''}
                                                alt={photo.caption || photo.file_name}
                                                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                                                loading="lazy"
                                            />
                                            {photo.caption && (
                                                <div className="absolute inset-x-0 bottom-0 bg-[#010736]/80 text-[#FCF1D0] p-2 text-[10px] font-medium truncate backdrop-blur-xs">
                                                    {photo.caption}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Customer Support & Contact Box */}
                        <div className="rounded-3xl border border-[#22396F]/30 bg-white p-6 sm:p-7 shadow-sm space-y-3">
                            <h2 className="text-base font-black text-[#010736] tracking-tight">
                                Have Questions Regarding Your Order?
                            </h2>
                            <p className="text-xs text-slate-600 leading-relaxed">
                                Our project managers and signage specialists are available during business hours. Please reference order number <strong>{job.job_number}</strong> when contacting us.
                            </p>

                            <div className="pt-2 flex flex-wrap gap-2.5">
                                <a
                                    href={`mailto:admin@hscreations.com.au?subject=Order Inquiry - ${job.job_number} (${job.title})`}
                                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#22396F] hover:bg-[#010736] text-[#FCF1D0] text-xs font-bold transition-colors"
                                >
                                    <Mail className="h-4 w-4" />
                                    <span>Email Support Team</span>
                                </a>
                                {job.location && (
                                    <a
                                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(job.location)}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
                                    >
                                        <MapPin className="h-4 w-4 text-[#22396F]" />
                                        <span>View Site Map</span>
                                        <ExternalLink className="h-3 w-3 opacity-60" />
                                    </a>
                                )}
                            </div>
                        </div>
                    </>
                )}
            </main>

            {/* Lightbox for customer photo preview */}
            {selectedPhoto && (
                <PhotoLightbox
                    open={!!selectedPhoto}
                    onClose={() => setSelectedPhoto(null)}
                    attachment={selectedPhoto}
                />
            )}

            {/* Footer */}
            <footer className="max-w-4xl mx-auto px-4 py-8 text-center text-xs text-slate-500 border-t border-slate-200/80 mt-8 space-y-1">
                <div className="font-bold text-[#010736]">HS Creations Pty Ltd</div>
                <div>Sydney, NSW Australia &bull; Premium Signage, Fabrication &amp; Print Solutions</div>
                <div className="text-[11px] text-slate-400">Secure Live Job Tracking Portal</div>
            </footer>
        </div>
    );
}
