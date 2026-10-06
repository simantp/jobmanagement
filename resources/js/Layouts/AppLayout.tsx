import React, { useEffect, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { PageProps } from '@/types';
import {
    LayoutDashboard,
    Briefcase,
    Users,
    UserCircle,
    LogOut,
    Menu,
    X,
    Shield,
    CheckCircle2,
    AlertCircle,
    Sparkles,
    Plus,
    Compass,
    Sliders,
    Settings,
    Sun,
    Moon,
    ChevronsUpDown,
    Camera,
    Bell,
    Building2,
    UserCheck,
    MessageSquare,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ThemeToggle } from '@/Components/ThemeToggle';
import { Avatar, AvatarFallback } from '@/Components/ui/avatar';
import { Button } from '@/Components/ui/button';
import { BrandLogo, BrandIcon } from '@/Components/BrandLogo';
import { ProfileModal } from '@/Components/ProfileModal';
import { NotificationCenter } from '@/Components/NotificationCenter';
import { ChatDrawer } from '@/Components/ChatDrawer';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/Components/ui/dropdown-menu';

interface AppLayoutProps {
    children: React.ReactNode;
    header?: React.ReactNode;
}

export default function AppLayout({ children, header }: AppLayoutProps) {
    const { auth, flash, leadsCount = 0, unreadNotificationsCount = 0 } = usePage<PageProps>().props;
    const user = auth.user;
    const [mobileOpen, setMobileOpen] = useState(false);
    const [profileModalOpen, setProfileModalOpen] = useState(false);
    const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
    const [initialChatChannel, setInitialChatChannel] = useState<number | null>(null);
    const [theme, setTheme] = useState<'light' | 'dark'>('dark');

    // Auto-open chat if URL query string has ?open_chat=id
    useEffect(() => {
        if (typeof window !== 'undefined') {
            const params = new URLSearchParams(window.location.search);
            const openChatId = params.get('open_chat');
            if (openChatId) {
                setInitialChatChannel(Number(openChatId));
                setChatDrawerOpen(true);
            }
        }
    }, []);

    useEffect(() => {
        const savedTheme = localStorage.getItem('theme') as 'light' | 'dark' | null;
        const isDark = document.documentElement.classList.contains('dark') || savedTheme === 'dark';
        setTheme(isDark ? 'dark' : 'light');
    }, []);

    const applyTheme = (newTheme: 'light' | 'dark') => {
        setTheme(newTheme);
        localStorage.setItem('theme', newTheme);
        if (newTheme === 'dark') {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    };

    const mainNavItems = [
        {
            name: 'Dashboard',
            href: route('dashboard'),
            icon: LayoutDashboard,
            active: route().current('dashboard'),
            visible: true,
        },
        {
            name: 'Leads',
            href: route('leads.index'),
            icon: Sparkles,
            active: route().current('leads.*'),
            badge: leadsCount > 0 ? leadsCount : null,
            badgeColor: 'bg-violet-600 text-white',
            visible: true,
        },
        {
            name: 'Jobs',
            href: route('jobs.index'),
            icon: Briefcase,
            active: route().current('jobs.*'),
            badge: null,
            visible: true,
        },
    ];

    const imagesNavItem = {
        name: 'Images',
        href: route('gallery.index'),
        icon: Camera,
        active: route().current('gallery.*'),
        badge: null,
        visible: true,
    };

    const adminNavItems = [
        {
            name: 'Clients',
            href: route('clients.index'),
            icon: Building2,
            active: route().current('clients.*'),
            badge: null,
            visible: user?.role === 'admin',
        },
        {
            name: 'Staff Team',
            href: route('staff.index'),
            icon: Users,
            active: route().current('staff.*') || route().current('teams.*'),
            badge: null,
            visible: user?.role === 'admin',
        },
        {
            name: 'Settings',
            href: route('settings.index'),
            icon: Settings,
            active: route().current('settings.*') || route().current('workflow-stages.*'),
            badge: null,
            visible: user?.role === 'admin',
        },
    ];

    const getInitials = (name?: string) => {
        if (!name) return 'HS';
        return name
            .split(' ')
            .map((n) => n[0])
            .join('')
            .toUpperCase()
            .substring(0, 2);
    };

    return (
        <div className="min-h-screen bg-background text-foreground flex flex-col md:flex-row antialiased transition-colors duration-200 pb-20 md:pb-0">
            {/* Desktop Sidebar with Distinct Navy Palette Character */}
            <aside className="hidden md:flex flex-col w-64 border-r border-[#1F3345]/15 dark:border-[#1F3345]/60 bg-[#1F3345] text-[#F0EDE5] shrink-0 p-4 justify-between h-screen sticky top-0 z-30 shadow-2xl">
                <div className="space-y-6">
                    {/* Brand */}
                    <Link href={route('dashboard')} className="flex items-center gap-3 px-2 py-1.5 rounded-2xl hover:bg-white/5 transition-colors">
                        <BrandIcon className="h-10 w-10 ring-2 ring-[#C78F57]/50 shadow-md" />
                        <div>
                            <div className="flex items-center gap-1.5">
                                <span className="font-extrabold text-base tracking-tight text-white">
                                    <span className="text-[#C78F57]">HS </span>
                                    <span className="text-[#85ABAB]">Creations</span>
                                </span>
                            </div>
                            <p className="text-[11px] text-[#F0EDE5]/70 font-medium">
                                Operations & Workflow
                            </p>
                        </div>
                    </Link>

                    {/* Main Navigation */}
                    <nav className="space-y-1">
                        <div className="px-2 pb-2 text-[11px] font-bold uppercase tracking-wider text-[#C78F57] flex items-center justify-between">
                            <span>Menu</span>
                            <span className="h-1 w-1 rounded-full bg-[#85ABAB]" />
                        </div>
                        {mainNavItems
                            .filter((item) => item.visible)
                            .map((item) => {
                                const Icon = item.icon;
                                return (
                                    <Link
                                        key={item.name}
                                        href={item.href}
                                        className={`group relative flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all duration-150 ${
                                            item.active
                                                ? 'bg-[#B54745] text-white shadow-lg shadow-black/20'
                                                : 'text-[#F0EDE5]/80 hover:text-white hover:bg-white/10'
                                        }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <Icon className={`h-4 w-4 shrink-0 transition-transform group-hover:scale-110 ${item.active ? 'text-white' : 'text-[#85ABAB]'}`} />
                                            <span>{item.name}</span>
                                        </div>

                                        {item.badge ? (
                                            <span
                                                className={`px-2 py-0.5 rounded-full text-[10px] font-black tracking-tight ${
                                                    item.active
                                                        ? 'bg-white text-[#B54745]'
                                                        : item.badgeColor || 'bg-[#C78F57] text-[#1F3345]'
                                                }`}
                                            >
                                                {item.badge}
                                            </span>
                                        ) : null}

                                        {item.active && (
                                            <motion.div
                                                layoutId="activePill"
                                                className="absolute inset-0 bg-[#B54745] rounded-xl -z-10"
                                                transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                                            />
                                        )}
                                    </Link>
                                );
                            })}
                    </nav>
                </div>

                {/* Bottom Section: Images + Administration (Clients, Staff Team, Settings) + User Menu */}
                <div className="space-y-3 pt-3">
                    {/* Images Tab directly above Administration */}
                    <div className="space-y-1">
                        <Link
                            href={route('gallery.index')}
                            className={`group relative flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all duration-150 ${
                                route().current('gallery.*')
                                    ? 'bg-[#B54745] text-white shadow-lg shadow-black/20'
                                    : 'text-[#F0EDE5]/80 hover:text-white hover:bg-white/10'
                            }`}
                        >
                            <div className="flex items-center gap-3">
                                <Camera className={`h-4 w-4 shrink-0 transition-transform group-hover:scale-110 ${route().current('gallery.*') ? 'text-white' : 'text-[#85ABAB]'}`} />
                                <span>Images</span>
                            </div>
                            {route().current('gallery.*') && (
                                <motion.div
                                    layoutId="activeImagesPill"
                                    className="absolute inset-0 bg-[#B54745] rounded-xl -z-10"
                                    transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                                />
                            )}
                        </Link>
                    </div>

                    {/* Administration Items (Clients, Staff Team, Settings) */}
                    {adminNavItems.some((item) => item.visible) && (
                        <nav className="space-y-1 pt-3 border-t border-[#14222E]/80">
                            <div className="px-2 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#C78F57]/80 flex items-center justify-between">
                                <span>Administration</span>
                                <span className="h-1 w-1 rounded-full bg-[#85ABAB]" />
                            </div>
                            {adminNavItems
                                .filter((item) => item.visible)
                                .map((item) => {
                                    const Icon = item.icon;
                                    return (
                                        <Link
                                            key={item.name}
                                            href={item.href}
                                            className={`group relative flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-bold transition-all duration-150 ${
                                                item.active
                                                    ? 'bg-[#B54745] text-white shadow-lg shadow-black/20'
                                                    : 'text-[#F0EDE5]/80 hover:text-white hover:bg-white/10'
                                            }`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <Icon className={`h-4 w-4 shrink-0 transition-transform group-hover:scale-110 ${item.active ? 'text-white' : 'text-[#85ABAB]'}`} />
                                                <span>{item.name}</span>
                                            </div>

                                            {item.badge ? (
                                                <span
                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-black tracking-tight ${
                                                        item.active
                                                            ? 'bg-white text-[#B54745]'
                                                            : item.badgeColor || 'bg-[#C78F57] text-[#1F3345]'
                                                    }`}
                                                >
                                                    {item.badge}
                                                </span>
                                            ) : null}

                                            {item.active && (
                                                <motion.div
                                                    layoutId="activeBottomPill"
                                                    className="absolute inset-0 bg-[#B54745] rounded-xl -z-10"
                                                    transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                                                />
                                            )}
                                        </Link>
                                    );
                                })}
                        </nav>
                    )}

                    {/* Bottom user action in sidebar with Dropdown Menu */}
                    <div className="pt-2 border-t border-[#14222E]/80">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                className={`w-full group relative p-2.5 rounded-2xl border transition-all text-left flex items-center justify-between gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C78F57] cursor-pointer ${
                                    profileModalOpen
                                        ? 'bg-[#14222E] border-[#C78F57]/50 shadow-md ring-1 ring-[#C78F57]/30'
                                        : 'bg-[#14222E]/60 border-white/10 hover:bg-[#14222E] hover:border-[#C78F57]/30'
                                }`}
                                title="Account settings & options"
                            >
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                    <Avatar className="h-9 w-9 ring-2 ring-[#C78F57]/40 shrink-0 group-hover:ring-[#C78F57] transition-all">
                                        <AvatarFallback className="bg-gradient-to-tr from-[#B54745] to-[#C78F57] text-white text-xs font-bold">
                                            {getInitials(user?.name)}
                                        </AvatarFallback>
                                    </Avatar>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-xs font-bold truncate leading-tight group-hover:text-[#C78F57] transition-colors text-[#F0EDE5]">
                                            {user?.name}
                                        </p>
                                        <div className="flex items-center gap-1.5 mt-0.5">
                                            <span className="text-[10px] text-[#F0EDE5]/65 truncate">
                                                {user?.role === 'admin' ? 'Administrator' : 'Staff Specialist'}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                <ChevronsUpDown className="h-4 w-4 text-[#F0EDE5]/60 shrink-0 group-hover:text-white transition-colors" />
                            </button>
                        </DropdownMenuTrigger>

                        <DropdownMenuContent
                            side="top"
                            align="start"
                            sideOffset={8}
                            className="w-60 p-2 rounded-2xl border-border/80 shadow-2xl backdrop-blur-xl bg-card/98"
                        >
                            {/* User Header */}
                            <div className="px-2 py-1.5 mb-1">
                                <p className="text-xs font-bold text-foreground truncate">{user?.name}</p>
                                <p className="text-[11px] text-muted-foreground truncate">{user?.email}</p>
                                <div className="mt-1.5">
                                    <span className="text-[9px] px-2 py-0.5 rounded font-black uppercase tracking-wider bg-primary/10 text-primary border border-primary/20">
                                        {user?.role === 'admin' ? 'Administrator' : 'Staff Specialist'}
                                    </span>
                                </div>
                            </div>

                            <DropdownMenuSeparator />

                            {/* 1. Profile Option */}
                            <DropdownMenuItem
                                onClick={() => setProfileModalOpen(true)}
                                className="gap-2.5 py-2 px-2.5 rounded-xl cursor-pointer font-semibold text-xs"
                            >
                                <UserCircle className="h-4 w-4 text-primary" />
                                <span>My Profile</span>
                            </DropdownMenuItem>

                            {/* 2. Theme Selection */}
                            <div className="px-2.5 py-2 space-y-1.5">
                                <div className="flex items-center justify-between text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                                    <span>Theme Selection</span>
                                    <span className="capitalize text-foreground font-semibold">{theme}</span>
                                </div>
                                <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-secondary/80 border border-border/60">
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.preventDefault();
                                            applyTheme('light');
                                        }}
                                        className={`flex items-center justify-center gap-1.5 py-1 px-2 rounded-lg text-xs font-bold transition-all ${
                                            theme === 'light'
                                                ? 'bg-card text-foreground shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        <Sun className="h-3.5 w-3.5 text-amber-500" />
                                        <span>Light</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.preventDefault();
                                            applyTheme('dark');
                                        }}
                                        className={`flex items-center justify-center gap-1.5 py-1 px-2 rounded-lg text-xs font-bold transition-all ${
                                            theme === 'dark'
                                                ? 'bg-card text-foreground shadow-xs'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        <Moon className="h-3.5 w-3.5 text-orange-400" />
                                        <span>Dark</span>
                                    </button>
                                </div>
                            </div>

                            <DropdownMenuSeparator />

                            {/* 3. Sign Out Option */}
                            <DropdownMenuItem
                                asChild
                                className="gap-2.5 py-2 px-2.5 rounded-xl cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10 font-bold text-xs"
                            >
                                <Link
                                    href={route('logout')}
                                    method="post"
                                    as="button"
                                    className="w-full flex items-center gap-2.5 text-left"
                                >
                                    <LogOut className="h-4 w-4 text-destructive" />
                                    <span>Sign Out</span>
                                </Link>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                    </div>
                </div>
            </aside>

            {/* Mobile Top Header */}
            <div className="md:hidden flex items-center justify-between px-4 py-3 border-b border-[#1F3345]/20 bg-[#1F3345] text-[#F0EDE5] sticky top-0 z-40 shadow-md">
                <Link href={route('dashboard')} className="flex items-center gap-2">
                    <BrandIcon className="h-8 w-8 ring-2 ring-[#C78F57]/40" />
                    <span className="font-extrabold text-base tracking-tight text-white">
                        <span className="text-[#C78F57]">HS </span>
                        <span className="text-[#85ABAB]">Creations</span>
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#B54745] text-white font-bold uppercase tracking-wider">
                        {user?.role}
                    </span>
                </Link>

                <div className="flex items-center gap-1.5">
                    <ThemeToggle />
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setMobileOpen(!mobileOpen)}
                        className="rounded-xl h-9 w-9 text-[#F0EDE5] hover:bg-white/10"
                    >
                        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                    </Button>
                </div>
            </div>

            {/* Mobile Top Nav Drawer */}
            <AnimatePresence>
                {mobileOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        className="md:hidden fixed inset-x-0 top-[57px] bg-card/98 backdrop-blur-2xl border-b border-border p-4 z-40 space-y-3 shadow-2xl"
                    >
                        <div className="p-3 rounded-2xl bg-accent/30 border border-border/80 flex items-center justify-between gap-3">
                            <button
                                type="button"
                                onClick={() => {
                                    setMobileOpen(false);
                                    setProfileModalOpen(true);
                                }}
                                className="flex items-center gap-3 flex-1 min-w-0 text-left focus:outline-none"
                            >
                                <Avatar className="h-10 w-10 ring-2 ring-primary/40 shrink-0">
                                    <AvatarFallback className="bg-gradient-to-tr from-[#B91C1C] to-[#EA580C] text-white font-bold text-xs">
                                        {getInitials(user?.name)}
                                    </AvatarFallback>
                                </Avatar>
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold truncate leading-tight">{user?.name}</p>
                                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                                        <UserCircle className="h-3 w-3 text-primary" />
                                        <span>My Profile</span>
                                    </p>
                                </div>
                            </button>
                            <ThemeToggle />
                        </div>
                        <nav className="space-y-1">
                            {[...mainNavItems, imagesNavItem, ...adminNavItems]
                                .filter((item) => item.visible)
                                .map((item) => (
                                    <Link
                                        key={item.name}
                                        href={item.href}
                                        onClick={() => setMobileOpen(false)}
                                        className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium ${
                                            item.active
                                                ? 'bg-primary text-primary-foreground font-semibold'
                                                : 'text-muted-foreground hover:bg-accent'
                                        }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <item.icon className="h-4 w-4" />
                                            <span>{item.name}</span>
                                        </div>
                                        {item.badge ? (
                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-600 text-white">
                                                {item.badge}
                                            </span>
                                        ) : null}
                                    </Link>
                                ))}
                            <Link
                                href={route('logout')}
                                method="post"
                                as="button"
                                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-destructive hover:bg-destructive/10"
                            >
                                <LogOut className="h-4 w-4" />
                                <span>Sign Out</span>
                            </Link>
                        </nav>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
                {/* Flash Messages */}
                <div className="px-3 sm:px-4 md:px-8 pt-3 sm:pt-4">
                    <AnimatePresence>
                        {flash?.success && (
                            <motion.div
                                initial={{ opacity: 0, y: -10, scale: 0.98 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: -10, scale: 0.98 }}
                                className="mb-3 sm:mb-4 flex items-center gap-2.5 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 backdrop-blur-md shadow-sm text-xs sm:text-sm font-medium"
                            >
                                <CheckCircle2 className="h-4 sm:h-5 w-4 sm:w-5 shrink-0 text-emerald-500" />
                                <span>{flash.success}</span>
                            </motion.div>
                        )}
                        {flash?.error && (
                            <motion.div
                                initial={{ opacity: 0, y: -10, scale: 0.98 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: -10, scale: 0.98 }}
                                className="mb-3 sm:mb-4 flex items-center gap-2.5 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3 rounded-2xl border border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300 backdrop-blur-md shadow-sm text-xs sm:text-sm font-medium"
                            >
                                <AlertCircle className="h-4 sm:h-5 w-4 sm:w-5 shrink-0 text-rose-500" />
                                <span>{flash.error}</span>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {/* Optional Header */}
                {header && (
                    <header className="px-3 sm:px-4 md:px-8 pr-32 sm:pr-36 md:pr-40 py-3 sm:py-4 border-b border-border/40">
                        {header}
                    </header>
                )}

                {/* Page Content */}
                <motion.main
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2, ease: 'easeOut' }}
                    className="flex-1 p-3 sm:p-4 md:p-8"
                >
                    {children}
                </motion.main>
            </div>

            {/* Mobile Fixed Bottom Navigation Bar (App-like thumb-friendly feel) */}
            <div className="md:hidden fixed bottom-0 inset-x-0 bg-[#1F3345] text-[#F0EDE5] border-t border-[#14222E] px-2 py-2 flex items-center justify-around z-30 shadow-2xl">
                <Link
                    href={route('dashboard')}
                    className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl text-[11px] font-bold transition-colors ${
                        route().current('dashboard') ? 'text-[#C78F57]' : 'text-[#F0EDE5]/70 hover:text-white'
                    }`}
                >
                    <LayoutDashboard className="h-5 w-5" />
                    <span>Home</span>
                </Link>

                <Link
                    href={route('leads.index')}
                    className={`relative flex flex-col items-center gap-1 py-1 px-3 rounded-xl text-[11px] font-bold transition-colors ${
                        route().current('leads.*') ? 'text-[#C78F57]' : 'text-[#F0EDE5]/70 hover:text-white'
                    }`}
                >
                    <Sparkles className="h-5 w-5" />
                    <span>Leads</span>
                    {leadsCount > 0 && (
                        <span className="absolute top-0 right-1.5 h-4 min-w-[16px] px-1 rounded-full bg-[#B54745] text-[9px] font-black text-white flex items-center justify-center">
                            {leadsCount}
                        </span>
                    )}
                </Link>

                <Link
                    href={route('jobs.index')}
                    className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl text-[11px] font-bold transition-colors ${
                        route().current('jobs.*') ? 'text-[#C78F57]' : 'text-[#F0EDE5]/70 hover:text-white'
                    }`}
                >
                    <Briefcase className="h-5 w-5" />
                    <span>Jobs</span>
                </Link>

                <Link
                    href={route('gallery.index')}
                    className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl text-[11px] font-bold transition-colors ${
                        route().current('gallery.*') ? 'text-[#C78F57]' : 'text-[#F0EDE5]/70 hover:text-white'
                    }`}
                >
                    <Camera className="h-5 w-5" />
                    <span>Images</span>
                </Link>

                {/* Mobile Bottom Bar: Team Chat button */}
                <button
                    type="button"
                    onClick={() => {
                        setInitialChatChannel(null);
                        setChatDrawerOpen(true);
                    }}
                    className={`relative flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl text-[11px] font-bold transition-colors focus:outline-none ${
                        chatDrawerOpen ? 'text-[#C78F57]' : 'text-[#F0EDE5]/70 hover:text-white'
                    }`}
                >
                    <MessageSquare className="h-5 w-5" />
                    <span>Chat</span>
                    <span className="absolute top-0 right-1.5 h-2 w-2 rounded-full bg-[#B54745] ring-2 ring-[#1F3345]" />
                </button>

                <button
                    type="button"
                    onClick={() => setProfileModalOpen(true)}
                    className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl text-[11px] font-bold transition-colors focus:outline-none ${
                        profileModalOpen || route().current('profile.edit')
                            ? 'text-[#C78F57]'
                            : 'text-[#F0EDE5]/70 hover:text-white'
                    }`}
                >
                    <UserCircle className="h-5 w-5" />
                    <span>Profile</span>
                </button>
            </div>

            {/* Global In-Place Profile Modal */}
            <ProfileModal
                open={profileModalOpen}
                onOpenChange={setProfileModalOpen}
            />

            {/* Floating Team Chat FAB Button with Clear Text Label & Alert Beacon */}
            <motion.button
                type="button"
                onClick={() => {
                    setInitialChatChannel(null);
                    setChatDrawerOpen((prev) => !prev);
                }}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                aria-label="Open Team Chat"
                title="Open Team Chat"
                className="fixed bottom-20 right-4 sm:bottom-6 sm:right-6 md:bottom-7 md:right-7 z-40 h-12 sm:h-13 px-3.5 sm:px-4 rounded-full bg-[#1F3345] hover:bg-[#2A435B] text-[#F0EDE5] shadow-xl shadow-black/35 flex items-center gap-2 ring-4 ring-background/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C78F57] cursor-pointer transition-all border border-[#C78F57]/50"
            >
                <div className="relative flex items-center justify-center">
                    <MessageSquare className="h-5 w-5 sm:h-5 sm:w-5 text-[#85ABAB]" />
                    <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#C78F57] opacity-90" />
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#C78F57]" />
                    </span>
                </div>

                <span className="text-xs sm:text-xs font-black tracking-wide text-white uppercase">
                    Team Chat
                </span>

                <span className="px-1.5 py-0.5 rounded-full bg-[#85ABAB]/20 text-[#85ABAB] border border-[#85ABAB]/30 text-[10px] font-black uppercase tracking-wider">
                    Live
                </span>
            </motion.button>

            {/* Global Real-Time Group Chat Drawer */}
            <ChatDrawer
                isOpen={chatDrawerOpen}
                onClose={() => setChatDrawerOpen(false)}
                initialChannelId={initialChatChannel}
            />

            {/* Global Floating Notification Icon & Slide-In Drawer */}
            <NotificationCenter />
        </div>
    );
}
