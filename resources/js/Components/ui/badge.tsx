import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { JobPriority, JobStatus } from '@/types';

const badgeVariants = cva(
    'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
    {
        variants: {
            variant: {
                default:
                    'border-transparent bg-primary/10 text-primary hover:bg-primary/20',
                secondary:
                    'border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80',
                destructive:
                    'border-transparent bg-destructive/15 text-destructive hover:bg-destructive/25',
                outline: 'text-foreground border-border',
                success:
                    'border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
                warning:
                    'border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-400',
                info: 'border-blue-500/20 bg-blue-500/10 text-blue-600 dark:text-blue-400',
                purple: 'border-purple-500/20 bg-purple-500/10 text-purple-600 dark:text-purple-400',
            },
        },
        defaultVariants: {
            variant: 'default',
        },
    }
);

export interface BadgeProps
    extends React.HTMLAttributes<HTMLDivElement>,
        VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
    return (
        <div className={cn(badgeVariants({ variant }), className)} {...props} />
    );
}

export function StatusBadge({ status }: { status: JobStatus }) {
    switch (status) {
        case 'lead':
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#0D1C42]/10 text-[#010736] dark:bg-[#0D1C42] dark:text-[#FCF1D0] border border-[#22396F]/30">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#22396F] animate-ping" />
                    New Lead
                </span>
            );
        case 'pending':
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#FCF1D0] text-[#010736] dark:bg-[#0D1C42] dark:text-[#FCF1D0] border border-[#22396F]/40">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#22396F] animate-pulse" />
                    Pending
                </span>
            );
        case 'in_progress':
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#22396F]/15 text-[#22396F] dark:bg-[#22396F]/40 dark:text-[#FCF1D0] border border-[#22396F]/40">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#22396F] animate-pulse" />
                    In Progress
                </span>
            );
        case 'completed':
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#22396F] text-[#FCF1D0] border border-[#22396F]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#FCF1D0]" />
                    Completed
                </span>
            );
        case 'on_hold':
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#0D1C42]/20 text-[#010736] dark:bg-[#010736] dark:text-[#FCF1D0] border border-[#0D1C42]/40">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#FCF1D0]" />
                    On Hold
                </span>
            );
        case 'cancelled':
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                    Cancelled
                </span>
            );
        default:
            return <Badge>{status}</Badge>;
    }
}

export function PriorityBadge({ priority }: { priority: JobPriority }) {
    switch (priority) {
        case 'urgent':
            return (
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold tracking-wide uppercase bg-[#010736] text-[#FCF1D0] dark:bg-[#22396F] dark:text-[#FCF1D0] shadow-sm">
                    Urgent
                </span>
            );
        case 'high':
            return (
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-[#22396F]/20 text-[#22396F] dark:bg-[#22396F]/60 dark:text-[#FCF1D0] border border-[#22396F]/40">
                    High
                </span>
            );
        case 'medium':
            return (
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-[#0D1C42]/15 text-[#0D1C42] dark:bg-[#0D1C42]/60 dark:text-[#FCF1D0] border border-[#0D1C42]/30">
                    Medium
                </span>
            );
        case 'low':
            return (
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-[#FCF1D0] text-[#010736] border border-[#22396F]/30">
                    Low
                </span>
            );
        default:
            return <Badge>{priority}</Badge>;
    }
}

export { Badge, badgeVariants };
