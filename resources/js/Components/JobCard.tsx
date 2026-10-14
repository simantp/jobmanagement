import React from 'react';
import { Link, router } from '@inertiajs/react';
import { JobTicket, JobStatus } from '@/types';
import { StatusBadge, PriorityBadge } from './ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import {
    Calendar,
    Clock,
    MapPin,
    ArrowUpRight,
    CheckCircle,
    UserCheck,
    MoreVertical,
    FileText,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { formatDate } from '@/lib/utils';
import confetti from 'canvas-confetti';

interface JobCardProps {
    job: JobTicket;
    canQuickUpdateStatus?: boolean;
}

export function JobCard({ job, canQuickUpdateStatus = true }: JobCardProps) {
    const handleStatusChange = (newStatus: JobStatus, e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();

        router.patch(
            route('jobs.update-status', job.id),
            { status: newStatus },
            {
                preserveScroll: true,
                onSuccess: () => {
                    if (newStatus === 'completed') {
                        confetti({
                            particleCount: 50,
                            spread: 60,
                            origin: { y: 0.7 },
                        });
                    }
                },
            }
        );
    };

    const getDaysCreated = (dateStr?: string | null) => {
        if (!dateStr) return 'Today';
        const created = new Date(dateStr);
        const now = new Date();
        const diffTime = Math.max(0, now.getTime() - created.getTime());
        const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
        if (diffDays === 0) return 'Today';
        if (diffDays === 1) return '1 day';
        return `${diffDays} days`;
    };

    const isLead = job.status === 'lead';
    const detailsRoute = isLead ? route('leads.show', job.id) : route('jobs.show', job.id);

    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            whileHover={{ y: -4, transition: { duration: 0.2 } }}
            onClick={() => router.visit(detailsRoute)}
            className="group relative flex flex-col justify-between rounded-2xl border border-border/80 bg-card p-5 shadow-sm hover:shadow-xl hover:shadow-primary/5 hover:border-primary/40 transition-all duration-300 cursor-pointer"
        >
            <div>
                {/* Header row: Job Number & Priority & Workflow Stage / Status */}
                <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-accent text-accent-foreground border border-border/60">
                            {job.job_number}
                        </span>
                        <PriorityBadge priority={job.priority} />
                        {job.team && (
                            <span
                                className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white shadow-xs inline-flex items-center gap-1"
                                style={{ backgroundColor: job.team.color || '#22396F' }}
                                title={`Assigned Team: ${job.team.name}`}
                            >
                                <span className="h-1.5 w-1.5 rounded-full bg-white" />
                                <span className="truncate max-w-[100px]">{job.team.name}</span>
                            </span>
                        )}
                    </div>
                    {job.current_stage ? (
                        <span
                            className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full text-white shadow-xs inline-flex items-center gap-1 shrink-0"
                            style={{ backgroundColor: job.current_stage.color || '#22396F' }}
                        >
                            <span className="h-1.5 w-1.5 rounded-full bg-white" />
                            {job.current_stage.name}
                        </span>
                    ) : (
                        <StatusBadge status={job.status} />
                    )}
                </div>

                {/* Title & Description */}
                <div className="block group-hover:text-primary transition-colors">
                    <h3 className="font-bold text-base leading-snug line-clamp-1 mb-1.5 flex items-center justify-between">
                        <span>{job.title}</span>
                        <ArrowUpRight className="h-4 w-4 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all text-primary shrink-0 ml-1" />
                    </h3>
                </div>

                <p className="text-xs text-muted-foreground line-clamp-2 mb-4 leading-relaxed">
                    {job.description || 'No detailed scope provided.'}
                </p>

                {/* Meta details: Client, Location, Due Date, Days Created */}
                <div className="space-y-1.5 text-xs text-muted-foreground mb-4">
                    <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground truncate">{job.client_name}</span>
                        {job.service_type && (
                            <span className="text-[11px] font-medium text-orange-600 dark:text-orange-400">
                                • {job.service_type}
                            </span>
                        )}
                    </div>

                    {job.location && (
                        <a
                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(job.location)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center gap-1.5 truncate hover:text-primary transition-colors"
                            title="Open in Maps"
                        >
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
                            <span className="truncate">{job.location}</span>
                        </a>
                    )}

                    <div className="flex items-center justify-between pt-1 text-[11px]">
                        <div className="flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70" />
                            <span>Created: <strong className="text-foreground">{getDaysCreated(job.created_at)}</strong></span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70" />
                            <span>Due: {formatDate(job.due_date)}</span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Footer row: Assignee Avatar & Quick Status Actions */}
            <div className="pt-3 border-t border-border/60 flex items-center justify-between gap-2">
                {/* Assignee */}
                <div className="flex items-center gap-2 min-w-0">
                    <Avatar className="h-7 w-7 text-[10px] shrink-0 overflow-hidden rounded-full">
                        <AvatarImage src={job.assigned_user?.avatar || undefined} alt={job.assigned_user?.name} className="object-cover h-full w-full" />
                        <AvatarFallback>
                            {job.assigned_user
                                ? job.assigned_user.name
                                      .split(' ')
                                      .map((n) => n[0])
                                      .join('')
                                      .toUpperCase()
                                      .substring(0, 2)
                                : 'UN'}
                        </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                        <p className="text-xs font-semibold truncate leading-tight">
                            {job.assigned_user ? job.assigned_user.name : 'Unassigned'}
                        </p>
                        <p className="text-[10px] text-muted-foreground truncate">
                            {job.assigned_user?.department || 'Standby queue'}
                        </p>
                    </div>
                </div>

                {/* Quick Status Selector */}
                {canQuickUpdateStatus && (
                    <div className="flex items-center gap-1">
                        {!isLead && (
                            job.status !== 'completed' ? (
                                <button
                                    onClick={(e) => handleStatusChange('completed', e)}
                                    title="Mark as Completed"
                                    className="inline-flex items-center justify-center h-7 w-7 rounded-lg text-muted-foreground hover:text-emerald-500 hover:bg-emerald-500/10 transition-colors"
                                >
                                    <CheckCircle className="h-4 w-4" />
                                </button>
                            ) : (
                                <button
                                    onClick={(e) => handleStatusChange('in_progress', e)}
                                    title="Re-open as In Progress"
                                    className="inline-flex items-center justify-center h-7 w-7 rounded-lg text-emerald-500 hover:bg-emerald-500/10 transition-colors"
                                >
                                    <CheckCircle className="h-4 w-4 fill-emerald-500/20" />
                                </button>
                            )
                        )}
                        <Link
                            href={detailsRoute}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center justify-center h-7 px-2 rounded-lg text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                        >
                            Details
                        </Link>
                    </div>
                )}
            </div>
        </motion.div>
    );
}
