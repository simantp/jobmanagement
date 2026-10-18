import React, { useState, useMemo } from 'react';
import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { JobTicket, User, WorkflowStage } from '@/types';
import { CreateJobModal } from '@/Components/CreateJobModal';
import {
    Layers,
    ChevronRight,
    SlidersHorizontal,
    Plus,
    Briefcase,
    Clock,
    CheckCircle2,
    AlertTriangle,
    Sparkles,
} from 'lucide-react';
import { motion } from 'framer-motion';

interface AdminDashboardProps {
    stats?: {
        total: number;
        active?: number;
        leads?: number;
        pending: number;
        in_progress: number;
        completed: number;
        on_hold: number;
        urgent: number;
    };
    recentJobs?: JobTicket[];
    staffWorkload?: (User & {
        total_assigned: number;
        active_assigned: number;
        completed_assigned: number;
    })[];
    staffMembers?: User[];
    workflowStages?: WorkflowStage[];
}

export default function AdminDashboard({
    stats,
    staffMembers = [],
    workflowStages = [],
}: AdminDashboardProps) {
    const [stageFilter, setStageFilter] = useState<'all' | 'with_jobs'>('all');

    const totalJobsInStages = useMemo(() => {
        return workflowStages.reduce((acc, s) => acc + (s.jobs_count || 0), 0);
    }, [workflowStages]);

    const stagesWithJobs = useMemo(() => {
        return workflowStages.filter((s) => (s.jobs_count || 0) > 0);
    }, [workflowStages]);

    const displayedStages = stageFilter === 'with_jobs' ? stagesWithJobs : workflowStages;

    const statCards = [
        {
            title: 'Active Jobs',
            value: stats?.active ?? (stats ? stats.pending + stats.in_progress + stats.on_hold : 0),
            icon: Briefcase,
            color: 'text-[#22396F] dark:text-[#FCF1D0]',
            bg: 'bg-[#22396F]/10 dark:bg-[#22396F]/40',
            borderColor: 'border-l-4 border-l-[#22396F]',
            desc: 'Active production & dispatch orders',
            href: route('jobs.index'),
        },
        {
            title: 'New Leads',
            value: stats?.leads ?? 0,
            icon: Sparkles,
            color: 'text-[#C78F57] dark:text-[#D8A46E]',
            bg: 'bg-[#C78F57]/15',
            borderColor: 'border-l-4 border-l-[#C78F57]',
            desc: 'Prospect inquiries & on-site surveys',
            href: route('leads.index'),
        },
        {
            title: 'In Progress',
            value: stats?.in_progress ?? 0,
            icon: Clock,
            color: 'text-[#22396F] dark:text-[#FCF1D0]',
            bg: 'bg-[#22396F]/15 dark:bg-[#22396F]/40',
            borderColor: 'border-l-4 border-l-[#22396F]',
            desc: 'Under active fabrication or site work',
            href: route('jobs.index', { status: 'in_progress' }),
        },
        {
            title: 'Completed',
            value: stats?.completed ?? 0,
            icon: CheckCircle2,
            color: 'text-emerald-700 dark:text-emerald-400',
            bg: 'bg-emerald-500/15',
            borderColor: 'border-l-4 border-l-emerald-600',
            desc: 'Successfully delivered & installed',
            href: route('jobs.index', { status: 'completed' }),
        },
    ];

    return (
        <AppLayout>
            <Head title="Workflow Pipeline - HS Creations" />

            <div className="max-w-7xl mx-auto space-y-6">
                {/* Urgent Warning Banner if any urgent jobs */}
                {Boolean(stats?.urgent && stats.urgent > 0) && (
                    <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex items-center justify-between p-4 rounded-2xl bg-destructive/10 border border-destructive/30 text-destructive"
                    >
                        <div className="flex items-center gap-3">
                            <div className="h-9 w-9 rounded-xl bg-destructive text-white flex items-center justify-center font-bold">
                                <AlertTriangle className="h-5 w-5" />
                            </div>
                            <div>
                                <h4 className="text-sm font-bold text-foreground">
                                    {stats?.urgent} Urgent {stats?.urgent === 1 ? 'Job' : 'Jobs'} Require Immediate Action
                                </h4>
                                <p className="text-xs text-muted-foreground">
                                    High priority SLA ticket in progress.
                                </p>
                            </div>
                        </div>
                        <Link href={route('jobs.index', { priority: 'urgent' })}>
                            <button
                                type="button"
                                className="px-3.5 py-1.5 rounded-xl bg-destructive text-destructive-foreground text-xs font-bold hover:bg-destructive/90 transition-colors cursor-pointer"
                            >
                                View Urgent
                            </button>
                        </Link>
                    </motion.div>
                )}

                {/* Top KPI Metrics Cards Ribbon */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {statCards.map((card, idx) => {
                        const Icon = card.icon;
                        return (
                            <Link
                                key={card.title}
                                href={card.href}
                                className="block group transition-all duration-200 cursor-pointer"
                            >
                                <motion.div
                                    initial={{ opacity: 0, y: 15 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: idx * 0.05, duration: 0.25 }}
                                    whileHover={{ y: -2, transition: { duration: 0.15 } }}
                                    className={`rounded-2xl border border-border bg-card p-5 shadow-xs group-hover:border-primary/50 group-hover:shadow-md transition-all ${card.borderColor || ''}`}
                                >
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider group-hover:text-foreground transition-colors">
                                            {card.title}
                                        </span>
                                        <div
                                            className={`h-9 w-9 rounded-xl ${card.bg} ${card.color} flex items-center justify-center group-hover:scale-110 transition-transform`}
                                        >
                                            <Icon className="h-4 w-4" />
                                        </div>
                                    </div>
                                    <div className="mt-3 flex items-baseline gap-2">
                                        <span className="text-3xl font-extrabold tracking-tight text-foreground">
                                            {card.value}
                                        </span>
                                        <span className="text-xs text-muted-foreground">{card.desc}</span>
                                    </div>
                                </motion.div>
                            </Link>
                        );
                    })}
                </div>

                {/* Workflow Stages Pipeline Section */}
                <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25 }}
                    className="space-y-5 rounded-3xl border border-border bg-card p-5 sm:p-7 shadow-xs"
                >
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="h-11 w-11 rounded-2xl bg-[#010736] text-[#FCF1D0] flex items-center justify-center shadow-xs shrink-0 border border-border/40">
                                <Layers className="h-5 w-5" />
                            </div>
                            <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                    <h1 className="text-xl sm:text-2xl font-black tracking-tight text-foreground">
                                        Workflow Stages Pipeline
                                    </h1>
                                    <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-bold">
                                        {workflowStages.length} Stages
                                    </span>
                                    <span className="px-2.5 py-0.5 rounded-full bg-secondary text-foreground text-xs font-semibold">
                                        {totalJobsInStages} {totalJobsInStages === 1 ? 'Job' : 'Jobs'} in Pipeline
                                    </span>
                                </div>
                                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                                    Live job volume and distribution across production, dispatch, and delivery stages. Click any stage to filter jobs.
                                </p>
                            </div>
                        </div>

                        {/* Controls: Filter toggle, Configure stages, and Add Job CTA */}
                        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                            <div className="inline-flex items-center p-1 rounded-xl bg-muted/70 border border-border/60 text-xs font-semibold">
                                <button
                                    type="button"
                                    onClick={() => setStageFilter('all')}
                                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                                        stageFilter === 'all'
                                            ? 'bg-background text-foreground shadow-2xs font-bold'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    All Stages ({workflowStages.length})
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setStageFilter('with_jobs')}
                                    className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                                        stageFilter === 'with_jobs'
                                            ? 'bg-background text-foreground shadow-2xs font-bold'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    Active Only ({stagesWithJobs.length})
                                </button>
                            </div>

                            <Link
                                href={route('workflow-stages.index')}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-background hover:bg-muted text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors shadow-2xs"
                                title="Manage and reorder workflow stages"
                            >
                                <SlidersHorizontal className="h-3.5 w-3.5" />
                                <span className="hidden sm:inline">Configure</span>
                            </Link>

                            <CreateJobModal
                                staffMembers={staffMembers}
                                trigger={
                                    <button
                                        type="button"
                                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold shadow-xs transition-all cursor-pointer"
                                    >
                                        <Plus className="h-4 w-4" />
                                        <span>Add Job</span>
                                    </button>
                                }
                            />
                        </div>
                    </div>

                    {/* Horizontal Visual Pipeline Segmented Bar */}
                    {totalJobsInStages > 0 && (
                        <div className="space-y-1.5 pt-1">
                            <div className="h-3.5 w-full flex rounded-full overflow-hidden bg-muted/60 p-0.5 gap-0.5 border border-border/40">
                                {workflowStages.map((stage) => {
                                    const count = stage.jobs_count || 0;
                                    if (count === 0) return null;
                                    const percent = Math.max((count / totalJobsInStages) * 100, 3);
                                    return (
                                        <Link
                                            key={stage.id}
                                            href={route('jobs.index', { stage_id: stage.id })}
                                            style={{
                                                width: `${percent}%`,
                                                backgroundColor: stage.color || '#22396F',
                                            }}
                                            className="h-full rounded-full transition-all hover:opacity-85 hover:scale-y-125 cursor-pointer relative group"
                                            title={`${stage.name}: ${count} ${count === 1 ? 'job' : 'jobs'}`}
                                        />
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Workflow Stages Cards Grid */}
                    {displayedStages.length === 0 ? (
                        <div className="py-12 text-center text-xs text-muted-foreground rounded-2xl border border-dashed border-border">
                            {workflowStages.length === 0
                                ? "No workflow stages configured yet. Click 'Configure' to set up your workflow stages."
                                : `No stages currently have active jobs assigned. Switch to "All Stages" to view all ${workflowStages.length} stages.`}
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                            {displayedStages.map((stage, idx) => {
                                const jobCount = stage.jobs_count || 0;
                                const hasJobs = jobCount > 0;
                                const stageColor = stage.color || '#22396F';

                                return (
                                    <Link
                                        key={stage.id}
                                        href={route('jobs.index', { stage_id: stage.id })}
                                        className="group relative flex flex-col justify-between p-4 rounded-2xl border border-border/70 bg-background/80 hover:bg-background hover:border-primary/50 hover:shadow-md transition-all duration-200 overflow-hidden"
                                    >
                                        {/* Left Accent Color Indicator */}
                                        <div
                                            className="absolute left-0 top-0 bottom-0 w-1.5 transition-all group-hover:w-2.5"
                                            style={{ backgroundColor: stageColor }}
                                        />

                                        {/* Top row: Stage sequence badge + Job Count Pill */}
                                        <div className="flex items-center justify-between gap-2 pl-2">
                                            <div className="flex items-center gap-1.5">
                                                <span
                                                    className="h-2 w-2 rounded-full"
                                                    style={{ backgroundColor: stageColor }}
                                                />
                                                <span className="text-[11px] font-mono font-bold text-muted-foreground">
                                                    #{idx + 1}
                                                </span>
                                            </div>

                                            <span
                                                className={`px-2.5 py-0.5 rounded-full text-xs font-black transition-all ${
                                                    hasJobs
                                                        ? 'shadow-xs text-white'
                                                        : 'bg-muted/70 text-muted-foreground font-semibold'
                                                }`}
                                                style={
                                                    hasJobs
                                                        ? {
                                                              backgroundColor: stageColor,
                                                          }
                                                        : undefined
                                                }
                                            >
                                                {jobCount} {jobCount === 1 ? 'Job' : 'Jobs'}
                                            </span>
                                        </div>

                                        {/* Middle: Stage Name */}
                                        <div className="pl-2 pt-2.5 pb-2">
                                            <h3
                                                className="text-xs sm:text-sm font-bold text-foreground line-clamp-1 group-hover:text-primary transition-colors"
                                                title={stage.name}
                                            >
                                                {stage.name}
                                            </h3>
                                            {stage.description && (
                                                <p
                                                    className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5"
                                                    title={stage.description}
                                                >
                                                    {stage.description}
                                                </p>
                                            )}
                                        </div>

                                        {/* Bottom Action Footer */}
                                        <div className="pl-2 pt-2 border-t border-border/40 flex items-center justify-between text-[11px] text-muted-foreground group-hover:text-foreground">
                                            <span className="font-medium">
                                                {hasJobs ? 'View active work' : 'No active jobs'}
                                            </span>
                                            <ChevronRight className="h-3.5 w-3.5 transform group-hover:translate-x-1 transition-transform text-muted-foreground group-hover:text-primary" />
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    )}
                </motion.div>
            </div>
        </AppLayout>
    );
}
