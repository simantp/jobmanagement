import React, { useEffect, useState, useRef } from 'react';
import { Link, usePage, router } from '@inertiajs/react';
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
import { SydneyClock } from '@/Components/SydneyClock';
import { Avatar, AvatarFallback, AvatarImage } from '@/Components/ui/avatar';
import { Button } from '@/Components/ui/button';
import { BrandLogo, BrandIcon } from '@/Components/BrandLogo';
import { ProfileModal } from '@/Components/ProfileModal';
import { NotificationCenter } from '@/Components/NotificationCenter';
import { PushNotificationPrompt } from '@/Components/PushNotificationPrompt';
import { ChatDrawer } from '@/Components/ChatDrawer';
import { AuthTransitionOverlay } from '@/Components/AuthTransitionOverlay';
import { usePanelTheme } from '@/lib/panelTheme';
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
    const page = usePage<PageProps>();
    const { auth, flash, leadsCount = 0, unreadNotificationsCount = 0, unreadChatCount = 0, brandTheme } = page.props;
    const url = page.url;
    const [unreadAlerts, setUnreadAlerts] = useState<number>(unreadNotificationsCount);

    useEffect(() => {
        setUnreadAlerts(unreadNotificationsCount);
    }, [unreadNotificationsCount]);
    const user = auth.user;
    const [mobileOpen, setMobileOpen] = useState(false);
    const [profileModalOpen, setProfileModalOpen] = useState(false);
    const [notificationCenterOpen, setNotificationCenterOpen] = useState(false);
    const [chatDrawerOpen, setChatDrawerOpen] = useState(false);
    const [initialChatChannel, setInitialChatChannel] = useState<number | null>(null);
    const [isSigningOut, setIsSigningOut] = useState(false);
    const [theme, setTheme] = useState<'light' | 'dark'>('light');
    const { themeConfig } = usePanelTheme();

    const handleSignOut = () => {
        setIsSigningOut(true);
        router.post(route('logout'), {}, {
            onError: () => setIsSigningOut(false),
        });
    };

    // Dynamically apply brandTheme variables whenever updated from server
    useEffect(() => {
        if (brandTheme && typeof document !== 'undefined') {
            const root = document.documentElement;
            if (brandTheme.midnight) root.style.setProperty('--brand-midnight', brandTheme.midnight);
            if (brandTheme.navy) root.style.setProperty('--brand-navy', brandTheme.navy);
            if (brandTheme.blue) root.style.setProperty('--brand-blue', brandTheme.blue);
            if (brandTheme.cream) root.style.setProperty('--brand-cream', brandTheme.cream);
        }
    }, [brandTheme]);

    // Smart Android Hardware / Gesture Back Button Handling for Mobile PWA
    const [backToastVisible, setBackToastVisible] = useState(false);
    const lastBackPressTimeRef = useRef<number>(0);
    const hasPushedPwaRootRef = useRef<boolean>(false);

    // Push history state whenever a drawer or modal opens so pressing back closes it first
    useEffect(() => {
        if (typeof window === 'undefined') return;
        if (chatDrawerOpen || mobileOpen || profileModalOpen || notificationCenterOpen) {
            window.history.pushState({ hsModalOpen: true }, '', window.location.href);
        }
    }, [chatDrawerOpen, mobileOpen, profileModalOpen, notificationCenterOpen]);

    useEffect(() => {
        if (typeof window === 'undefined') return;

        // Ensure a history state entry exists on the root/dashboard to prevent immediate exit
        if (!hasPushedPwaRootRef.current) {
            hasPushedPwaRootRef.current = true;
            window.history.pushState({ hsAppRoot: true }, '', window.location.href);
        }

        const handlePopState = (e: PopStateEvent) => {
            // 1. If Chat Drawer is open, close it instead of exiting the app
            if (chatDrawerOpen) {
                setChatDrawerOpen(false);
                return;
            }
            // 2. If Mobile Sidebar Menu is open, close it
            if (mobileOpen) {
                setMobileOpen(false);
                return;
            }
            // 3. If Profile Modal is open, close it
            if (profileModalOpen) {
                setProfileModalOpen(false);
                return;
            }
            // 4. If Notification Center is open, close it
            if (notificationCenterOpen) {
                setNotificationCenterOpen(false);
                return;
            }
            // 5. If any modal dialog in DOM is open, trigger its close button
            const openDialogClose = document.querySelector('[role="dialog"] button[aria-label="Close"], [role="dialog"] button.close-modal') as HTMLElement;
            if (openDialogClose) {
                openDialogClose.click();
                return;
            }

            // 6. If at the dashboard or root path, intercept back press and require double tap to exit
            const isRootPage = window.location.pathname === '/dashboard' || window.location.pathname === '/' || window.location.pathname.endsWith('/dashboard');
            if (isRootPage) {
                const now = Date.now();
                if (now - lastBackPressTimeRef.current < 2500) {
                    // Allowed double tap within 2.5s: minimize/exit app
                    return;
                }

                // First back press: prevent close, re-push root state and show toast
                lastBackPressTimeRef.current = now;
                setBackToastVisible(true);
                setTimeout(() => setBackToastVisible(false), 2400);

                window.history.pushState({ hsAppRoot: true }, '', window.location.href);
            }
        };

        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, [chatDrawerOpen, mobileOpen, profileModalOpen, notificationCenterOpen]);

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
    }, [url]);

    useEffect(() => {
        const savedTheme = localStorage.getItem('theme') as 'light' | 'dark' | null;
        const isDark = savedTheme === 'dark'; // Default is light for all users
        setTheme(isDark ? 'dark' : 'light');
        if (isDark) {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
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
        <div className="min-h-screen bg-background text-foreground flex flex-col antialiased transition-colors duration-200 pb-20 md:pb-0">
            {/* Real-time Push Notification Auto-Registration & Setup Banner */}
            <PushNotificationPrompt user={user} />

            {/* Top Bar: Clean Off-White Header with Polished Icons and Typography */}
            <header className="hidden md:flex h-16 w-full bg-[#F8FAFC] dark:bg-[#010736] text-slate-800 dark:text-[#FCF1D0] border-b border-slate-200/90 dark:border-[#0D1C42] shrink-0 px-6 items-center justify-between sticky top-0 z-40 shadow-2xs transition-colors">
                {/* Brand Logo & Name */}
                <div className="flex items-center gap-3">
                    <Link href={route('dashboard')} className="flex items-center gap-3 group">
                        <BrandIcon className="h-10 w-10 ring-2 ring-[#22396F]/30 dark:ring-brand-blue shadow-2xs transition-transform group-hover:scale-105" />
                        <div className="flex flex-col">
                            <div className="flex items-center gap-1.5 leading-none">
                                <span className="font-black text-lg tracking-tight text-[#010736] dark:text-white">
                                    <span>HS </span>
                                    <span className="text-[#22396F] dark:text-blue-400">Creations</span>
                                </span>
                            </div>
                            <span className="text-[10.5px] text-slate-500 dark:text-[#FCF1D0]/70 font-semibold tracking-wider uppercase mt-1">
                                Operations & Workflow
                            </span>
                        </div>
                    </Link>
                </div>

                {/* Right Top Bar Utilities */}
                <div className="flex items-center gap-3.5">
                    {/* Live Sydney Australia Clock */}
                    <SydneyClock />

                    {/* Theme Mode Toggle */}
                    <div className="flex items-center p-0.5 rounded-full bg-slate-200/70 dark:bg-brand-navy border border-slate-300/70 dark:border-brand-navy">
                        <ThemeToggle />
                    </div>

                    {/* Clean & Polished Alerts Bell Button */}
                    <button
                        type="button"
                        onClick={() => setNotificationCenterOpen(true)}
                        className="relative h-10 w-10 rounded-xl bg-white dark:bg-brand-navy border border-slate-200 dark:border-brand-navy text-slate-700 dark:text-brand-cream hover:bg-slate-100 dark:hover:bg-brand-blue/30 hover:text-slate-900 dark:hover:text-white hover:border-slate-300 transition-all shadow-2xs hover:shadow-xs flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        title={`Alerts (${unreadAlerts} unread)`}
                    >
                        <Bell className="h-4.5 w-4.5" />
                        {unreadAlerts > 0 && (
                            <span className="absolute -top-1 -right-1 flex h-4.5 min-w-[18px] px-1 rounded-full bg-[#22396F] text-[9.5px] font-black text-[#FCF1D0] items-center justify-center ring-2 ring-white dark:ring-brand-midnight shadow-xs animate-pulse">
                                {unreadAlerts > 99 ? '99+' : unreadAlerts}
                            </span>
                        )}
                    </button>

                    <div className="h-6 w-px bg-slate-200 dark:bg-brand-navy" />

                    {/* Top Bar User Menu */}
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                className="flex items-center gap-3 p-1.5 pr-3 rounded-full bg-white dark:bg-brand-navy border border-slate-200/80 dark:border-brand-navy hover:bg-slate-100/80 dark:hover:bg-brand-blue/30 text-slate-800 dark:text-brand-cream transition-all shadow-2xs hover:shadow-xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                            >
                                <Avatar className="h-9 w-9 ring-2 ring-primary/40 shrink-0">
                                    <AvatarImage src={user?.avatar || undefined} alt={user?.name} className="object-cover" />
                                    <AvatarFallback className="bg-[#22396F] text-[#FCF1D0] text-xs font-black">
                                        {getInitials(user?.name)}
                                    </AvatarFallback>
                                </Avatar>
                                <div className="text-left hidden lg:block">
                                    <p className="text-xs font-bold text-slate-900 dark:text-brand-cream leading-tight">
                                        {user?.name}
                                    </p>
                                    <p className="text-[10px] text-slate-500 dark:text-[#FCF1D0]/70 capitalize font-medium">
                                        {user?.role === 'admin' ? 'Super Admin' : 'Staff Specialist'}
                                    </p>
                                </div>
                                <ChevronsUpDown className="h-4 w-4 text-slate-400 dark:text-[#FCF1D0]/60 shrink-0" />
                            </button>
                        </DropdownMenuTrigger>

                        <DropdownMenuContent
                            align="end"
                            sideOffset={8}
                            className="w-56 p-2 rounded-2xl border-border/80 shadow-2xl backdrop-blur-xl bg-card/98"
                        >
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

                            <DropdownMenuItem
                                onClick={() => setProfileModalOpen(true)}
                                className="gap-2.5 py-2 px-2.5 rounded-xl cursor-pointer font-semibold text-xs"
                            >
                                <UserCircle className="h-4 w-4 text-primary" />
                                <span>My Profile</span>
                            </DropdownMenuItem>

                            <DropdownMenuSeparator />

                            <DropdownMenuItem
                                onClick={handleSignOut}
                                className="gap-2.5 py-2 px-2.5 rounded-xl cursor-pointer text-destructive focus:text-destructive focus:bg-destructive/10 font-bold text-xs"
                            >
                                <LogOut className="h-4 w-4 text-destructive" />
                                <span>Sign Out</span>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>
            </header>

            <div className="flex-1 flex flex-col md:flex-row min-h-0">
                {/* Desktop Sidebar: Clean modern light container with Top User Card */}
                <aside className="hidden md:flex flex-col w-64 border-r border-border bg-card text-foreground shrink-0 p-4 justify-between sticky top-16 h-[calc(100vh-4rem)] z-30 shadow-xs">
                    <div className="space-y-5">
                        {/* Main Navigation with Clean Slate Text & Soft Blue Active Pills */}
                        <nav className="space-y-1">
                            <div className="px-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                                <span>Menu</span>
                                <span className="h-1 w-1 rounded-full bg-primary" />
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
                                                    ? 'bg-primary/10 text-primary dark:bg-primary/25 dark:text-primary-foreground shadow-2xs font-extrabold'
                                                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/70'
                                            }`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <Icon className={`h-4 w-4 shrink-0 transition-transform group-hover:scale-110 ${item.active ? 'text-primary' : 'text-muted-foreground'}`} />
                                                <span>{item.name}</span>
                                            </div>

                                            {item.badge ? (
                                                <span
                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-black tracking-tight ${
                                                        item.active
                                                            ? 'bg-primary text-primary-foreground'
                                                            : item.badgeColor || 'bg-secondary text-foreground'
                                                    }`}
                                                >
                                                    {item.badge}
                                                </span>
                                            ) : null}
                                        </Link>
                                    );
                                })}
                        </nav>
                    </div>

                    {/* Bottom Section: Images + Administration */}
                    <div className="space-y-3 pt-3">
                        {/* Images Tab */}
                        <div className="space-y-1">
                            <Link
                                href={route('gallery.index')}
                                className={`group relative flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all duration-150 ${
                                    route().current('gallery.*')
                                        ? 'bg-primary/10 text-primary dark:bg-primary/25 dark:text-primary-foreground shadow-2xs font-extrabold'
                                        : 'text-muted-foreground hover:text-foreground hover:bg-secondary/70'
                                }`}
                            >
                                <div className="flex items-center gap-3">
                                    <Camera className={`h-4 w-4 shrink-0 transition-transform group-hover:scale-110 ${route().current('gallery.*') ? 'text-primary' : 'text-muted-foreground'}`} />
                                    <span>Images</span>
                                </div>
                            </Link>
                        </div>

                        {/* Administration Items (Clients, Staff Team, Settings) */}
                        {adminNavItems.some((item) => item.visible) && (
                            <nav className="space-y-1 pt-3 border-t border-border">
                                <div className="px-2 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center justify-between">
                                    <span>Administration</span>
                                    <span className="h-1 w-1 rounded-full bg-primary" />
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
                                                        ? 'bg-primary/10 text-primary dark:bg-primary/25 dark:text-primary-foreground shadow-2xs font-extrabold'
                                                        : 'text-muted-foreground hover:text-foreground hover:bg-secondary/70'
                                                }`}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <Icon className={`h-4 w-4 shrink-0 transition-transform group-hover:scale-110 ${item.active ? 'text-primary' : 'text-muted-foreground'}`} />
                                                    <span>{item.name}</span>
                                                </div>

                                                {item.badge ? (
                                                    <span
                                                        className={`px-2 py-0.5 rounded-full text-[10px] font-black tracking-tight ${
                                                            item.active
                                                                ? 'bg-primary text-primary-foreground'
                                                                : item.badgeColor || 'bg-secondary text-foreground'
                                                        }`}
                                                    >
                                                        {item.badge}
                                                    </span>
                                                ) : null}
                                            </Link>
                                        );
                                    })}
                            </nav>
                        )}
                    </div>
                </aside>

            {/* Mobile Top Header: Clean Off-White Header */}
            <div className="md:hidden flex items-center justify-between px-4 py-2.5 border-b border-slate-200/90 dark:border-[#0D1C42] bg-[#F8FAFC] dark:bg-[#010736] text-slate-800 dark:text-[#FCF1D0] sticky top-0 z-40 shadow-2xs">
                <Link href={route('dashboard')} className="flex items-center gap-2">
                    <BrandIcon className="h-8 w-8 ring-2 ring-[#22396F]/30 dark:ring-[#22396F]" />
                    <span className="font-extrabold text-base tracking-tight text-[#010736] dark:text-[#FCF1D0]">
                        <span>HS </span>
                        <span className="text-[#22396F] dark:text-blue-400">Creations</span>
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#22396F] text-[#FCF1D0] font-bold uppercase tracking-wider">
                        {user?.role}
                    </span>
                </Link>

                <div className="flex items-center gap-2">
                    {/* Sydney Clock for Mobile */}
                    <SydneyClock compact className="hidden sm:inline-flex" />

                    {/* Alerts Bell for Mobile */}
                    <button
                        type="button"
                        onClick={() => setNotificationCenterOpen(true)}
                        className="relative h-9 w-9 rounded-xl bg-white dark:bg-[#0D1C42] border border-slate-200 dark:border-slate-700/80 text-slate-700 dark:text-[#FCF1D0] flex items-center justify-center shadow-2xs"
                        title={`Alerts (${unreadAlerts} unread)`}
                    >
                        <Bell className="h-4 w-4" />
                        {unreadAlerts > 0 && (
                            <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] px-1 rounded-full bg-[#22396F] text-[9px] font-black text-[#FCF1D0] items-center justify-center ring-2 ring-white dark:ring-[#010736] animate-pulse">
                                {unreadAlerts > 99 ? '99+' : unreadAlerts}
                            </span>
                        )}
                    </button>

                    <ThemeToggle />

                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setMobileOpen(!mobileOpen)}
                        className="rounded-xl h-9 w-9 text-slate-700 dark:text-[#FCF1D0] hover:bg-slate-100 dark:hover:bg-white/10"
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
                                    <AvatarImage src={user?.avatar || undefined} alt={user?.name} className="object-cover" />
                                    <AvatarFallback className="bg-[#22396F] text-[#FCF1D0] font-bold text-xs">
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
                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#22396F] text-[#FCF1D0]">
                                                {item.badge}
                                            </span>
                                        ) : null}
                                    </Link>
                                ))}
                            <button
                                type="button"
                                onClick={() => {
                                    setMobileOpen(false);
                                    handleSignOut();
                                }}
                                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-destructive hover:bg-destructive/10 text-left transition-colors"
                            >
                                <LogOut className="h-4 w-4" />
                                <span>Sign Out</span>
                            </button>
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
            </div>

            {/* Mobile Fixed Bottom Navigation Bar (App-like thumb-friendly feel) */}
            <div className="md:hidden fixed bottom-0 inset-x-0 bg-[#010736] text-[#FCF1D0] border-t border-[#0D1C42] px-2 py-2 flex items-center justify-around z-30 shadow-2xl">
                <Link
                    href={route('dashboard')}
                    className={`flex flex-col items-center gap-1 py-1 px-3 rounded-xl text-[11px] font-bold transition-colors ${
                        route().current('dashboard') ? 'text-[#FCF1D0]' : 'text-[#FCF1D0]/60 hover:text-[#FCF1D0]'
                    }`}
                >
                    <LayoutDashboard className="h-5 w-5" />
                    <span>Home</span>
                </Link>

                <Link
                    href={route('leads.index')}
                    className={`relative flex flex-col items-center gap-1 py-1 px-3 rounded-xl text-[11px] font-bold transition-colors ${
                        route().current('leads.*') ? 'text-[#FCF1D0]' : 'text-[#FCF1D0]/60 hover:text-[#FCF1D0]'
                    }`}
                >
                    <Sparkles className="h-5 w-5" />
                    <span>Leads</span>
                    {leadsCount > 0 && (
                        <span className="absolute top-0 right-1.5 h-4 min-w-[16px] px-1 rounded-full bg-[#22396F] text-[9px] font-black text-[#FCF1D0] flex items-center justify-center">
                            {leadsCount}
                        </span>
                    )}
                </Link>

                <Link
                    href={route('jobs.index')}
                    className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl text-[11px] font-bold transition-colors ${
                        route().current('jobs.*') ? 'text-[#FCF1D0]' : 'text-[#FCF1D0]/60 hover:text-[#FCF1D0]'
                    }`}
                >
                    <Briefcase className="h-5 w-5" />
                    <span>Jobs</span>
                </Link>

                <Link
                    href={route('gallery.index')}
                    className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl text-[11px] font-bold transition-colors ${
                        route().current('gallery.*') ? 'text-[#FCF1D0]' : 'text-[#FCF1D0]/60 hover:text-[#FCF1D0]'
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
                        chatDrawerOpen ? 'text-[#FCF1D0]' : 'text-[#FCF1D0]/60 hover:text-[#FCF1D0]'
                    }`}
                >
                    <MessageSquare className="h-5 w-5" />
                    <span>Chat</span>
                    {unreadChatCount > 0 ? (
                        <span className="absolute top-0 right-1 flex h-4 min-w-[16px] px-1 rounded-full bg-[#22396F] text-[9px] font-black text-[#FCF1D0] items-center justify-center ring-2 ring-[#010736] animate-pulse">
                            {unreadChatCount > 99 ? '99+' : unreadChatCount}
                        </span>
                    ) : (
                        <span className="absolute top-0 right-1.5 h-2 w-2 rounded-full bg-[#22396F] ring-2 ring-[#010736]" />
                    )}
                </button>

                <button
                    type="button"
                    onClick={() => setProfileModalOpen(true)}
                    className={`flex flex-col items-center gap-1 py-1 px-2.5 rounded-xl text-[11px] font-bold transition-colors focus:outline-none ${
                        profileModalOpen || route().current('profile.edit')
                            ? 'text-[#FCF1D0]'
                            : 'text-[#FCF1D0]/60 hover:text-[#FCF1D0]'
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
                className="fixed bottom-20 right-4 sm:bottom-6 sm:right-6 md:bottom-7 md:right-7 z-40 h-12 sm:h-13 px-3.5 sm:px-4 rounded-full shadow-xl shadow-black/35 flex items-center gap-2 ring-4 ring-background/90 focus:outline-none focus-visible:ring-2 cursor-pointer transition-all border"
                style={{
                    backgroundColor: themeConfig.headerBg,
                    borderColor: themeConfig.headerBorder,
                    color: themeConfig.headerText,
                }}
            >
                <div className="relative flex items-center justify-center">
                    <MessageSquare className="h-5 w-5 sm:h-5 sm:w-5" style={{ color: themeConfig.headerText }} />
                    <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-90" style={{ backgroundColor: themeConfig.accentColor }} />
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5" style={{ backgroundColor: themeConfig.accentColor }} />
                    </span>
                </div>

                <span className="text-xs sm:text-xs font-black tracking-wide uppercase" style={{ color: themeConfig.headerText }}>
                    Team Chat
                </span>

                {unreadChatCount > 0 ? (
                    <span
                        className="px-1.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider animate-pulse shadow-xs"
                        style={{
                            backgroundColor: themeConfig.accentColor,
                            color: themeConfig.accentText,
                        }}
                    >
                        {unreadChatCount > 99 ? '99+' : unreadChatCount}
                    </span>
                ) : (
                    <span
                        className="px-1.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider"
                        style={{
                            backgroundColor: themeConfig.accentColor,
                            color: themeConfig.accentText,
                        }}
                    >
                        Live
                    </span>
                )}
            </motion.button>

            {/* Global Real-Time Group Chat Drawer */}
            <ChatDrawer
                isOpen={chatDrawerOpen}
                onClose={() => setChatDrawerOpen(false)}
                initialChannelId={initialChatChannel}
            />

            {/* Global Notification Center Drawer */}
            <NotificationCenter
                isOpen={notificationCenterOpen}
                onOpenChange={setNotificationCenterOpen}
                hideFloatingTrigger={true}
                onUnreadCountChange={setUnreadAlerts}
            />

            {/* High-energy Sign-Out Transition Overlay */}
            <AuthTransitionOverlay
                show={isSigningOut}
                mode="signout"
                userName={user?.name}
                userRole={user?.role === 'admin' ? 'Administrator' : 'Staff Specialist'}
            />

            {/* Smart Android PWA Back Exit Toast */}
            <AnimatePresence>
                {backToastVisible && (
                    <motion.div
                        initial={{ opacity: 0, y: 30, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 20, scale: 0.95 }}
                        transition={{ duration: 0.2 }}
                        className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[99999] px-5 py-2.5 rounded-full bg-[#010736] text-[#FCF1D0] border border-[#22396F] shadow-2xl text-xs font-bold tracking-wide flex items-center gap-2 pointer-events-none select-none"
                    >
                        <Shield className="h-4 w-4 text-[#FCF1D0]" />
                        <span>Press back again to exit HS Creations</span>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
