import React, { useMemo, useState } from 'react';
import { JobStageHistory, WorkflowStage } from '@/types';
import { formatDateTime } from '@/lib/utils';
import { Clock, History, CheckCircle2, PlayCircle, ChevronDown, UserCheck } from 'lucide-react';

interface JobStageHistoryTableProps {
    stageHistories?: JobStageHistory[];
    currentStage?: WorkflowStage | null;
    createdAt: string;
}

export const JobStageHistoryTable: React.FC<JobStageHistoryTableProps> = ({
    stageHistories = [],
    currentStage,
    createdAt,
}) => {
    const [isOpen, setIsOpen] = useState(false);

    // Ensure histories list is sorted chronologically
    const sortedHistories = useMemo(() => {
        if (!stageHistories || stageHistories.length === 0) {
            return [];
        }
        return [...stageHistories].sort((a, b) => {
            const timeA = new Date(a.entered_at).getTime();
            const timeB = new Date(b.entered_at).getTime();
            return timeA - timeB;
        });
    }, [stageHistories]);

    // Calculate duration in hours for an entry
    const getHours = (history: JobStageHistory): number => {
        if (history.duration_hours !== null && history.duration_hours !== undefined) {
            return Math.max(0, Number(history.duration_hours));
        }
        if (history.duration_seconds !== null && history.duration_seconds !== undefined) {
            return Math.max(0, Number(history.duration_seconds) / 3600);
        }
        if (history.entered_at) {
            const start = new Date(history.entered_at).getTime();
            const end = history.exited_at ? new Date(history.exited_at).getTime() : Date.now();
            return Math.max(0, (end - start) / (1000 * 60 * 60));
        }
        return 0;
    };

    // Calculate total hours across all stages
    const totalHours = useMemo(() => {
        if (sortedHistories.length === 0) {
            const start = new Date(createdAt).getTime();
            return Math.max(0, (Date.now() - start) / (1000 * 60 * 60));
        }
        return sortedHistories.reduce((acc, curr) => acc + getHours(curr), 0);
    }, [sortedHistories, createdAt]);

    // Calculate total days across all stages
    const totalDays = useMemo(() => {
        return totalHours / 24;
    }, [totalHours]);

    return (
        <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5 shadow-sm space-y-4">
            {/* Header (Accordion Toggle) */}
            <div
                onClick={() => setIsOpen(!isOpen)}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/60 cursor-pointer select-none group"
            >
                <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-xl bg-[#22396F]/10 dark:bg-[#22396F]/30 flex items-center justify-center text-primary shrink-0">
                        <History className="h-4 w-4" />
                    </div>
                    <div>
                        <h3 className="text-sm font-bold text-foreground group-hover:text-primary transition-colors flex items-center gap-2">
                            <span>Workflow Stage Transition History</span>
                            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#0D1C42] text-muted-foreground border border-border/60">
                                {sortedHistories.length > 0 ? sortedHistories.length : 1}
                            </span>
                        </h3>
                        <p className="text-[11px] text-muted-foreground">
                            Real timestamps recorded when advancing stages, with duration calculated in hours and days
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto" onClick={(e) => e.stopPropagation()}>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0D1C42] text-[#FCF1D0] font-mono text-xs font-bold shadow-2xs border border-[#22396F]/40">
                        <Clock className="h-3.5 w-3.5 text-[#FCF1D0]/80 shrink-0" />
                        <span>
                            Total Elapsed: {totalHours.toFixed(2)} hrs ({totalDays.toFixed(2)} {totalDays === 1 ? 'day' : 'days'})
                        </span>
                    </span>

                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            setIsOpen(!isOpen);
                        }}
                        className="p-1 rounded-lg hover:bg-accent/40 text-muted-foreground transition-colors cursor-pointer"
                        aria-label={isOpen ? 'Collapse Workflow History' : 'Expand Workflow History'}
                    >
                        <ChevronDown
                            className={`h-5 w-5 transition-transform duration-200 ${
                                isOpen ? 'rotate-180 text-primary' : 'text-muted-foreground'
                            }`}
                        />
                    </button>
                </div>
            </div>

            {/* Table Container */}
            {isOpen && (
                <div className="overflow-x-auto rounded-xl border border-border/60">
                <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-[#0D1C42]/80 text-muted-foreground font-semibold border-b border-border/60 uppercase tracking-wider text-[10px]">
                        <tr>
                            <th scope="col" className="px-3.5 py-2.5">
                                Stage
                            </th>
                            <th scope="col" className="px-3.5 py-2.5">
                                Start Timestamp (Entered)
                            </th>
                            <th scope="col" className="px-3.5 py-2.5">
                                End Timestamp (Exited)
                            </th>
                            <th scope="col" className="px-3.5 py-2.5">
                                Time Spent (Hours)
                            </th>
                            <th scope="col" className="px-3.5 py-2.5">
                                Changed By
                            </th>
                            <th scope="col" className="px-3.5 py-2.5">
                                Notes & Audit
                            </th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60 bg-card">
                        {sortedHistories.length > 0 ? (
                            sortedHistories.map((item, index) => {
                                const isActive = !item.exited_at;
                                const hours = getHours(item);
                                const stageColor = item.stage?.color || '#22396F';

                                return (
                                    <tr
                                        key={item.id || index}
                                        className={`transition-colors ${
                                            isActive
                                                ? 'bg-primary/5 dark:bg-[#22396F]/10 font-medium'
                                                : 'hover:bg-slate-50/50 dark:hover:bg-[#0D1C42]/40'
                                        }`}
                                    >
                                        {/* Stage Name */}
                                        <td className="px-3.5 py-3 whitespace-nowrap">
                                            <div className="flex items-center gap-2">
                                                <span
                                                    className="h-2.5 w-2.5 rounded-full shrink-0 shadow-2xs"
                                                    style={{ backgroundColor: stageColor }}
                                                />
                                                <span className="font-bold text-foreground">
                                                    {item.stage_name || item.stage?.name || 'Stage'}
                                                </span>
                                                {isActive && (
                                                    <span className="px-1.5 py-0.5 rounded text-[9.5px] font-black uppercase tracking-tight bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                                                        Active
                                                    </span>
                                                )}
                                            </div>
                                        </td>

                                        {/* Entered At */}
                                        <td className="px-3.5 py-3 whitespace-nowrap text-muted-foreground font-mono text-[11px]">
                                            {formatDateTime(item.entered_at)}
                                        </td>

                                        {/* Exited At */}
                                        <td className="px-3.5 py-3 whitespace-nowrap">
                                            {isActive ? (
                                                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                                                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                                    In Progress
                                                </span>
                                            ) : (
                                                <span className="text-muted-foreground font-mono text-[11px]">
                                                    {formatDateTime(item.exited_at)}
                                                </span>
                                            )}
                                        </td>

                                        {/* Time Spent (Hours) */}
                                        <td className="px-3.5 py-3 whitespace-nowrap">
                                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#0D1C42] border border-slate-200 dark:border-[#22396F]/40 shadow-2xs font-mono font-bold text-xs text-foreground">
                                                <span>{hours.toFixed(2)} hrs</span>
                                                {isActive && (
                                                    <span className="text-[10px] text-muted-foreground font-normal">
                                                        (elapsed)
                                                    </span>
                                                )}
                                            </div>
                                        </td>

                                        {/* Changed By */}
                                        <td className="px-3.5 py-3 whitespace-nowrap text-foreground font-medium">
                                            {item.notes && (item.notes.toLowerCase().includes('approved online by') || item.notes.toLowerCase().includes('requested design revisions')) ? (
                                                <span className="inline-flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-400">
                                                    <UserCheck className="h-3 w-3" />
                                                    <span>
                                                        {(() => {
                                                            const match = item.notes.match(/(?:approved online by customer:\s*|approved online by\s+|Customer\s+)([^.\n]+?)(?:\.|\s+requested|$)/i);
                                                            return match ? match[1].trim() : 'Customer';
                                                        })()}
                                                    </span>
                                                </span>
                                            ) : (
                                                item.user?.name || 'System / Auto'
                                            )}
                                        </td>

                                        {/* Notes & Audit */}
                                        <td className="px-3.5 py-3 text-muted-foreground max-w-xs truncate">
                                            {item.notes ? (
                                                <span title={item.notes} className="italic">
                                                    {item.notes}
                                                </span>
                                            ) : (
                                                <span className="text-muted-foreground/40">-</span>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })
                        ) : (
                            /* Fallback initial row when history has not yet transitioned */
                            <tr className="bg-primary/5 dark:bg-[#22396F]/10">
                                <td className="px-3.5 py-3 whitespace-nowrap">
                                    <div className="flex items-center gap-2">
                                        <span
                                            className="h-2.5 w-2.5 rounded-full shrink-0 shadow-2xs"
                                            style={{ backgroundColor: currentStage?.color || '#22396F' }}
                                        />
                                        <span className="font-bold text-foreground">
                                            {currentStage?.name || 'Lead / Initial'}
                                        </span>
                                        <span className="px-1.5 py-0.5 rounded text-[9.5px] font-black uppercase tracking-tight bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                                            Active
                                        </span>
                                    </div>
                                </td>
                                <td className="px-3.5 py-3 whitespace-nowrap text-muted-foreground font-mono text-[11px]">
                                    {formatDateTime(createdAt)}
                                </td>
                                <td className="px-3.5 py-3 whitespace-nowrap">
                                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">
                                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                                        In Progress
                                    </span>
                                </td>
                                <td className="px-3.5 py-3 whitespace-nowrap">
                                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#0D1C42] border border-slate-200 dark:border-[#22396F]/40 shadow-2xs font-mono font-bold text-xs text-foreground">
                                        <span>
                                            {totalHours.toFixed(2)} hrs ({totalDays.toFixed(2)} {totalDays === 1 ? 'day' : 'days'})
                                        </span>
                                        <span className="text-[10px] text-muted-foreground font-normal">
                                            (elapsed)
                                        </span>
                                    </div>
                                </td>
                                <td className="px-3.5 py-3 whitespace-nowrap text-foreground font-medium">
                                    System / Job Created
                                </td>
                                <td className="px-3.5 py-3 text-muted-foreground italic">
                                    Initial workflow stage recorded on creation
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            )}
        </div>
    );
};
