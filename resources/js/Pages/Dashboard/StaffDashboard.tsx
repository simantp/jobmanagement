import React, { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { JobTicket, JobStatus, User } from '@/types';
import { JobCard } from '@/Components/JobCard';
import { CreateJobModal } from '@/Components/CreateJobModal';
import { Button } from '@/Components/ui/button';
import {
    Briefcase,
    Clock,
    CheckCircle2,
    AlertTriangle,
    Zap,
    ArrowUpRight,
    Sparkles,
    Plus,
} from 'lucide-react';
import { motion } from 'framer-motion';

interface StaffDashboardProps {
    stats: {
        total: number;
        active?: number;
        leads?: number;
        pending: number;
        in_progress: number;
        completed: number;
        urgent: number;
    };
    myRecentJobs: JobTicket[];
    staffMembers?: User[];
}

export default function StaffDashboard({
    stats,
    myRecentJobs,
    staffMembers = [],
}: StaffDashboardProps) {
    const [selectedTab, setSelectedTab] = useState<'all' | 'lead' | 'in_progress' | 'pending' | 'completed'>('all');

    const filteredJobs = myRecentJobs.filter((job) => {
        if (selectedTab === 'all') return true;
        return job.status === selectedTab;
    });

    const statCards = [
        {
            title: 'Active Jobs',
            value: stats.active ?? (stats.pending + stats.in_progress),
            icon: Briefcase,
            color: 'text-[#22396F] dark:text-[#FCF1D0]',
            bg: 'bg-[#22396F]/10 dark:bg-[#22396F]/40',
            borderColor: 'border-l-4 border-l-[#22396F]',
            desc: 'Active work assigned to you',
            href: route('jobs.index', { scope: 'mine' }),
        },
        {
            title: 'New Leads',
            value: stats.leads || 0,
            icon: Sparkles,
            color: 'text-[#C78F57] dark:text-[#D8A46E]',
            bg: 'bg-[#C78F57]/15',
            borderColor: 'border-l-4 border-l-[#C78F57]',
            desc: 'On-site captured leads',
            href: route('leads.index', { scope: 'mine' }),
        },
        {
            title: 'In Progress',
            value: stats.in_progress,
            icon: Clock,
            color: 'text-[#22396F] dark:text-[#FCF1D0]',
            bg: 'bg-[#22396F]/15 dark:bg-[#22396F]/40',
            borderColor: 'border-l-4 border-l-[#22396F]',
            desc: 'Currently underway',
            href: route('jobs.index', { status: 'in_progress', scope: 'mine' }),
        },
        {
            title: 'Completed by You',
            value: stats.completed,
            icon: CheckCircle2,
            color: 'text-emerald-700 dark:text-emerald-400',
            bg: 'bg-emerald-500/15',
            borderColor: 'border-l-4 border-l-emerald-600',
            desc: 'Successfully finished',
            href: route('jobs.index', { status: 'completed', scope: 'mine' }),
        },
    ];

    return (
        <AppLayout>
            <Head title="Staff Field Operations - HS Creations" />

            <div className="space-y-6 max-w-7xl mx-auto">
                {/* 1. Top Greeting Ribbon matching WorkflowPro ("Hi, welcome back!") */}
                <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 p-5 sm:p-6 rounded-3xl bg-card border border-border shadow-xs">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-2">
                            <span>Hi, welcome back!</span>
                        </h1>
                        <p className="text-xs sm:text-sm text-muted-foreground mt-1">
                            Your active work orders, site assignments, and lead captures for today.
                        </p>
                    </div>

                    <div className="flex items-center gap-3 flex-wrap">
                        {/* New Lead / Job quick create */}
                        <CreateJobModal
                            staffMembers={staffMembers}
                            defaultStatus="lead"
                            trigger={
                                <button
                                    type="button"
                                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-bold shadow-sm transition-all cursor-pointer"
                                >
                                    <Plus className="h-4 w-4" />
                                    <span>New On-Site Lead</span>
                                </button>
                            }
                        />
                    </div>
                </div>

                {/* Urgent Warning Banner if any urgent jobs */}
                {stats.urgent > 0 && (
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
                                    {stats.urgent} Urgent {stats.urgent === 1 ? 'Job' : 'Jobs'} Require Immediate Action
                                </h4>
                                <p className="text-xs text-muted-foreground">
                                    High priority SLA ticket assigned to your queue.
                                </p>
                            </div>
                        </div>
                        <Link href={route('jobs.index', { priority: 'urgent', scope: 'mine' })}>
                            <Button size="sm" variant="destructive">
                                View Urgent
                            </Button>
                        </Link>
                    </motion.div>
                )}

                {/* KPI Metrics */}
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
                                    transition={{ delay: idx * 0.08, duration: 0.3 }}
                                    whileHover={{ y: -3, transition: { duration: 0.15 } }}
                                    className={`rounded-2xl border border-border/80 bg-card p-5 shadow-sm group-hover:border-primary/50 group-hover:shadow-md transition-all ${card.borderColor || ''}`}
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

                {/* Job List with Filter Tabs inside Separated Card Container */}
                <div className="space-y-4 rounded-3xl border border-border bg-card p-5 sm:p-6 shadow-xs">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-black tracking-tight text-foreground">
                                Assigned Tasks & Leads
                            </h2>
                            <p className="text-xs text-muted-foreground mt-0.5">
                                Click any job to view details, timeline notes, and site photos
                            </p>
                        </div>

                        {/* Interactive Pill Tabs */}
                        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-secondary/80 border border-border self-start sm:self-auto">
                            {(
                                [
                                    { key: 'all', label: 'All Jobs' },
                                    { key: 'lead', label: '✨ Leads' },
                                    { key: 'in_progress', label: 'In Progress' },
                                    { key: 'pending', label: 'Pending' },
                                    { key: 'completed', label: 'Completed' },
                                ] as const
                            ).map((tab) => (
                                <button
                                    key={tab.key}
                                    onClick={() => setSelectedTab(tab.key)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 cursor-pointer ${
                                        selectedTab === tab.key
                                            ? 'bg-card text-foreground shadow-2xs font-bold'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {filteredJobs.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-border p-12 text-center bg-secondary/30">
                            <div className="h-12 w-12 rounded-2xl bg-secondary mx-auto flex items-center justify-center text-muted-foreground mb-3">
                                <Briefcase className="h-6 w-6" />
                            </div>
                            <h3 className="text-sm font-semibold text-foreground">No jobs in this filter</h3>
                            <p className="text-xs text-muted-foreground mt-1">
                                Check back soon or switch the filter tab above.
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {filteredJobs.map((job) => (
                                <JobCard key={job.id} job={job} canQuickUpdateStatus={true} />
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
