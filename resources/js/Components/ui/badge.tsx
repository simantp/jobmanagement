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
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#1F3345]/10 text-[#1F3345] dark:bg-[#1F3345]/40 dark:text-[#85ABAB] border border-[#1F3345]/20">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#C78F57] animate-ping" />
                    New Lead
                </span>
            );
        case 'pending':
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#C78F57]/15 text-[#C78F57] dark:text-[#D8A46E] border border-[#C78F57]/30">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#C78F57] animate-pulse" />
                    Pending
                </span>
            );
        case 'in_progress':
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#1F3345]/15 text-[#1F3345] dark:text-[#85ABAB] border border-[#1F3345]/30">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#85ABAB] animate-pulse" />
                    In Progress
                </span>
            );
        case 'completed':
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#85ABAB]/20 text-[#2C5252] dark:text-[#85ABAB] border border-[#85ABAB]/40">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#85ABAB]" />
                    Completed
                </span>
            );
        case 'on_hold':
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#C78F57]/20 text-[#855325] dark:text-[#D8A46E] border border-[#C78F57]/40">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#C78F57]" />
                    On Hold
                </span>
            );
        case 'cancelled':
            return (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#B54745]/15 text-[#B54745] dark:text-[#C75B59] border border-[#B54745]/30">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#B54745]" />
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
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold tracking-wide uppercase bg-[#B54745] text-white shadow-sm shadow-[#B54745]/30">
                    Urgent
                </span>
            );
        case 'high':
            return (
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-[#B54745]/15 text-[#B54745] dark:text-[#C75B59] border border-[#B54745]/30">
                    High
                </span>
            );
        case 'medium':
            return (
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-[#C78F57]/15 text-[#C78F57] dark:text-[#D8A46E] border border-[#C78F57]/30">
                    Medium
                </span>
            );
        case 'low':
            return (
                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-[#85ABAB]/15 text-[#2C5252] dark:text-[#85ABAB] border border-[#85ABAB]/30">
                    Low
                </span>
            );
        default:
            return <Badge>{priority}</Badge>;
    }
}

export { Badge, badgeVariants };
