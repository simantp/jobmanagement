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

    const completedStage = useMemo(() => {
        return workflowStages.find(
            (s) => s.slug === 'job-completed' || s.name?.toLowerCase() === 'job completed'
        );
    }, [workflowStages]);
    const completedStageId = completedStage?.id;

    const totalJobsInStages = useMemo(() => {
        return workflowStages.reduce((acc, s) => acc + (s.jobs_count || 0), 0);
    }, [workflowStages]);

    const stagesWithJobs = useMemo(() => {
        return workflowStages.filter((s) => (s.jobs_count || 0) > 0);
    }, [workflowStages]);

    const displayedStages = stageFilter === 'with_jobs' ? stagesWithJobs : workflowStages;

    return (
        <AppLayout>
            <Head title="Workflow Pipeline - HS Creations" />

            <div className="max-w-7xl mx-auto space-y-6">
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
                                    const isCompleted = stage.slug === 'job-completed' || (completedStageId && stage.id === completedStageId);
                                    const targetHref = isCompleted
                                        ? route('jobs.index', { stage_id: stage.id, tab: 'completed' })
                                        : route('jobs.index', { stage_id: stage.id, tab: 'active' });

                                    return (
                                        <Link
                                            key={stage.id}
                                            href={targetHref}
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
                                const isCompleted = stage.slug === 'job-completed' || (completedStageId && stage.id === completedStageId);
                                const targetHref = isCompleted
                                    ? route('jobs.index', { stage_id: stage.id, tab: 'completed' })
                                    : route('jobs.index', { stage_id: stage.id, tab: 'active' });

                                return (
                                    <Link
                                        key={stage.id}
                                        href={targetHref}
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
