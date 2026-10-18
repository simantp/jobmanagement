import React, { useEffect } from 'react';
import { JobAttachment } from '@/types';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from './ui/dialog';
import {
    X,
    Download,
    ExternalLink,
    ChevronLeft,
    ChevronRight,
    Copy,
    Check,
    Hash,
    Sparkles,
} from 'lucide-react';
import { Link } from '@inertiajs/react';

interface PhotoLightboxProps {
    attachment: JobAttachment | null;
    open: boolean;
    onClose: () => void;
    onPrev?: () => void;
    onNext?: () => void;
    hasPrev?: boolean;
    hasNext?: boolean;
}

export function PhotoLightbox({
    attachment,
    open,
    onClose,
    onPrev,
    onNext,
    hasPrev = false,
    hasNext = false,
}: PhotoLightboxProps) {
    const [copied, setCopied] = React.useState(false);

    useEffect(() => {
        if (!open) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'ArrowLeft' && hasPrev && onPrev) {
                e.preventDefault();
                onPrev();
            } else if (e.key === 'ArrowRight' && hasNext && onNext) {
                e.preventDefault();
                onNext();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [open, hasPrev, hasNext, onPrev, onNext]);

    if (!attachment) return null;

    const job = attachment.job_ticket;
    const photoNumber = attachment.photo_number || `${attachment.job_ticket_id}.${attachment.photo_index || 1}`;
    const jobUrl = job
        ? route(job.status === 'lead' ? 'leads.show' : 'jobs.show', job.id) + `?focus_photo=${attachment.id}#photo-${attachment.id}`
        : route('jobs.show', attachment.job_ticket_id) + `?focus_photo=${attachment.id}#photo-${attachment.id}`;

    const handleCopyId = () => {
        navigator.clipboard.writeText(photoNumber);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="max-w-5xl p-0 bg-neutral-950/95 border-neutral-800 text-white overflow-hidden rounded-2xl shadow-2xl backdrop-blur-2xl">
                <DialogTitle className="sr-only">
                    Photo {photoNumber} - {attachment.caption || attachment.file_name}
                </DialogTitle>
                <DialogDescription className="sr-only">
                    Photo viewer for Job #{job?.job_number || attachment.job_ticket_id}
                </DialogDescription>

                <div className="relative flex flex-col items-center">
                    {/* Clean Top Bar: Image ID, Caption, and Close Button */}
                    <div className="w-full flex items-center justify-between px-4 py-3 bg-neutral-900/95 border-b border-neutral-800 z-20 gap-3">
                        <div className="flex items-center gap-2.5 flex-wrap min-w-0 flex-1">
                            <span className="font-mono text-xs font-black px-2.5 py-1 rounded-md bg-[#22396F] text-[#FCF1D0] shadow-sm flex items-center gap-1 shrink-0">
                                <Hash className="h-3.5 w-3.5" />
                                {photoNumber}
                            </span>

                            <button
                                type="button"
                                onClick={handleCopyId}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium text-neutral-300 hover:text-white bg-neutral-800/80 hover:bg-neutral-800 transition-colors shrink-0"
                                title="Copy Photo ID"
                            >
                                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                                <span>{copied ? 'Copied' : 'Copy ID'}</span>
                            </button>

                            {/* Prominent Caption at Top */}
                            {attachment.caption ? (
                                <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-black/60 border border-neutral-700/80 text-xs text-[#FCF1D0] font-medium max-w-full sm:max-w-xl md:max-w-2xl truncate shadow-inner">
                                    <Sparkles className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                                    <span className="text-[11px] font-bold uppercase text-neutral-400 tracking-wider shrink-0">Caption:</span>
                                    <span className="truncate font-semibold text-white" title={attachment.caption}>{attachment.caption}</span>
                                </div>
                            ) : (
                                <span className="text-xs text-neutral-400 italic truncate" title={attachment.file_name}>
                                    {attachment.file_name}
                                </span>
                            )}
                        </div>

                        {/* Top Action Buttons: Show in Job, Download, and Close */}
                        <div className="flex items-center gap-2 shrink-0">
                            <Link
                                href={jobUrl}
                                onClick={onClose}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-[#22396F] hover:bg-[#0D1C42] text-[#FCF1D0] shadow-sm transition-all border border-[#FCF1D0]/20"
                                title="Open this photo inside the job ticket"
                            >
                                <ExternalLink className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">Show in Job</span>
                            </Link>

                            <a
                                href={attachment.url}
                                download={`${photoNumber}-${attachment.file_name}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-neutral-800 hover:bg-neutral-700 text-white transition-colors border border-neutral-700"
                                title="Download full photo"
                            >
                                <Download className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">Download</span>
                            </a>

                            <button
                                onClick={onClose}
                                className="h-8 w-8 rounded-full bg-neutral-800 text-neutral-300 flex items-center justify-center hover:bg-neutral-700 hover:text-white transition-colors"
                                title="Close"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                    </div>

                    {/* Image Area in Full with Navigation Controls */}
                    <div className="relative w-full h-[78vh] flex items-center justify-center overflow-hidden bg-black/95 p-3">
                        {hasPrev && onPrev && (
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onPrev();
                                }}
                                className="absolute left-3 top-1/2 -translate-y-1/2 z-20 h-10 w-10 rounded-full bg-black/70 hover:bg-black/90 text-white flex items-center justify-center backdrop-blur-md transition-all border border-neutral-800 hover:scale-105"
                                title="Previous photo (Left arrow)"
                            >
                                <ChevronLeft className="h-6 w-6" />
                            </button>
                        )}

                        <img
                            src={attachment.url}
                            alt={attachment.caption || attachment.file_name}
                            className="max-h-full max-w-full object-contain select-none shadow-2xl rounded-lg"
                        />

                        {hasNext && onNext && (
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onNext();
                                }}
                                className="absolute right-3 top-1/2 -translate-y-1/2 z-20 h-10 w-10 rounded-full bg-black/70 hover:bg-black/90 text-white flex items-center justify-center backdrop-blur-md transition-all border border-neutral-800 hover:scale-105"
                                title="Next photo (Right arrow)"
                            >
                                <ChevronRight className="h-6 w-6" />
                            </button>
                        )}
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

