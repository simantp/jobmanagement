import React, { useEffect } from 'react';
import { JobAttachment } from '@/types';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from './ui/dialog';
import {
    X,
    Download,
    User as UserIcon,
    Calendar,
    Briefcase,
    ExternalLink,
    ChevronLeft,
    ChevronRight,
    Copy,
    Check,
    MapPin,
    Hash,
    Sparkles,
} from 'lucide-react';
import { formatDate } from '@/lib/utils';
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
                    {/* Top Bar with Photo Identifier, Caption and Close button */}
                    <div className="w-full flex items-center justify-between px-4 py-2.5 bg-neutral-900/90 border-b border-neutral-800 z-20 gap-3">
                        <div className="flex items-center gap-2 flex-wrap min-w-0 flex-1">
                            <span className="font-mono text-xs font-black px-2.5 py-1 rounded-md bg-[#22396F] text-[#FCF1D0] shadow-sm flex items-center gap-1 shrink-0">
                                <Hash className="h-3.5 w-3.5" />
                                {photoNumber}
                            </span>
                            {job && (
                                <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-neutral-800 text-neutral-300 border border-neutral-700 shrink-0">
                                    {job.job_number}
                                </span>
                            )}
                            <button
                                type="button"
                                onClick={handleCopyId}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium text-neutral-400 hover:text-white bg-neutral-800/60 hover:bg-neutral-800 transition-colors shrink-0"
                                title="Copy Photo ID"
                            >
                                {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                                <span>{copied ? 'Copied' : 'Copy ID'}</span>
                            </button>

                            {/* Prominent Caption at Top */}
                            {attachment.caption ? (
                                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/60 border border-neutral-700/70 text-xs text-[#FCF1D0] font-medium max-w-full sm:max-w-md md:max-w-xl truncate shadow-inner">
                                    <Sparkles className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                                    <span className="text-[11px] font-bold uppercase text-neutral-400 tracking-wider shrink-0">Caption:</span>
                                    <span className="truncate font-semibold text-white" title={attachment.caption}>{attachment.caption}</span>
                                </div>
                            ) : (
                                <div className="hidden sm:flex items-center gap-1 text-xs text-neutral-400 truncate">
                                    <span className="truncate">{attachment.file_name}</span>
                                </div>
                            )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                            <button
                                onClick={onClose}
                                className="h-8 w-8 rounded-full bg-neutral-800 text-neutral-300 flex items-center justify-center hover:bg-neutral-700 hover:text-white transition-colors"
                                title="Close"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                    </div>

                    {/* Image Area with Navigation Controls */}
                    <div className="relative w-full max-h-[70vh] min-h-[300px] flex items-center justify-center overflow-hidden bg-black/95 p-2">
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
                            className="max-h-[68vh] max-w-full object-contain select-none shadow-2xl rounded-lg"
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

                    {/* Rich Bottom Meta & Action Panel */}
                    <div className="w-full p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-neutral-900/95 border-t border-neutral-800">
                        <div className="space-y-1.5 min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                                <p className="font-bold text-sm text-white truncate">
                                    {attachment.caption || attachment.file_name}
                                </p>
                                {job && (
                                    <span className="text-xs px-2 py-0.5 rounded-full bg-neutral-800 text-neutral-300 border border-neutral-700 truncate max-w-xs">
                                        Client: <strong className="text-white">{job.client_name}</strong>
                                    </span>
                                )}
                            </div>

                            {job?.title && (
                                <p className="text-xs text-neutral-400 truncate">
                                    {job.title}
                                </p>
                            )}

                            <div className="flex items-center gap-4 text-xs text-neutral-400 flex-wrap">
                                {attachment.user && (
                                    <span className="flex items-center gap-1.5">
                                        <UserIcon className="h-3.5 w-3.5 text-primary" />
                                        <span>Uploaded by: <strong className="text-neutral-200">{attachment.user.name}</strong></span>
                                    </span>
                                )}
                                <span className="flex items-center gap-1.5">
                                    <Calendar className="h-3.5 w-3.5" />
                                    {formatDate(attachment.created_at)}
                                </span>
                                {job?.location && (
                                    <span className="flex items-center gap-1 truncate max-w-xs">
                                        <MapPin className="h-3.5 w-3.5 text-neutral-500" />
                                        <span className="truncate">{job.location}</span>
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Interactive Action Controls */}
                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                            <Link
                                href={jobUrl}
                                onClick={onClose}
                                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#22396F] hover:bg-[#0D1C42] text-[#FCF1D0] shadow-sm transition-all"
                                title="Open this photo inside the original job work order (WhatsApp-style Show in conversation)"
                            >
                                <ExternalLink className="h-3.5 w-3.5" />
                                <span>Show in Job</span>
                            </Link>

                            <a
                                href={attachment.url}
                                download={`${photoNumber}-${attachment.file_name}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold bg-neutral-800 hover:bg-neutral-700 text-white transition-colors"
                            >
                                <Download className="h-3.5 w-3.5" />
                                <span>Download</span>
                            </a>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

