import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    ShieldCheck,
    LogOut,
    Lock,
    KeyRound,
    Sparkles,
    Briefcase,
    CheckCircle2,
    Users,
    Layers,
    Check,
    Loader2,
} from 'lucide-react';

export interface AuthTransitionOverlayProps {
    show: boolean;
    mode: 'signin' | 'signout';
    userName?: string;
    userRole?: string;
}

export function AuthTransitionOverlay({
    show,
    mode,
    userName,
    userRole,
}: AuthTransitionOverlayProps) {
    const [stepIndex, setStepIndex] = useState(0);

    const isSignIn = mode === 'signin';

    const steps = isSignIn
        ? [
              'Validating encrypted credentials...',
              'Verifying role access & department duties...',
              'Synchronizing active jobs, quotes & team channels...',
              'Authentication confirmed! Launching workspace...',
          ]
        : [
              'Saving active workspace state & views...',
              'Disconnecting live job alerts & chat feeds...',
              'Revoking active session tokens & cookies...',
              'Session safely secured. Redirecting to login...',
          ];

    // Cycle through steps smoothly during the network roundtrip
    useEffect(() => {
        if (!show) {
            setStepIndex(0);
            return;
        }

        const interval = setInterval(() => {
            setStepIndex((prev) => (prev < steps.length - 1 ? prev + 1 : prev));
        }, 850);

        return () => clearInterval(interval);
    }, [show, steps.length]);

    const progressPercent = Math.min(100, Math.round(((stepIndex + 1) / steps.length) * 100));

    return (
        <AnimatePresence>
            {show && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#010736]/85 backdrop-blur-md p-4 selection:bg-none"
                    aria-live="polite"
                    role="alert"
                >
                    <motion.div
                        initial={{ scale: 0.92, y: 16, opacity: 0 }}
                        animate={{ scale: 1, y: 0, opacity: 1 }}
                        exit={{ scale: 0.92, y: 16, opacity: 0 }}
                        transition={{ type: 'spring', damping: 24, stiffness: 260 }}
                        className="w-full max-w-md bg-[#0D1C42] border-2 border-[#22396F] rounded-3xl p-6 sm:p-8 shadow-2xl text-[#FCF1D0] relative overflow-hidden"
                    >
                        {/* Ambient solid corner accents (zero gradient) */}
                        <div className="absolute top-0 right-0 w-28 h-28 bg-[#22396F]/30 rounded-bl-full pointer-events-none -z-10" />
                        <div className="absolute bottom-0 left-0 w-24 h-24 bg-[#010736] border-t border-r border-[#22396F]/40 rounded-tr-full pointer-events-none -z-10" />

                        {/* Top Brand Badge */}
                        <div className="flex items-center justify-between pb-4 border-b border-[#22396F]/60">
                            <div className="flex items-center gap-2.5">
                                <div className="h-8 w-8 rounded-xl bg-[#010736] border border-[#22396F] flex items-center justify-center shadow-xs">
                                    <img
                                        src="/images/logo.png"
                                        alt="HS Creations Logo"
                                        className="h-5 w-auto object-contain"
                                    />
                                </div>
                                <div>
                                    <p className="text-xs font-black tracking-wide text-[#FCF1D0]">
                                        HS CREATIONS
                                    </p>
                                    <p className="text-[10px] font-semibold text-[#FCF1D0]/70 uppercase tracking-wider">
                                        Operations Workspace
                                    </p>
                                </div>
                            </div>

                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#010736] border border-[#22396F] text-[#FCF1D0]">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#FCF1D0] animate-ping" />
                                {isSignIn ? 'Authenticating' : 'Disconnecting'}
                            </span>
                        </div>

                        {/* Core Animated Beacon / Radar Ring */}
                        <div className="py-6 flex flex-col items-center text-center relative">
                            {/* Rotating Orbit Track */}
                            <div className="relative w-28 h-28 flex items-center justify-center my-2">
                                {/* Outer radar pulse ring */}
                                <motion.div
                                    animate={{ scale: [1, 1.12, 1], opacity: [0.35, 0.7, 0.35] }}
                                    transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                                    className="absolute inset-0 rounded-full border-2 border-dashed border-[#22396F]"
                                />

                                {/* Secondary solid pulse */}
                                <motion.div
                                    animate={{ scale: [0.95, 1.05, 0.95] }}
                                    transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                                    className="absolute inset-2 rounded-full border border-[#FCF1D0]/30"
                                />

                                {/* Orbiting satellite particles */}
                                <motion.div
                                    animate={{ rotate: 360 }}
                                    transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
                                    className="absolute inset-0 pointer-events-none"
                                >
                                    <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 h-5 w-5 rounded-full bg-[#010736] border border-[#FCF1D0] text-[#FCF1D0] flex items-center justify-center shadow-md">
                                        {isSignIn ? (
                                            <KeyRound className="h-2.5 w-2.5" />
                                        ) : (
                                            <Lock className="h-2.5 w-2.5" />
                                        )}
                                    </div>
                                    <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-1/2 h-5 w-5 rounded-full bg-[#22396F] border border-[#FCF1D0] text-[#FCF1D0] flex items-center justify-center shadow-md">
                                        {isSignIn ? (
                                            <ShieldCheck className="h-2.5 w-2.5" />
                                        ) : (
                                            <Check className="h-2.5 w-2.5" />
                                        )}
                                    </div>
                                    <div className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1/2 h-4 w-4 rounded-full bg-[#010736] border border-[#22396F] text-[#FCF1D0] flex items-center justify-center">
                                        <Sparkles className="h-2 w-2" />
                                    </div>
                                </motion.div>

                                {/* Central Core Hexagon / Circle Icon */}
                                <motion.div
                                    initial={{ scale: 0.8 }}
                                    animate={{ scale: [0.95, 1.05, 0.95] }}
                                    transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
                                    className="h-16 w-16 rounded-2xl bg-[#010736] border-2 border-[#FCF1D0] flex items-center justify-center shadow-xl z-10"
                                >
                                    {isSignIn ? (
                                        <ShieldCheck className="h-8 w-8 text-[#FCF1D0]" />
                                    ) : (
                                        <LogOut className="h-8 w-8 text-[#FCF1D0]" />
                                    )}
                                </motion.div>
                            </div>

                            {/* Headline */}
                            <motion.h3
                                key={isSignIn ? 'signin-title' : 'signout-title'}
                                initial={{ opacity: 0, y: 6 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="text-lg font-black text-[#FCF1D0] mt-3"
                            >
                                {isSignIn ? 'Signing In to Workspace' : 'Signing Out of Workspace'}
                            </motion.h3>

                            {/* User details pill if available */}
                            {userName && (
                                <p className="text-xs text-[#FCF1D0]/80 mt-1 font-semibold flex items-center justify-center gap-1.5 truncate max-w-full px-2">
                                    <span className="truncate">{userName}</span>
                                    {userRole && (
                                        <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[#010736] border border-[#22396F] text-[#FCF1D0] uppercase">
                                            {userRole}
                                        </span>
                                    )}
                                </p>
                            )}
                        </div>

                        {/* High-Contrast Segmented Progress Bar */}
                        <div className="space-y-1.5 my-2">
                            <div className="flex justify-between items-center text-[11px] font-bold text-[#FCF1D0]/80">
                                <span>Security Handshake</span>
                                <span>{progressPercent}%</span>
                            </div>
                            <div className="h-2.5 w-full bg-[#010736] border border-[#22396F] rounded-full overflow-hidden p-0.5 relative">
                                <motion.div
                                    className="h-full bg-[#FCF1D0] rounded-full relative"
                                    initial={{ width: '15%' }}
                                    animate={{ width: `${progressPercent}%` }}
                                    transition={{ type: 'spring', damping: 20, stiffness: 120 }}
                                />
                            </div>
                        </div>

                        {/* Interactive Step-by-Step Status Ticker */}
                        <div className="mt-4 pt-3 border-t border-[#22396F]/60 space-y-2">
                            <AnimatePresence mode="wait">
                                <motion.div
                                    key={stepIndex}
                                    initial={{ opacity: 0, y: 8 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -8 }}
                                    transition={{ duration: 0.2 }}
                                    className="flex items-center gap-2.5 p-2 rounded-xl bg-[#010736] border border-[#22396F] text-xs font-semibold text-[#FCF1D0]"
                                >
                                    <div className="h-5 w-5 rounded-md bg-[#22396F] text-[#FCF1D0] flex items-center justify-center shrink-0">
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                    </div>
                                    <span className="truncate leading-tight">
                                        {steps[stepIndex]}
                                    </span>
                                </motion.div>
                            </AnimatePresence>

                            <p className="text-[10px] text-center text-[#FCF1D0]/60 font-medium">
                                Please do not close or refresh this browser window.
                            </p>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
