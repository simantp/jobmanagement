import React, { useState } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { motion } from 'framer-motion';
import {
    Shield,
    Lock,
    Mail,
    ArrowRight,
    UserCheck,
    Sparkles,
    CheckCircle2,
} from 'lucide-react';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { Label } from '@/Components/ui/label';
import { ThemeToggle } from '@/Components/ThemeToggle';
import { AuthTransitionOverlay } from '@/Components/AuthTransitionOverlay';

export default function Login({
    status,
    canResetPassword,
}: {
    status?: string;
    canResetPassword: boolean;
}) {
    const { data, setData, post, processing, errors, reset } = useForm({
        email: '',
        password: '',
        remember: true as boolean,
    });

    const [selectedRoleTab, setSelectedRoleTab] = useState<'admin' | 'staff'>('admin');

    const handleQuickLogin = (role: 'admin' | 'staff') => {
        setSelectedRoleTab(role);
        if (role === 'admin') {
            setData({
                email: 'admin@hscreations.com.au',
                password: 'password',
                remember: true,
            });
        } else {
            setData({
                email: 'staff@jobpulse.com',
                password: 'password',
                remember: true,
            });
        }
    };

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        data.email = data.email.trim();
        post(route('login'), {
            onFinish: () => reset('password'),
        });
    };

    return (
        <div className="min-h-screen relative flex items-center justify-center p-4 bg-background overflow-hidden selection:bg-primary/20 selection:text-primary">
            <Head title="Sign In - HS Creations" />

            {/* High-energy Authentication Transition Overlay */}
            <AuthTransitionOverlay
                show={processing}
                mode="signin"
                userName={data.email || undefined}
                userRole={selectedRoleTab === 'admin' ? 'Administrator' : 'Staff Specialist'}
            />

            {/* Background brand glow matching navy without gradient */}
            <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[550px] h-[550px] bg-[#22396F]/10 rounded-full blur-3xl pointer-events-none -z-10 animate-pulse-slow" />
            <div className="absolute top-4 right-4 z-20">
                <ThemeToggle />
            </div>

            <motion.div
                initial={{ opacity: 0, scale: 0.96, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.35, ease: 'easeOut' }}
                className="w-full max-w-md"
            >
                {/* Brand Header with actual Logo */}
                <div className="text-center mb-6">
                    <motion.div
                        initial={{ scale: 0.9 }}
                        animate={{ scale: 1 }}
                        transition={{ type: 'spring', stiffness: 220, damping: 18 }}
                        className="inline-block p-3 rounded-2xl bg-white dark:bg-[#0D1C42] border border-[#22396F]/40 shadow-xl mb-4"
                    >
                        <img
                            src="/images/logo.png"
                            alt="HS Creations Logo"
                            className="h-14 w-auto object-contain mx-auto"
                        />
                    </motion.div>
                    <h1 className="text-2xl font-black tracking-tight text-foreground">
                        <span className="text-[#22396F] dark:text-[#FCF1D0]">HS </span>
                        <span className="text-[#010736] dark:text-[#22396F]">Creations</span>
                    </h1>
                    <p className="text-xs text-muted-foreground font-medium mt-1 uppercase tracking-wider">
                        Job Management & Operations Portal
                    </p>
                </div>

                {/* Quick 1-Click Role Fillers */}
                <div className="mb-6 p-3 rounded-2xl border border-border/80 bg-card/70 backdrop-blur-md shadow-sm">
                    <div className="flex items-center justify-between mb-2 px-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                            <Sparkles className="h-3 w-3 text-primary" />
                            1-Click Demo Login
                        </span>
                        <span className="text-[11px] text-muted-foreground/70">Click to fill</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                        <button
                            type="button"
                            onClick={() => handleQuickLogin('admin')}
                            className={`flex flex-col items-start p-2.5 rounded-xl border text-left transition-all duration-200 ${
                                selectedRoleTab === 'admin' && data.email === 'admin@hscreations.com.au'
                                    ? 'border-[#010736] dark:border-[#22396F] bg-[#010736]/10 dark:bg-[#22396F]/20 shadow-sm'
                                    : 'border-border/60 bg-card/40 hover:bg-accent/60'
                            }`}
                        >
                            <div className="flex items-center gap-1.5 font-bold text-xs text-foreground">
                                <Shield className="h-3.5 w-3.5 text-[#010736] dark:text-[#FCF1D0]" />
                                <span>System Administrator</span>
                            </div>
                            <span className="text-[11px] text-muted-foreground mt-0.5 truncate w-full">
                                admin@hscreations.com.au
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={() => handleQuickLogin('staff')}
                            className={`flex flex-col items-start p-2.5 rounded-xl border text-left transition-all duration-200 ${
                                selectedRoleTab === 'staff' && data.email === 'staff@jobpulse.com'
                                    ? 'border-[#22396F] bg-[#22396F]/10 shadow-sm'
                                    : 'border-border/60 bg-card/40 hover:bg-accent/60'
                            }`}
                        >
                            <div className="flex items-center gap-1.5 font-bold text-xs text-foreground">
                                <UserCheck className="h-3.5 w-3.5 text-[#22396F] dark:text-[#FCF1D0]" />
                                <span>Staff Specialist</span>
                            </div>
                            <span className="text-[11px] text-muted-foreground mt-0.5 truncate w-full">
                                staff@jobpulse.com
                            </span>
                        </button>
                    </div>
                </div>

                {/* Main Login Card */}
                <div className="rounded-2xl border border-border bg-card p-6 md:p-8 shadow-xl shadow-orange-500/5 backdrop-blur-xl">
                    {status && (
                        <div className="mb-5 flex items-center gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 text-xs font-medium">
                            <CheckCircle2 className="h-4 w-4 shrink-0" />
                            {status}
                        </div>
                    )}

                    <form onSubmit={submit} className="space-y-4">
                        <div className="space-y-1.5">
                            <Label htmlFor="email">Email Address</Label>
                            <div className="relative">
                                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    id="email"
                                    type="email"
                                    name="email"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    className="pl-9"
                                    placeholder="name@hscreations.com"
                                    required
                                    autoFocus
                                />
                            </div>
                            {errors.email && (
                                <p className="text-xs text-destructive">{errors.email}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="password">Password</Label>
                                {canResetPassword && (
                                    <Link
                                        href={route('password.request')}
                                        className="text-xs text-primary hover:underline"
                                    >
                                        Forgot password?
                                    </Link>
                                )}
                            </div>
                            <div className="relative">
                                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    id="password"
                                    type="password"
                                    name="password"
                                    value={data.password}
                                    onChange={(e) => setData('password', e.target.value)}
                                    className="pl-9"
                                    placeholder="••••••••"
                                    required
                                />
                            </div>
                            {errors.password && (
                                <p className="text-xs text-destructive">{errors.password}</p>
                            )}
                        </div>

                        <div className="flex items-center justify-between pt-1">
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={data.remember}
                                    onChange={(e) => setData('remember', e.target.checked)}
                                    className="rounded border-input text-primary focus:ring-primary h-4 w-4"
                                />
                                <span className="text-xs text-muted-foreground">Keep me signed in</span>
                            </label>
                        </div>

                        <Button
                            type="submit"
                            variant="glow"
                            size="lg"
                            className="w-full gap-2 mt-2"
                            disabled={processing}
                        >
                            <span>{processing ? 'Authenticating...' : 'Sign In to Workspace'}</span>
                            <ArrowRight className="h-4 w-4" />
                        </Button>
                    </form>
                </div>

                <div className="text-center mt-6 text-xs text-muted-foreground">
                    <span>Default demo password is </span>
                    <code className="px-1.5 py-0.5 rounded bg-muted font-mono font-semibold text-foreground">
                        password
                    </code>
                </div>
            </motion.div>
        </div>
    );
}
