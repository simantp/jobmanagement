import React, { useState, useMemo } from 'react';
import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { JobTicket, User, WorkflowStage } from '@/types';
import {
    Layers,
    ChevronRight,
    SlidersHorizontal,
} from 'lucide-react';
import { motion } from 'framer-motion';

interface AdminDashboardProps {
    stats: {
        total: number;
        leads?: number;
        pending: number;
        in_progress: number;
        completed: number;
        on_hold: number;
        urgent: number;
    };
    recentJobs: JobTicket[];
    staffWorkload: (User & {
        total_assigned: number;
        active_assigned: number;
        completed_assigned: number;
    })[];
    workflowStages?: WorkflowStage[];
}

export default function AdminDashboard({
    stats,
    recentJobs,
    staffWorkload,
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

    return (
        <AppLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-2xl font-black tracking-tight text-foreground">
                                <span className="text-[#B54745]">HS </span>
                                <span className="text-[#C78F57]">Creations</span>
                                <span className="ml-2 font-bold text-xl text-foreground">Operations Command</span>
                            </h1>
                            <span className="px-2 py-0.5 rounded-full bg-[#B54745]/10 text-[#B54745] dark:text-[#C75B59] text-xs font-semibold border border-[#B54745]/20">
                                Admin Portal
                            </span>
                        </div>
                        <p className="text-sm text-muted-foreground mt-0.5">
                            Real-time status of job dispatches, client SLA targets, and staff capacity.
                        </p>
                    </div>
                </div>
            }
        >
            <Head title="Admin Dashboard - JobPulse" />

            <div className="space-y-8">
                {/* Workflow Stages Pipeline Section */}
                {workflowStages.length > 0 && (
                    <motion.div
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.15, duration: 0.3 }}
                        className="space-y-4 rounded-3xl border border-border/80 bg-card/60 backdrop-blur-xs p-5 sm:p-6 shadow-xs"
                    >
                        {/* Header */}
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <div className="h-10 w-10 rounded-2xl bg-[#1F3345] text-[#C78F57] flex items-center justify-center shadow-md shadow-black/20 shrink-0">
                                    <Layers className="h-5 w-5" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <h2 className="text-lg font-black tracking-tight text-foreground">
                                            Workflow Stages Pipeline
                                        </h2>
                                        <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-bold">
                                            {workflowStages.length} Stages
                                        </span>
                                        <span className="px-2 py-0.5 rounded-full bg-muted text-muted-foreground text-xs font-medium">
                                            {totalJobsInStages} {totalJobsInStages === 1 ? 'Job' : 'Jobs'} in Pipeline
                                        </span>
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        Live job volume and distribution across production, dispatch, and delivery stages. Click any stage to filter jobs.
                                    </p>
                                </div>
                            </div>

                            {/* Controls: Filter toggle & Stage settings link */}
                            <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                                <div className="inline-flex items-center p-1 rounded-xl bg-muted/70 border border-border/60 text-xs font-semibold">
                                    <button
                                        type="button"
                                        onClick={() => setStageFilter('all')}
                                        className={`px-3 py-1 rounded-lg transition-all ${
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
                                        className={`px-3 py-1 rounded-lg transition-all ${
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
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-background hover:bg-muted text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors shadow-2xs"
                                    title="Manage and reorder workflow stages"
                                >
                                    <SlidersHorizontal className="h-3.5 w-3.5" />
                                    <span className="hidden sm:inline">Configure</span>
                                </Link>
                            </div>
                        </div>

                        {/* Horizontal Visual Pipeline Segmented Bar */}
                        {totalJobsInStages > 0 && (
                            <div className="space-y-1.5 pt-1">
                                <div className="h-3 w-full flex rounded-full overflow-hidden bg-muted/60 p-0.5 gap-0.5 border border-border/40">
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
                                                    backgroundColor: stage.color || '#EA580C',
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
                            <div className="py-8 text-center text-xs text-muted-foreground rounded-2xl border border-dashed border-border">
                                No stages currently have active jobs assigned. Switch to "All Stages" to view all {workflowStages.length} stages.
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
                                {displayedStages.map((stage, idx) => {
                                    const jobCount = stage.jobs_count || 0;
                                    const hasJobs = jobCount > 0;
                                    const stageColor = stage.color || '#EA580C';

                                    return (
                                        <Link
                                            key={stage.id}
                                            href={route('jobs.index', { stage_id: stage.id })}
                                            className="group relative flex flex-col justify-between p-3.5 rounded-2xl border border-border/70 bg-background/80 hover:bg-background hover:border-primary/50 hover:shadow-md transition-all duration-200 overflow-hidden"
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
                                            <div className="pl-2 pt-2 pb-1">
                                                <h3
                                                    className="text-xs sm:text-sm font-bold text-foreground line-clamp-1 group-hover:text-primary transition-colors"
                                                    title={stage.name}
                                                >
                                                    {stage.name}
                                                </h3>
                                                {stage.description && (
                                                    <p
                                                        className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5"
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
                )}
            </div>
        </AppLayout>
    );
}
