import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

interface SydneyClockProps {
    compact?: boolean;
    className?: string;
}

export const SydneyClock: React.FC<SydneyClockProps> = ({ compact = false, className = '' }) => {
    const [timeData, setTimeData] = useState<{
        timeStr: string;
        dateStr: string;
        tzAbbr: string;
    } | null>(null);

    useEffect(() => {
        const updateTime = () => {
            const now = new Date();

            const timeFormatter = new Intl.DateTimeFormat('en-AU', {
                timeZone: 'Australia/Sydney',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: true,
            });

            const dateFormatter = new Intl.DateTimeFormat('en-AU', {
                timeZone: 'Australia/Sydney',
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
            });

            const tzFormatter = new Intl.DateTimeFormat('en-AU', {
                timeZone: 'Australia/Sydney',
                timeZoneName: 'short',
            });

            const parts = tzFormatter.formatToParts(now);
            const tzPart = parts.find((p) => p.type === 'timeZoneName');
            const tzAbbr = tzPart ? tzPart.value : 'AEDT';

            setTimeData({
                timeStr: timeFormatter.format(now),
                dateStr: dateFormatter.format(now),
                tzAbbr,
            });
        };

        updateTime();
        const timer = setInterval(updateTime, 1000);
        return () => clearInterval(timer);
    }, []);

    if (!timeData) {
        return null;
    }

    if (compact) {
        return (
            <div
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white dark:bg-[#0D1C42] border border-slate-200 dark:border-[#22396F]/50 text-[11px] font-semibold text-slate-700 dark:text-[#FCF1D0] ${className}`}
                title="Current Date & Time in Sydney, Australia"
            >
                <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <span className="text-slate-500 dark:text-[#FCF1D0]/70 font-bold">SYD</span>
                <span className="font-mono font-bold tracking-tight text-slate-800 dark:text-[#FCF1D0]">
                    {timeData.timeStr}
                </span>
            </div>
        );
    }

    return (
        <div
            className={`flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#0D1C42] border border-slate-200 dark:border-[#22396F]/60 shadow-2xs text-xs transition-all ${className}`}
            title="Real-Time Sydney, Australia Clock (AEST/AEDT)"
        >
            <div className="flex items-center gap-1.5 text-slate-500 dark:text-[#FCF1D0]/70">
                <span className="relative flex h-2 w-2 shrink-0">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <Clock className="h-3.5 w-3.5 text-[#22396F] dark:text-[#FCF1D0]/90 shrink-0" />
                <span className="font-bold tracking-wide uppercase text-[10px] bg-slate-100 dark:bg-[#22396F]/50 text-slate-700 dark:text-[#FCF1D0] px-1.5 py-0.5 rounded-md">
                    Sydney, AU
                </span>
            </div>

            <span className="hidden sm:inline text-slate-300 dark:text-[#22396F]">|</span>

            <div className="flex items-center gap-2">
                <span className="hidden sm:inline font-medium text-slate-600 dark:text-[#FCF1D0]/80 text-[11px] whitespace-nowrap">
                    {timeData.dateStr}
                </span>
                <span className="font-mono font-bold text-slate-900 dark:text-[#FCF1D0] tracking-tight text-xs bg-slate-50 dark:bg-[#010736]/70 px-2 py-0.5 rounded-md border border-slate-200/70 dark:border-[#22396F]/40 shadow-2xs whitespace-nowrap">
                    {timeData.timeStr}
                </span>
                <span className="text-[10px] font-semibold text-slate-400 dark:text-[#FCF1D0]/60 hidden md:inline">
                    {timeData.tzAbbr}
                </span>
            </div>
        </div>
    );
};
