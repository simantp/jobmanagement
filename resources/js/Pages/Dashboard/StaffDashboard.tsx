import React, { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { JobTicket, JobStatus, User } from '@/types';
import { JobCard } from '@/Components/JobCard';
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
            title: 'Assigned Work Orders',
            value: stats.total,
            icon: Briefcase,
            color: 'text-[#1F3345] dark:text-[#85ABAB]',
            bg: 'bg-[#1F3345]/10 dark:bg-[#1F3345]/40',
            borderColor: 'border-l-4 border-l-[#1F3345]',
            desc: 'Total assigned to you',
        },
        {
            title: 'New Leads',
            value: stats.leads || 0,
            icon: Sparkles,
            color: 'text-[#C78F57] dark:text-[#D8A46E]',
            bg: 'bg-[#C78F57]/15',
            borderColor: 'border-l-4 border-l-[#C78F57]',
            desc: 'On-site captured leads',
        },
        {
            title: 'In Progress',
            value: stats.in_progress,
            icon: Clock,
            color: 'text-[#1F3345] dark:text-[#85ABAB]',
            bg: 'bg-[#1F3345]/15 dark:bg-[#1F3345]/40',
            borderColor: 'border-l-4 border-l-[#1F3345]',
            desc: 'Currently underway',
        },
        {
            title: 'Completed by You',
            value: stats.completed,
            icon: CheckCircle2,
            color: 'text-[#2C5252] dark:text-[#85ABAB]',
            bg: 'bg-[#85ABAB]/20',
            borderColor: 'border-l-4 border-l-[#85ABAB]',
            desc: 'Successfully finished',
        },
    ];

    return (
        <AppLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-2xl font-black tracking-tight text-foreground">
                                <span className="text-[#B54745]">HS </span>
                                <span className="text-[#C78F57]">Creations</span>
                                <span className="ml-2 font-bold text-xl text-foreground">Field Operations</span>
                            </h1>
                            <span className="px-2 py-0.5 rounded-full bg-[#C78F57]/15 text-[#C78F57] dark:text-[#D8A46E] text-xs font-semibold border border-[#C78F57]/30">
                                Staff Portal
                            </span>
                        </div>
                        <p className="text-sm text-muted-foreground mt-0.5">
                            Create leads on-site, upload field photos, and log work hours.
                        </p>
                    </div>
                </div>
            }
        >
            <Head title="Staff Field Operations - HS Creations" />

            <div className="space-y-8">
                {/* Urgent Warning Banner if any urgent jobs */}
                {stats.urgent > 0 && (
                    <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex items-center justify-between p-4 rounded-2xl bg-[#B54745]/10 border border-[#B54745]/30 text-[#B54745] dark:text-[#C75B59]"
                    >
                        <div className="flex items-center gap-3">
                            <div className="h-9 w-9 rounded-xl bg-[#B54745] text-white flex items-center justify-center font-bold">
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
                            <motion.div
                                key={card.title}
                                initial={{ opacity: 0, y: 15 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.08, duration: 0.3 }}
                                whileHover={{ y: -3, transition: { duration: 0.15 } }}
                                className={`rounded-2xl border border-border/80 bg-card p-5 shadow-sm ${card.borderColor || ''}`}
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                                        {card.title}
                                    </span>
                                    <div
                                        className={`h-9 w-9 rounded-xl ${card.bg} ${card.color} flex items-center justify-center`}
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
                        );
                    })}
                </div>

                {/* Job List with Filter Tabs */}
                <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-bold text-foreground">
                                Assigned Tasks & Leads
                            </h2>
                            <p className="text-xs text-muted-foreground">
                                Click any job to view details, timeline notes, and site photos
                            </p>
                        </div>

                        {/* Interactive Pill Tabs */}
                        <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-secondary/80 border border-border/60 self-start sm:self-auto">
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
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 ${
                                        selectedTab === tab.key
                                            ? 'bg-card text-foreground shadow-sm'
                                            : 'text-muted-foreground hover:text-foreground'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {filteredJobs.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-border p-12 text-center bg-card/30">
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
