import React, { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import AppLayout from '@/Layouts/AppLayout';
import { WorkflowStage } from '@/types';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { Label } from '@/Components/ui/label';
import { Textarea } from '@/Components/ui/textarea';
import { Badge } from '@/Components/ui/badge';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/Components/ui/dialog';
import {
    Settings,
    Sliders,
    Plus,
    ArrowUp,
    ArrowDown,
    Edit2,
    Trash2,
    Shield,
    Sparkles,
    Briefcase,
    CheckCircle2,
    AlertCircle,
    Info,
    Layers,
    Building2,
    Palette,
    Users,
    ArrowRight,
    ExternalLink,
    Check,
    RotateCcw,
    Paintbrush,
    Bell,
    MessageSquare,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { usePanelTheme } from '@/lib/panelTheme';

const PRESET_COLORS = [
    { label: 'Brand Crimson', hex: '#B91C1C' },
    { label: 'Brand Orange', hex: '#EA580C' },
    { label: 'Amber Gold', hex: '#F59E0B' },
    { label: 'Emerald Green', hex: '#10B981' },
    { label: 'Teal', hex: '#0D9488' },
    { label: 'Sky Blue', hex: '#0284C7' },
    { label: 'Indigo', hex: '#6366F1' },
    { label: 'Violet', hex: '#8B5CF6' },
    { label: 'Rose Pink', hex: '#F43F5E' },
    { label: 'Slate Gray', hex: '#64748B' },
];

export interface BrandThemeTokens {
    midnight: string;
    navy: string;
    blue: string;
    cream: string;
}

const THEME_PRESETS: { name: string; description: string; colors: BrandThemeTokens }[] = [
    {
        name: 'HS Creations Official',
        description: 'Standard brand midnight, slate, royal blue & warm cream',
        colors: {
            midnight: '#010736',
            navy: '#0D1C42',
            blue: '#22396F',
            cream: '#FCF1D0',
        },
    },
    {
        name: 'Obsidian & Amber Gold',
        description: 'Deep black base, slate charcoal, vivid amber & warm ivory',
        colors: {
            midnight: '#0B0F19',
            navy: '#1F2937',
            blue: '#D97706',
            cream: '#FEF3C7',
        },
    },
    {
        name: 'Emerald & Forest Green',
        description: 'Deep pine base, forest slate, vivid emerald & mint ivory',
        colors: {
            midnight: '#022C22',
            navy: '#064E3B',
            blue: '#059669',
            cream: '#ECFDF5',
        },
    },
    {
        name: 'Nordic Slate & Sapphire',
        description: 'Twilight slate, deep graphite, cobalt sapphire & frost white',
        colors: {
            midnight: '#0F172A',
            navy: '#1E293B',
            blue: '#2563EB',
            cream: '#F1F5F9',
        },
    },
    {
        name: 'Imperial Wine & Velvet',
        description: 'Deep maroon base, velvet burgundy, royal crimson & blush cream',
        colors: {
            midnight: '#1A0505',
            navy: '#380D0D',
            blue: '#9F1239',
            cream: '#FFF1F2',
        },
    },
];

interface CompanyInfo {
    name: string;
    tagline: string;
    email: string;
    phone: string;
    address: string;
    currency: string;
    timezone: string;
}

interface SettingsIndexProps {
    stages: WorkflowStage[];
    company?: CompanyInfo;
    departments?: string[];
    departmentCounts?: Record<string, number>;
    roleStats?: {
        admin_count: number;
        staff_count: number;
        active_count: number;
    };
    theme?: BrandThemeTokens;
    defaultTab?: 'workflow' | 'company' | 'roles';
    smsSettings?: {
        username: string;
        has_password: boolean;
        from: string;
        is_configured: boolean;
    };
}

export default function SettingsIndex({
    stages,
    company = {
        name: 'HS Creations',
        tagline: 'Signage, Print & Visual Identity Specialists',
        email: 'operations@hscreations.com.au',
        phone: '+61 400 000 000',
        address: 'Sydney, NSW, Australia',
        currency: 'AUD ($)',
        timezone: 'Australia/Sydney',
    },
    departments = [
        'Design & Artwork',
        'Print & Production',
        'Signage & Fabrication',
        'Site Installation',
        'Sales & Estimation',
        'Field Operations',
        'Management & Administration',
    ],
    departmentCounts = {},
    roleStats = { admin_count: 0, staff_count: 0, active_count: 0 },
    theme = {
        midnight: '#010736',
        navy: '#0D1C42',
        blue: '#22396F',
        cream: '#FCF1D0',
    },
    defaultTab = 'workflow',
    smsSettings = {
        username: '',
        has_password: false,
        from: 'HSCreations',
        is_configured: false,
    },
}: SettingsIndexProps) {
    const [activeTab, setActiveTab] = useState<'workflow' | 'company' | 'roles'>(defaultTab);

    // Department Management State
    const [managedDepartments, setManagedDepartments] = useState<string[]>(departments);
    const [newDepartmentName, setNewDepartmentName] = useState('');
    const [isSavingDepartments, setIsSavingDepartments] = useState(false);
    const [deptFeedback, setDeptFeedback] = useState<string | null>(null);

    // Company Branding & Theme Form
    const brandingForm = useForm({
        midnight: theme.midnight || '#010736',
        navy: theme.navy || '#0D1C42',
        blue: theme.blue || '#22396F',
        cream: theme.cream || '#FCF1D0',
    });

    const [brandFeedback, setBrandFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

    // Alerts & Chat Panel Theme State
    const { themeId: panelThemeId, setTheme: setPanelTheme, allThemes: allPanelThemes } = usePanelTheme();
    const [panelThemeFeedback, setPanelThemeFeedback] = useState<string | null>(null);

    const handleApplyPreset = (presetColors: BrandThemeTokens) => {
        brandingForm.setData({
            midnight: presetColors.midnight,
            navy: presetColors.navy,
            blue: presetColors.blue,
            cream: presetColors.cream,
        });
        document.documentElement.style.setProperty('--brand-midnight', presetColors.midnight);
        document.documentElement.style.setProperty('--brand-navy', presetColors.navy);
        document.documentElement.style.setProperty('--brand-blue', presetColors.blue);
        document.documentElement.style.setProperty('--brand-cream', presetColors.cream);
    };

    const handleColorChange = (key: keyof BrandThemeTokens, value: string) => {
        brandingForm.setData(key, value);
        document.documentElement.style.setProperty(`--brand-${key}`, value);
    };

    const handleSaveBranding = (e: React.FormEvent) => {
        e.preventDefault();
        brandingForm.patch(route('settings.branding.update'), {
            preserveScroll: true,
            onSuccess: () => {
                document.documentElement.style.setProperty('--brand-midnight', brandingForm.data.midnight);
                document.documentElement.style.setProperty('--brand-navy', brandingForm.data.navy);
                document.documentElement.style.setProperty('--brand-blue', brandingForm.data.blue);
                document.documentElement.style.setProperty('--brand-cream', brandingForm.data.cream);
                setBrandFeedback({
                    type: 'success',
                    message: 'Brand theme updated system-wide! All users will now see these colors.',
                });
                setTimeout(() => setBrandFeedback(null), 4000);
            },
            onError: (errs) => {
                setBrandFeedback({
                    type: 'error',
                    message: Object.values(errs)[0] || 'Failed to update theme colors. Please check hex values.',
                });
            },
        });
    };

    const handleResetBranding = () => {
        if (!confirm('Reset the system company theme back to official HS Creations defaults (#010736, #0D1C42, #22396F, #FCF1D0)?')) {
            return;
        }

        router.post(
            route('settings.branding.reset'),
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    const defaults: BrandThemeTokens = {
                        midnight: '#010736',
                        navy: '#0D1C42',
                        blue: '#22396F',
                        cream: '#FCF1D0',
                    };
                    brandingForm.setData(defaults);
                    document.documentElement.style.setProperty('--brand-midnight', defaults.midnight);
                    document.documentElement.style.setProperty('--brand-navy', defaults.navy);
                    document.documentElement.style.setProperty('--brand-blue', defaults.blue);
                    document.documentElement.style.setProperty('--brand-cream', defaults.cream);
                    setBrandFeedback({
                        type: 'success',
                        message: 'Brand theme restored to official HS Creations defaults.',
                    });
                    setTimeout(() => setBrandFeedback(null), 4000);
                },
            }
        );
    };

    const handleAddDepartment = (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = newDepartmentName.trim();
        if (!trimmed) return;
        if (managedDepartments.some((d) => d.toLowerCase() === trimmed.toLowerCase())) {
            setDeptFeedback(`'${trimmed}' is already in the department list.`);
            return;
        }

        const nextDepts = [...managedDepartments, trimmed];
        setManagedDepartments(nextDepts);
        setNewDepartmentName('');
        saveDepartmentsToServer(nextDepts);
    };

    const handleRemoveDepartment = (deptToRemove: string) => {
        if (managedDepartments.length <= 1) {
            setDeptFeedback('You must retain at least one active department.');
            return;
        }
        const nextDepts = managedDepartments.filter((d) => d !== deptToRemove);
        setManagedDepartments(nextDepts);
        saveDepartmentsToServer(nextDepts);
    };

    const saveDepartmentsToServer = (deptsToSave: string[]) => {
        setIsSavingDepartments(true);
        setDeptFeedback(null);
        router.patch(
            route('settings.departments.update'),
            { departments: deptsToSave },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setIsSavingDepartments(false);
                    setDeptFeedback('Departments updated successfully.');
                    setTimeout(() => setDeptFeedback(null), 3000);
                },
                onError: (errors) => {
                    setIsSavingDepartments(false);
                    setDeptFeedback(errors.departments || 'Failed to update departments.');
                },
            }
        );
    };

    // Modal state for workflow stages
    const [addModalOpen, setAddModalOpen] = useState(false);
    const [editingStage, setEditingStage] = useState<WorkflowStage | null>(null);
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [stageToDelete, setStageToDelete] = useState<WorkflowStage | null>(null);

    // Form for Adding Stage
    const addForm = useForm({
        name: '',
        color: '#EA580C',
        description: '',
        is_active: true,
    });

    // Form for Editing Stage
    const editForm = useForm({
        name: '',
        color: '#EA580C',
        description: '',
        is_active: true,
    });

    // Company Settings Form
    const [companyModalOpen, setCompanyModalOpen] = useState(false);
    const companyForm = useForm({
        name: company.name || 'HS Creations',
        tagline: company.tagline || '',
        email: company.email || 'operations@hscreations.com.au',
        phone: company.phone || '+61 400 000 000',
        address: company.address || 'Sydney, NSW, Australia',
        currency: company.currency || 'AUD ($)',
        timezone: company.timezone || 'Australia/Sydney',
    });

    const handleUpdateCompany = (e: React.FormEvent) => {
        e.preventDefault();
        companyForm.patch(route('settings.company.update'), {
            onSuccess: () => {
                setCompanyModalOpen(false);
            },
        });
    };

    // SMS Broadcast Settings Form
    const [smsModalOpen, setSmsModalOpen] = useState(false);
    const smsForm = useForm({
        username: smsSettings.username || '',
        password: '',
        from: smsSettings.from || 'HSCreations',
    });

    const handleUpdateSms = (e: React.FormEvent) => {
        e.preventDefault();
        smsForm.patch(route('settings.sms.update'), {
            preserveScroll: true,
            onSuccess: () => {
                setSmsModalOpen(false);
                smsForm.reset('password');
            },
        });
    };

    const handleCreateStage = (e: React.FormEvent) => {
        e.preventDefault();
        addForm.post(route('workflow-stages.store'), {
            onSuccess: () => {
                setAddModalOpen(false);
                addForm.reset();
            },
        });
    };

    const handleOpenEdit = (stage: WorkflowStage) => {
        setEditingStage(stage);
        editForm.setData({
            name: stage.name,
            color: stage.color || '#EA580C',
            description: stage.description || '',
            is_active: stage.is_active,
        });
    };

    const handleUpdateStage = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingStage) return;

        editForm.patch(route('workflow-stages.update', editingStage.id), {
            onSuccess: () => {
                setEditingStage(null);
            },
        });
    };

    const handleConfirmDelete = () => {
        if (!stageToDelete) return;
        router.delete(route('workflow-stages.destroy', stageToDelete.id), {
            onSuccess: () => {
                setDeleteModalOpen(false);
                setStageToDelete(null);
            },
        });
    };

    const handleMove = (index: number, direction: 'up' | 'down') => {
        const targetIndex = direction === 'up' ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= stages.length) return;

        const newStages = [...stages];
        const temp = newStages[index];
        newStages[index] = newStages[targetIndex];
        newStages[targetIndex] = temp;

        const stageIds = newStages.map((s) => s.id);

        router.patch(
            route('workflow-stages.reorder'),
            { stage_ids: stageIds },
            { preserveScroll: true }
        );
    };

    return (
        <AppLayout
            header={
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2">
                            <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2">
                                <Settings className="h-6 w-6 text-[#EA580C]" />
                                System Settings
                            </h1>
                            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                                Admin Console
                            </span>
                        </div>
                        <p className="text-sm text-muted-foreground mt-0.5">
                            Manage operational workflow stages, company parameters, and system configuration.
                        </p>
                    </div>

                    {activeTab === 'workflow' && (
                        <Button
                            variant="glow"
                            onClick={() => setAddModalOpen(true)}
                            className="gap-2 shadow-sm self-start sm:self-auto"
                        >
                            <Plus className="h-4 w-4" />
                            <span>Add New Stage</span>
                        </Button>
                    )}
                </div>
            }
        >
            <Head title="Settings - Admin" />

            <div className="max-w-6xl mx-auto space-y-6">
                {/* Settings Navigation Tabs */}
                <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-accent/30 border border-border/80">
                    <button
                        type="button"
                        onClick={() => setActiveTab('workflow')}
                        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                            activeTab === 'workflow'
                                ? 'bg-primary text-primary-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground hover:bg-accent/50'
                        }`}
                    >
                        <Sliders className="h-4 w-4" />
                        <span>Workflow Stages</span>
                        <span
                            className={`text-[11px] px-2 py-0.2 rounded-full font-mono ${
                                activeTab === 'workflow'
                                    ? 'bg-black/20 text-white'
                                    : 'bg-secondary text-foreground'
                            }`}
                        >
                            {stages.length}
                        </span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab('company')}
                        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                            activeTab === 'company'
                                ? 'bg-primary text-primary-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground hover:bg-accent/50'
                        }`}
                    >
                        <Building2 className="h-4 w-4" />
                        <span>Company & Branding</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab('roles')}
                        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
                            activeTab === 'roles'
                                ? 'bg-primary text-primary-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground hover:bg-accent/50'
                        }`}
                    >
                        <Shield className="h-4 w-4" />
                        <span>Roles & Departments</span>
                    </button>
                </div>

                {/* TAB 1: WORKFLOW STAGES SECTION */}
                {activeTab === 'workflow' && (
                    <div className="space-y-6">
                        {/* Flexible Workflow Explanation Banner */}
                        <div className="p-4 rounded-2xl border border-primary/20 bg-card flex items-start gap-3.5 shadow-sm">
                            <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                                <Info className="h-5 w-5" />
                            </div>
                            <div className="text-sm">
                                <h4 className="font-semibold text-foreground">
                                    Operational Workflow Pipeline
                                </h4>
                                <p className="text-muted-foreground mt-0.5 leading-relaxed text-xs sm:text-sm">
                                    Stages define the operational milestones for work orders and site leads. Stages are non-linear; technicians and managers can advance, repeat, or adjust stages as jobs evolve on site. Reorder stages using the arrows below to update their sequence.
                                </p>
                            </div>
                        </div>

                        {/* Stages List */}
                        <div className="bg-card rounded-2xl border border-border/80 shadow-sm overflow-hidden">
                            <div className="p-4 sm:p-5 border-b border-border/60 flex items-center justify-between">
                                <div>
                                    <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                                        <Layers className="h-4 w-4 text-primary" />
                                        Configured Stages ({stages.length})
                                    </h2>
                                    <p className="text-xs text-muted-foreground">
                                        Use the up and down arrows to arrange the operational sequence.
                                    </p>
                                </div>

                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setAddModalOpen(true)}
                                    className="gap-1.5 text-xs text-primary border-primary/30 hover:bg-primary/10"
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                    <span>New Stage</span>
                                </Button>
                            </div>

                            <div className="divide-y divide-border/60">
                                {stages.map((stage, index) => {
                                    const isFirst = index === 0;
                                    const isLast = index === stages.length - 1;

                                    return (
                                        <motion.div
                                            key={stage.id}
                                            layout
                                            initial={{ opacity: 0, y: 5 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-muted/30 transition-colors"
                                        >
                                            {/* Left: Reorder arrows & Stage info */}
                                            <div className="flex items-center gap-3.5 min-w-0">
                                                {/* Up / Down Reorder buttons */}
                                                <div className="flex flex-col gap-0.5 shrink-0">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleMove(index, 'up')}
                                                        disabled={isFirst}
                                                        className={`p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors ${
                                                            isFirst ? 'opacity-30 cursor-not-allowed' : ''
                                                        }`}
                                                        title="Move Up"
                                                    >
                                                        <ArrowUp className="h-3.5 w-3.5" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleMove(index, 'down')}
                                                        disabled={isLast}
                                                        className={`p-1 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors ${
                                                            isLast ? 'opacity-30 cursor-not-allowed' : ''
                                                        }`}
                                                        title="Move Down"
                                                    >
                                                        <ArrowDown className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>

                                                {/* Order number */}
                                                <div className="h-7 w-7 rounded-lg bg-muted text-muted-foreground font-mono text-xs font-bold flex items-center justify-center shrink-0">
                                                    {index + 1}
                                                </div>

                                                {/* Color indicator dot */}
                                                <div
                                                    className="h-4 w-4 rounded-full ring-2 ring-background shrink-0 shadow-sm"
                                                    style={{ backgroundColor: stage.color || '#EA580C' }}
                                                />

                                                {/* Stage Details */}
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="font-bold text-sm sm:text-base text-foreground">
                                                            {stage.name}
                                                        </span>

                                                        {stage.is_default && (
                                                            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                                                                Default Initial
                                                            </span>
                                                        )}

                                                        {!stage.is_active && (
                                                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                                                                Inactive
                                                            </span>
                                                        )}
                                                    </div>

                                                    {stage.description && (
                                                        <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                                                            {stage.description}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Right: Job counts & actions */}
                                            <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/40">
                                                {/* Active Jobs in this stage */}
                                                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-accent/50 border border-border text-xs font-medium text-foreground">
                                                    <Briefcase className="h-3.5 w-3.5 text-muted-foreground" />
                                                    <span>
                                                        <strong className="font-bold text-primary">
                                                            {stage.jobs_count ?? 0}
                                                        </strong>{' '}
                                                        job{stage.jobs_count === 1 ? '' : 's'}
                                                    </span>
                                                </div>

                                                {/* Edit Button */}
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => handleOpenEdit(stage)}
                                                    className="h-8 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                                                >
                                                    <Edit2 className="h-3.5 w-3.5 mr-1" />
                                                    Edit
                                                </Button>

                                                {/* Delete Button */}
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    disabled={stage.is_default || (stage.jobs_count ?? 0) > 0}
                                                    onClick={() => {
                                                        setStageToDelete(stage);
                                                        setDeleteModalOpen(true);
                                                    }}
                                                    className={`h-8 px-2.5 text-xs ${
                                                        stage.is_default || (stage.jobs_count ?? 0) > 0
                                                            ? 'opacity-40 cursor-not-allowed text-muted-foreground'
                                                            : 'text-destructive hover:text-destructive hover:bg-destructive/10'
                                                    }`}
                                                    title={
                                                        stage.is_default
                                                            ? 'Default stage cannot be deleted'
                                                            : (stage.jobs_count ?? 0) > 0
                                                            ? 'Stage has active jobs and cannot be deleted'
                                                            : 'Delete stage'
                                                    }
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </Button>
                                            </div>
                                        </motion.div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 2: COMPANY & BRANDING SECTION */}
                {activeTab === 'company' && (
                    <div className="space-y-6">
                        <div className="bg-card rounded-2xl border border-border/80 p-5 sm:p-6 shadow-sm space-y-5">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/60">
                                <div className="flex items-center gap-3">
                                    <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                        <Building2 className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <h3 className="text-base font-bold text-foreground">
                                            Company Profile & Operations Info
                                        </h3>
                                        <p className="text-xs text-muted-foreground">
                                            Business identity parameters used across work orders and client touchpoints.
                                        </p>
                                    </div>
                                </div>

                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setCompanyModalOpen(true)}
                                    className="gap-2 font-bold text-xs h-9 self-start sm:self-auto border-border/80"
                                >
                                    <Edit2 className="h-3.5 w-3.5 text-primary" />
                                    <span>Edit Operations Profile</span>
                                </Button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                                <div className="p-3.5 rounded-xl bg-accent/20 border border-border/60 space-y-1">
                                    <span className="text-muted-foreground block font-medium">Business Name</span>
                                    <p className="font-bold text-sm text-foreground">{company.name}</p>
                                </div>

                                <div className="p-3.5 rounded-xl bg-accent/20 border border-border/60 space-y-1">
                                    <span className="text-muted-foreground block font-medium">Tagline / Industry</span>
                                    <p className="font-semibold text-sm text-foreground">{company.tagline}</p>
                                </div>

                                <div className="p-3.5 rounded-xl bg-accent/20 border border-border/60 space-y-1">
                                    <span className="text-muted-foreground block font-medium">Operations Email</span>
                                    <p className="font-semibold text-sm text-primary">{company.email}</p>
                                </div>

                                <div className="p-3.5 rounded-xl bg-accent/20 border border-border/60 space-y-1">
                                    <span className="text-muted-foreground block font-medium">Contact Phone</span>
                                    <p className="font-semibold text-sm text-foreground">{company.phone}</p>
                                </div>

                                <div className="p-3.5 rounded-xl bg-accent/20 border border-border/60 space-y-1">
                                    <span className="text-muted-foreground block font-medium">Default Currency</span>
                                    <p className="font-bold text-sm text-foreground">{company.currency}</p>
                                </div>

                                <div className="p-3.5 rounded-xl bg-accent/20 border border-border/60 space-y-1">
                                    <span className="text-muted-foreground block font-medium">System Timezone</span>
                                    <p className="font-bold text-sm text-foreground">{company.timezone}</p>
                                </div>

                                <div className="col-span-1 sm:col-span-2 p-3.5 rounded-xl bg-accent/20 border border-border/60 space-y-1">
                                    <span className="text-muted-foreground block font-medium">HQ / Depot Address</span>
                                    <p className="font-semibold text-sm text-foreground">{company.address}</p>
                                </div>
                            </div>
                        </div>

                        {/* SMS Broadcast Integration (smsbroadcast.com.au) */}
                        <div className="bg-card rounded-2xl border border-border/80 p-5 sm:p-6 shadow-sm space-y-5">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/60">
                                <div className="flex items-center gap-3">
                                    <div className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                        <MessageSquare className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h3 className="text-base font-bold text-foreground">
                                                SMS Broadcast Integration (smsbroadcast.com.au)
                                            </h3>
                                            {smsSettings.is_configured ? (
                                                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                                                    <CheckCircle2 className="h-2.5 w-2.5" />
                                                    <span>Active</span>
                                                </span>
                                            ) : (
                                                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 flex items-center gap-1">
                                                    <AlertCircle className="h-2.5 w-2.5" />
                                                    <span>Setup Required</span>
                                                </span>
                                            )}
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-0.5">
                                            Used to dispatch automated &amp; manual SMS notifications (e.g. "On Our Way for Measurement" with driving travel ETA).
                                        </p>
                                    </div>
                                </div>

                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setSmsModalOpen(true)}
                                    className="gap-2 font-bold text-xs h-9 self-start sm:self-auto border-border/80"
                                >
                                    <Edit2 className="h-3.5 w-3.5 text-primary" />
                                    <span>Configure SMS Gateway</span>
                                </Button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                                <div className="p-3.5 rounded-xl bg-accent/20 border border-border/60 space-y-1">
                                    <span className="text-muted-foreground block font-medium">Gateway Username</span>
                                    <p className="font-bold text-sm text-foreground">
                                        {smsSettings.username || <span className="text-muted-foreground font-normal italic">Not configured</span>}
                                    </p>
                                </div>

                                <div className="p-3.5 rounded-xl bg-accent/20 border border-border/60 space-y-1">
                                    <span className="text-muted-foreground block font-medium">Account Password</span>
                                    <p className="font-semibold text-sm text-foreground">
                                        {smsSettings.has_password ? '••••••••••••' : <span className="text-amber-600 font-normal italic">Password not set</span>}
                                    </p>
                                </div>

                                <div className="p-3.5 rounded-xl bg-accent/20 border border-border/60 space-y-1">
                                    <span className="text-muted-foreground block font-medium">Sender ID (From)</span>
                                    <p className="font-bold text-sm text-foreground">{smsSettings.from || 'HSCreations'}</p>
                                </div>
                            </div>
                        </div>

                        {/* System Brand Theme & Color Customizer */}
                        <div className="bg-card rounded-2xl border border-border/80 p-5 sm:p-6 shadow-sm space-y-6">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border/60">
                                <div className="flex items-center gap-3">
                                    <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                        <Palette className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h3 className="text-base font-bold text-foreground">
                                                Company Branding & Color Theme
                                            </h3>
                                            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                                                System-Wide
                                            </span>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            Customize the 4 core brand colors applied globally across all layouts, sidebars, navigation, cards, and buttons.
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 self-start sm:self-auto">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={handleResetBranding}
                                        className="gap-1.5 text-xs h-9 border-border/80 text-muted-foreground hover:text-foreground"
                                    >
                                        <RotateCcw className="h-3.5 w-3.5" />
                                        <span>Reset to Brand Defaults</span>
                                    </Button>
                                </div>
                            </div>

                            {brandFeedback && (
                                <div
                                    className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                                        brandFeedback.type === 'success'
                                            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                                            : 'bg-destructive/10 border-destructive/20 text-destructive'
                                    }`}
                                >
                                    {brandFeedback.type === 'success' ? (
                                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                                    ) : (
                                        <AlertCircle className="h-4 w-4 shrink-0" />
                                    )}
                                    <span className="font-medium">{brandFeedback.message}</span>
                                </div>
                            )}

                            {/* 1-Click Quick Theme Presets */}
                            <div className="space-y-2.5">
                                <div className="flex items-center justify-between">
                                    <Label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                                        <Sparkles className="h-3.5 w-3.5 text-primary" />
                                        1-Click Curated Presets
                                    </Label>
                                    <span className="text-[11px] text-muted-foreground">
                                        Strict Zero-Gradient High-Contrast Palettes
                                    </span>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-2.5">
                                    {THEME_PRESETS.map((preset) => {
                                        const isCurrent =
                                            brandingForm.data.midnight.toLowerCase() === preset.colors.midnight.toLowerCase() &&
                                            brandingForm.data.navy.toLowerCase() === preset.colors.navy.toLowerCase() &&
                                            brandingForm.data.blue.toLowerCase() === preset.colors.blue.toLowerCase() &&
                                            brandingForm.data.cream.toLowerCase() === preset.colors.cream.toLowerCase();

                                        return (
                                            <button
                                                key={preset.name}
                                                type="button"
                                                onClick={() => handleApplyPreset(preset.colors)}
                                                className={`p-3 rounded-xl border text-left transition-all relative ${
                                                    isCurrent
                                                        ? 'border-primary ring-2 ring-primary/20 bg-accent/40 shadow-xs'
                                                        : 'border-border/70 hover:border-border hover:bg-accent/20 bg-card'
                                                }`}
                                            >
                                                <div className="flex items-center justify-between mb-2">
                                                    <span className="text-xs font-bold text-foreground truncate pr-1">
                                                        {preset.name}
                                                    </span>
                                                    {isCurrent && (
                                                        <span className="h-4 w-4 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                                                            <Check className="h-2.5 w-2.5" />
                                                        </span>
                                                    )}
                                                </div>

                                                {/* Color Swatches Quad */}
                                                <div className="grid grid-cols-4 gap-1 h-6 rounded-md overflow-hidden p-0.5 bg-black/10 dark:bg-white/5 border border-border/40 mb-1.5">
                                                    <div
                                                        className="rounded-sm h-full"
                                                        style={{ backgroundColor: preset.colors.midnight }}
                                                        title={`Base: ${preset.colors.midnight}`}
                                                    />
                                                    <div
                                                        className="rounded-sm h-full"
                                                        style={{ backgroundColor: preset.colors.navy }}
                                                        title={`Surface: ${preset.colors.navy}`}
                                                    />
                                                    <div
                                                        className="rounded-sm h-full"
                                                        style={{ backgroundColor: preset.colors.blue }}
                                                        title={`Action: ${preset.colors.blue}`}
                                                    />
                                                    <div
                                                        className="rounded-sm h-full"
                                                        style={{ backgroundColor: preset.colors.cream }}
                                                        title={`Accent: ${preset.colors.cream}`}
                                                    />
                                                </div>

                                                <p className="text-[10px] text-muted-foreground line-clamp-1">
                                                    {preset.description}
                                                </p>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Color Form Inputs & Live Preview */}
                            <form onSubmit={handleSaveBranding} className="space-y-6 pt-2">
                                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                                    {/* Left 7 cols: 4 Token Editors */}
                                    <div className="lg:col-span-7 space-y-4">
                                        <div className="flex items-center justify-between">
                                            <Label className="text-xs font-bold text-foreground">
                                                Custom Color Tokens
                                            </Label>
                                            <span className="text-[11px] text-muted-foreground font-mono">
                                                Hex color format (#RRGGBB)
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                            {/* Token 1: Midnight */}
                                            <div className="p-3.5 rounded-xl border border-border/70 bg-accent/10 space-y-2.5">
                                                <div className="flex items-center justify-between">
                                                    <div>
                                                        <Label className="text-xs font-bold text-foreground block">
                                                            Midnight Base
                                                        </Label>
                                                        <span className="text-[10px] text-muted-foreground block">
                                                            Sidebars & Primary Base
                                                        </span>
                                                    </div>
                                                    <div
                                                        className="h-8 w-8 rounded-lg border border-border/80 shadow-xs shrink-0"
                                                        style={{ backgroundColor: brandingForm.data.midnight }}
                                                    />
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <input
                                                        type="color"
                                                        value={brandingForm.data.midnight}
                                                        onChange={(e) => handleColorChange('midnight', e.target.value)}
                                                        className="h-9 w-10 rounded-lg border border-border bg-transparent cursor-pointer p-0.5 shrink-0"
                                                    />
                                                    <Input
                                                        type="text"
                                                        maxLength={7}
                                                        value={brandingForm.data.midnight}
                                                        onChange={(e) => handleColorChange('midnight', e.target.value)}
                                                        placeholder="#010736"
                                                        className="h-9 font-mono text-xs uppercase"
                                                    />
                                                </div>
                                                {brandingForm.errors.midnight && (
                                                    <p className="text-[11px] text-destructive">{brandingForm.errors.midnight}</p>
                                                )}
                                            </div>

                                            {/* Token 2: Navy */}
                                            <div className="p-3.5 rounded-xl border border-border/70 bg-accent/10 space-y-2.5">
                                                <div className="flex items-center justify-between">
                                                    <div>
                                                        <Label className="text-xs font-bold text-foreground block">
                                                            Slate Navy
                                                        </Label>
                                                        <span className="text-[10px] text-muted-foreground block">
                                                            Cards & Surface Elevation
                                                        </span>
                                                    </div>
                                                    <div
                                                        className="h-8 w-8 rounded-lg border border-border/80 shadow-xs shrink-0"
                                                        style={{ backgroundColor: brandingForm.data.navy }}
                                                    />
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <input
                                                        type="color"
                                                        value={brandingForm.data.navy}
                                                        onChange={(e) => handleColorChange('navy', e.target.value)}
                                                        className="h-9 w-10 rounded-lg border border-border bg-transparent cursor-pointer p-0.5 shrink-0"
                                                    />
                                                    <Input
                                                        type="text"
                                                        maxLength={7}
                                                        value={brandingForm.data.navy}
                                                        onChange={(e) => handleColorChange('navy', e.target.value)}
                                                        placeholder="#0D1C42"
                                                        className="h-9 font-mono text-xs uppercase"
                                                    />
                                                </div>
                                                {brandingForm.errors.navy && (
                                                    <p className="text-[11px] text-destructive">{brandingForm.errors.navy}</p>
                                                )}
                                            </div>

                                            {/* Token 3: Steel Blue */}
                                            <div className="p-3.5 rounded-xl border border-border/70 bg-accent/10 space-y-2.5">
                                                <div className="flex items-center justify-between">
                                                    <div>
                                                        <Label className="text-xs font-bold text-foreground block">
                                                            Steel Blue Action
                                                        </Label>
                                                        <span className="text-[10px] text-muted-foreground block">
                                                            Buttons & Active Tabs
                                                        </span>
                                                    </div>
                                                    <div
                                                        className="h-8 w-8 rounded-lg border border-border/80 shadow-xs shrink-0"
                                                        style={{ backgroundColor: brandingForm.data.blue }}
                                                    />
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <input
                                                        type="color"
                                                        value={brandingForm.data.blue}
                                                        onChange={(e) => handleColorChange('blue', e.target.value)}
                                                        className="h-9 w-10 rounded-lg border border-border bg-transparent cursor-pointer p-0.5 shrink-0"
                                                    />
                                                    <Input
                                                        type="text"
                                                        maxLength={7}
                                                        value={brandingForm.data.blue}
                                                        onChange={(e) => handleColorChange('blue', e.target.value)}
                                                        placeholder="#22396F"
                                                        className="h-9 font-mono text-xs uppercase"
                                                    />
                                                </div>
                                                {brandingForm.errors.blue && (
                                                    <p className="text-[11px] text-destructive">{brandingForm.errors.blue}</p>
                                                )}
                                            </div>

                                            {/* Token 4: Warm Cream */}
                                            <div className="p-3.5 rounded-xl border border-border/70 bg-accent/10 space-y-2.5">
                                                <div className="flex items-center justify-between">
                                                    <div>
                                                        <Label className="text-xs font-bold text-foreground block">
                                                            Warm Cream Accent
                                                        </Label>
                                                        <span className="text-[10px] text-muted-foreground block">
                                                            High-Contrast Text & Accents
                                                        </span>
                                                    </div>
                                                    <div
                                                        className="h-8 w-8 rounded-lg border border-border/80 shadow-xs shrink-0"
                                                        style={{ backgroundColor: brandingForm.data.cream }}
                                                    />
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <input
                                                        type="color"
                                                        value={brandingForm.data.cream}
                                                        onChange={(e) => handleColorChange('cream', e.target.value)}
                                                        className="h-9 w-10 rounded-lg border border-border bg-transparent cursor-pointer p-0.5 shrink-0"
                                                    />
                                                    <Input
                                                        type="text"
                                                        maxLength={7}
                                                        value={brandingForm.data.cream}
                                                        onChange={(e) => handleColorChange('cream', e.target.value)}
                                                        placeholder="#FCF1D0"
                                                        className="h-9 font-mono text-xs uppercase"
                                                    />
                                                </div>
                                                {brandingForm.errors.cream && (
                                                    <p className="text-[11px] text-destructive">{brandingForm.errors.cream}</p>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Right 5 cols: Live System Theme Preview */}
                                    <div className="lg:col-span-5 space-y-3">
                                        <div className="flex items-center justify-between">
                                            <Label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                                                <Paintbrush className="h-3.5 w-3.5 text-primary" />
                                                Live Application Preview
                                            </Label>
                                            <span className="text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md">
                                                Instant
                                            </span>
                                        </div>

                                        {/* Mockup Window */}
                                        <div
                                            className="rounded-xl border border-border/80 overflow-hidden shadow-md flex flex-col text-xs"
                                            style={{ backgroundColor: brandingForm.data.midnight }}
                                        >
                                            {/* Mock Header */}
                                            <div
                                                className="px-3 py-2 border-b flex items-center justify-between"
                                                style={{
                                                    backgroundColor: brandingForm.data.navy,
                                                    borderColor: 'rgba(255,255,255,0.1)',
                                                }}
                                            >
                                                <div className="flex items-center gap-2">
                                                    <div className="h-2 w-2 rounded-full bg-red-400" />
                                                    <div className="h-2 w-2 rounded-full bg-amber-400" />
                                                    <div className="h-2 w-2 rounded-full bg-emerald-400" />
                                                    <span
                                                        className="font-bold text-[11px] ml-1 tracking-tight"
                                                        style={{ color: brandingForm.data.cream }}
                                                    >
                                                        HS Creations
                                                    </span>
                                                </div>
                                                <span
                                                    className="text-[10px] px-2 py-0.5 rounded font-bold"
                                                    style={{
                                                        backgroundColor: brandingForm.data.blue,
                                                        color: brandingForm.data.cream,
                                                    }}
                                                >
                                                    v2.4
                                                </span>
                                            </div>

                                            {/* Mock Body */}
                                            <div className="p-3 grid grid-cols-12 gap-2.5">
                                                {/* Mini Sidebar */}
                                                <div
                                                    className="col-span-4 rounded-lg p-2 space-y-1.5 border"
                                                    style={{
                                                        backgroundColor: brandingForm.data.midnight,
                                                        borderColor: 'rgba(255,255,255,0.08)',
                                                    }}
                                                >
                                                    <div
                                                        className="px-2 py-1 rounded text-[10px] font-bold"
                                                        style={{
                                                            backgroundColor: brandingForm.data.blue,
                                                            color: brandingForm.data.cream,
                                                        }}
                                                    >
                                                        Jobs Pipeline
                                                    </div>
                                                    <div
                                                        className="px-2 py-1 rounded text-[10px] opacity-70"
                                                        style={{ color: brandingForm.data.cream }}
                                                    >
                                                        Leads & Quotes
                                                    </div>
                                                    <div
                                                        className="px-2 py-1 rounded text-[10px] opacity-70"
                                                        style={{ color: brandingForm.data.cream }}
                                                    >
                                                        Team Chat
                                                    </div>
                                                </div>

                                                {/* Mini Content Card */}
                                                <div
                                                    className="col-span-8 rounded-lg p-2.5 space-y-2 border"
                                                    style={{
                                                        backgroundColor: brandingForm.data.navy,
                                                        borderColor: 'rgba(255,255,255,0.1)',
                                                    }}
                                                >
                                                    <div className="flex items-center justify-between">
                                                        <span
                                                            className="font-bold text-[11px]"
                                                            style={{ color: brandingForm.data.cream }}
                                                        >
                                                            JOB-2026-084
                                                        </span>
                                                        <span
                                                            className="text-[9px] font-bold px-1.5 py-0.5 rounded"
                                                            style={{
                                                                backgroundColor: brandingForm.data.blue,
                                                                color: brandingForm.data.cream,
                                                            }}
                                                        >
                                                            In Fabrication
                                                        </span>
                                                    </div>

                                                    <p
                                                        className="text-[10px] line-clamp-2 opacity-80"
                                                        style={{ color: brandingForm.data.cream }}
                                                    >
                                                        Illuminated Pylon Signage with acrylic fabricated letters and LED halo modules.
                                                    </p>

                                                    <div className="flex items-center justify-end gap-1.5 pt-1">
                                                        <button
                                                            type="button"
                                                            className="px-2 py-1 rounded text-[10px] font-bold"
                                                            style={{
                                                                backgroundColor: brandingForm.data.blue,
                                                                color: brandingForm.data.cream,
                                                            }}
                                                        >
                                                            Open Job
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        <p className="text-[11px] text-muted-foreground italic">
                                            Preview updates in real-time as you tweak values or select presets.
                                        </p>
                                    </div>
                                </div>

                                {/* Save Button */}
                                <div className="flex items-center justify-end gap-3 pt-3 border-t border-border/60">
                                    <Button
                                        type="submit"
                                        disabled={brandingForm.processing}
                                        className="gap-2 font-bold text-xs h-9"
                                    >
                                        <Check className="h-4 w-4" />
                                        <span>
                                            {brandingForm.processing ? 'Saving System Theme...' : 'Save System Theme'}
                                        </span>
                                    </Button>
                                </div>
                            </form>
                        </div>

                        {/* Alerts Notification Center & Team Chat Color Theme Selection */}
                        <div className="bg-card rounded-2xl border border-border/80 p-5 sm:p-6 shadow-sm space-y-5">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border/60">
                                <div className="flex items-center gap-3">
                                    <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                        <MessageSquare className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2">
                                            <h3 className="text-base font-bold text-foreground">
                                                Notification Center & Team Chat Color Theme
                                            </h3>
                                            <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                                                Active
                                            </span>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            Choose the stylized visual theme for both the Notification Center alerts drawer and the Team Chat messenger.
                                        </p>
                                    </div>
                                </div>

                                {panelThemeFeedback && (
                                    <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg">
                                        {panelThemeFeedback}
                                    </span>
                                )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-1">
                                {allPanelThemes.map((pTheme) => {
                                    const isSelected = panelThemeId === pTheme.id;
                                    return (
                                        <button
                                            key={pTheme.id}
                                            type="button"
                                            onClick={() => {
                                                setPanelTheme(pTheme.id);
                                                setPanelThemeFeedback(`Switched theme to ${pTheme.name}`);
                                                setTimeout(() => setPanelThemeFeedback(null), 3500);
                                            }}
                                            className={`p-4 rounded-xl border text-left transition-all relative ${
                                                isSelected
                                                    ? 'border-primary ring-2 ring-primary/20 bg-accent/40 shadow-xs'
                                                    : 'border-border/70 hover:border-border hover:bg-accent/20 bg-card'
                                            }`}
                                        >
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-xs font-bold text-foreground truncate pr-1">
                                                    {pTheme.name}
                                                </span>
                                                {isSelected && (
                                                    <span className="h-4 w-4 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                                                        <Check className="h-2.5 w-2.5" />
                                                    </span>
                                                )}
                                            </div>

                                            {/* Color Swatches Quad */}
                                            <div className="grid grid-cols-4 gap-1 h-6 rounded-md overflow-hidden p-0.5 bg-black/10 dark:bg-white/5 border border-border/40 mb-2">
                                                {pTheme.previewSwatches.map((swatch, idx) => (
                                                    <div
                                                        key={idx}
                                                        className="rounded-sm h-full"
                                                        style={{ backgroundColor: swatch }}
                                                        title={swatch}
                                                    />
                                                ))}
                                            </div>

                                            <p className="text-[11px] text-muted-foreground line-clamp-2">
                                                {pTheme.description}
                                            </p>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                )}

                {/* TAB 3: ROLES & DEPARTMENTS MANAGEMENT */}
                {activeTab === 'roles' && (
                    <div className="space-y-6">
                        {/* Role Statistics KPI Ribbon */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="p-4 rounded-2xl border border-red-500/20 bg-red-500/5 shadow-xs flex items-center justify-between">
                                <div>
                                    <span className="text-[11px] font-bold text-red-600 dark:text-red-400 uppercase tracking-wider block">
                                        Administrators
                                    </span>
                                    <span className="text-2xl font-black text-foreground mt-0.5 block">
                                        {roleStats.admin_count}
                                    </span>
                                    <span className="text-[10px] text-muted-foreground">Full system access</span>
                                </div>
                                <div className="h-10 w-10 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                                    <Shield className="h-5 w-5" />
                                </div>
                            </div>

                            <div className="p-4 rounded-2xl border border-orange-500/20 bg-orange-500/5 shadow-xs flex items-center justify-between">
                                <div>
                                    <span className="text-[11px] font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider block">
                                        Staff Specialists
                                    </span>
                                    <span className="text-2xl font-black text-foreground mt-0.5 block">
                                        {roleStats.staff_count}
                                    </span>
                                    <span className="text-[10px] text-muted-foreground">Field & production team</span>
                                </div>
                                <div className="h-10 w-10 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                                    <Users className="h-5 w-5" />
                                </div>
                            </div>

                            <div className="p-4 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 shadow-xs flex items-center justify-between">
                                <div>
                                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block">
                                        Active Accounts
                                    </span>
                                    <span className="text-2xl font-black text-foreground mt-0.5 block">
                                        {roleStats.active_count}
                                    </span>
                                    <span className="text-[10px] text-muted-foreground">Available for assignments</span>
                                </div>
                                <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                    <CheckCircle2 className="h-5 w-5" />
                                </div>
                            </div>
                        </div>

                        {/* SECTION A: DEPARTMENT MANAGEMENT */}
                        <div className="bg-card rounded-2xl border border-border/80 p-5 sm:p-6 shadow-sm space-y-5">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border/60">
                                <div className="flex items-center gap-3">
                                    <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                        <Building2 className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <h3 className="text-base font-bold text-foreground">
                                            Company Departments Management
                                        </h3>
                                        <p className="text-xs text-muted-foreground">
                                            Manage operational departments used when onboarding and categorizing staff members.
                                        </p>
                                    </div>
                                </div>

                                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 self-start sm:self-auto">
                                    {managedDepartments.length} Departments Configured
                                </span>
                            </div>

                            {/* Add Department Input */}
                            <form onSubmit={handleAddDepartment} className="flex flex-col sm:flex-row gap-2 max-w-xl">
                                <Input
                                    type="text"
                                    placeholder="Enter new department name (e.g. CNC Routing, Fleet Maintenance)..."
                                    value={newDepartmentName}
                                    onChange={(e) => setNewDepartmentName(e.target.value)}
                                    className="h-10 text-xs flex-1 rounded-xl"
                                    disabled={isSavingDepartments}
                                />
                                <Button
                                    type="submit"
                                    variant="glow"
                                    disabled={isSavingDepartments || !newDepartmentName.trim()}
                                    className="gap-1.5 shrink-0 text-xs font-bold h-10 px-4"
                                >
                                    <Plus className="h-4 w-4" />
                                    <span>Add Department</span>
                                </Button>
                            </form>

                            {deptFeedback && (
                                <p className="text-xs font-medium text-primary animate-fade-in">
                                    {deptFeedback}
                                </p>
                            )}

                            {/* Department List Grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pt-1">
                                {managedDepartments.map((dept) => {
                                    const assignedCount = departmentCounts[dept] || 0;
                                    return (
                                        <div
                                            key={dept}
                                            className="p-3 rounded-xl border border-border/70 bg-accent/20 flex items-center justify-between gap-2 transition-all hover:bg-accent/40"
                                        >
                                            <div className="min-w-0 flex-1">
                                                <p className="text-xs font-bold text-foreground truncate">
                                                    {dept}
                                                </p>
                                                <p className="text-[10px] text-muted-foreground mt-0.5">
                                                    {assignedCount} {assignedCount === 1 ? 'member' : 'members'} assigned
                                                </p>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => handleRemoveDepartment(dept)}
                                                disabled={isSavingDepartments}
                                                className="h-7 w-7 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 flex items-center justify-center transition-colors shrink-0"
                                                title={`Remove ${dept} department`}
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* SECTION B: ROLE CAPABILITIES & PERMISSION MATRIX */}
                        <div className="bg-card rounded-2xl border border-border/80 p-5 sm:p-6 shadow-sm space-y-5">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border/60">
                                <div className="flex items-center gap-3">
                                    <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                        <Shield className="h-5 w-5" />
                                    </div>
                                    <div>
                                        <h3 className="text-base font-bold text-foreground">
                                            Role Capabilities & Access Matrix
                                        </h3>
                                        <p className="text-xs text-muted-foreground">
                                            Comparison of administrator and staff specialist system privileges.
                                        </p>
                                    </div>
                                </div>

                                <Link href={route('staff.index')}>
                                    <Button variant="glow" size="sm" className="gap-2 text-xs font-bold">
                                        <Users className="h-4 w-4" />
                                        <span>Manage Staff Team & Duties</span>
                                    </Button>
                                </Link>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs border border-border/60 rounded-xl overflow-hidden">
                                    <thead className="bg-muted/40 font-bold uppercase tracking-wider text-[11px] text-muted-foreground border-b border-border/60">
                                        <tr>
                                            <th className="p-3">Capability / Operation</th>
                                            <th className="p-3 text-center">Administrator</th>
                                            <th className="p-3 text-center">Staff Specialist</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/60">
                                        <tr>
                                            <td className="p-3 font-medium text-foreground">Create & Log New Jobs / Leads</td>
                                            <td className="p-3 text-center text-emerald-600 font-bold">✓ Full</td>
                                            <td className="p-3 text-center text-emerald-600 font-bold">✓ Full</td>
                                        </tr>
                                        <tr>
                                            <td className="p-3 font-medium text-foreground">Update Workflow Stages & Timeline Notes</td>
                                            <td className="p-3 text-center text-emerald-600 font-bold">✓ Full</td>
                                            <td className="p-3 text-center text-emerald-600 font-bold">✓ Full</td>
                                        </tr>
                                        <tr>
                                            <td className="p-3 font-medium text-foreground">Record Materials Used & Notes</td>
                                            <td className="p-3 text-center text-emerald-600 font-bold">✓ Full</td>
                                            <td className="p-3 text-center text-emerald-600 font-bold">✓ Full</td>
                                        </tr>
                                        <tr>
                                            <td className="p-3 font-medium text-foreground">Convert Leads to Confirmed Jobs</td>
                                            <td className="p-3 text-center text-emerald-600 font-bold">✓ Full</td>
                                            <td className="p-3 text-center text-emerald-600 font-bold">✓ Full</td>
                                        </tr>
                                        <tr>
                                            <td className="p-3 font-medium text-foreground">Manage Roles, Duties & Departments</td>
                                            <td className="p-3 text-center text-emerald-600 font-bold">✓ Full</td>
                                            <td className="p-3 text-center text-muted-foreground">✕ No Access</td>
                                        </tr>
                                        <tr>
                                            <td className="p-3 font-medium text-foreground">Configure System Settings & Pipeline Stages</td>
                                            <td className="p-3 text-center text-emerald-600 font-bold">✓ Full</td>
                                            <td className="p-3 text-center text-muted-foreground">✕ No Access</td>
                                        </tr>
                                        <tr>
                                            <td className="p-3 font-medium text-foreground">Provision & Deactivate Staff Accounts</td>
                                            <td className="p-3 text-center text-emerald-600 font-bold">✓ Full</td>
                                            <td className="p-3 text-center text-muted-foreground">✕ No Access</td>
                                        </tr>
                                        <tr>
                                            <td className="p-3 font-medium text-foreground">Archive and Restore Records (Zero Data Loss)</td>
                                            <td className="p-3 text-center text-emerald-600 font-bold">✓ Full</td>
                                            <td className="p-3 text-center text-muted-foreground">✕ No Access</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Create Stage Modal */}
            <Dialog open={addModalOpen} onOpenChange={setAddModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-lg font-bold">
                            <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                                <Plus className="h-4 w-4" />
                            </div>
                            Create Workflow Stage
                        </DialogTitle>
                        <DialogDescription>
                            Add a new stage to your flexible job lifecycle.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleCreateStage} className="space-y-4 py-2">
                        <div>
                            <Label htmlFor="stage_name">Stage Name *</Label>
                            <Input
                                id="stage_name"
                                placeholder="e.g. Site Inspection, Quality Check"
                                value={addForm.data.name}
                                onChange={(e) => addForm.setData('name', e.target.value)}
                                className="mt-1"
                                required
                            />
                            {addForm.errors.name && (
                                <p className="text-destructive text-xs mt-1">{addForm.errors.name}</p>
                            )}
                        </div>

                        <div>
                            <Label>Stage Color</Label>
                            <div className="flex flex-wrap gap-2 mt-1.5 mb-2">
                                {PRESET_COLORS.map((c) => (
                                    <button
                                        key={c.hex}
                                        type="button"
                                        onClick={() => addForm.setData('color', c.hex)}
                                        className={`h-7 w-7 rounded-full transition-transform border ${
                                            addForm.data.color === c.hex
                                                ? 'scale-125 ring-2 ring-primary ring-offset-2 border-white'
                                                : 'hover:scale-110 border-black/10 dark:border-white/10'
                                        }`}
                                        style={{ backgroundColor: c.hex }}
                                        title={c.label}
                                    />
                                ))}
                            </div>
                            <div className="flex items-center gap-2">
                                <input
                                    type="color"
                                    value={addForm.data.color}
                                    onChange={(e) => addForm.setData('color', e.target.value)}
                                    className="h-9 w-12 rounded cursor-pointer border border-border bg-card p-1"
                                />
                                <Input
                                    value={addForm.data.color}
                                    onChange={(e) => addForm.setData('color', e.target.value)}
                                    placeholder="#HEX"
                                    className="font-mono text-xs uppercase"
                                />
                                <div
                                    className="px-2.5 py-1 text-xs font-semibold rounded-md text-white whitespace-nowrap"
                                    style={{ backgroundColor: addForm.data.color }}
                                >
                                    Preview
                                </div>
                            </div>
                        </div>

                        <div>
                            <Label htmlFor="stage_desc">Description (Optional)</Label>
                            <Textarea
                                id="stage_desc"
                                rows={2}
                                placeholder="What occurs in this workflow phase..."
                                value={addForm.data.description}
                                onChange={(e) => addForm.setData('description', e.target.value)}
                                className="mt-1"
                            />
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                            <input
                                type="checkbox"
                                id="is_active"
                                checked={addForm.data.is_active}
                                onChange={(e) => addForm.setData('is_active', e.target.checked)}
                                className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                            />
                            <Label htmlFor="is_active" className="cursor-pointer text-sm font-normal">
                                Stage is active (selectable in jobs)
                            </Label>
                        </div>

                        <DialogFooter className="pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setAddModalOpen(false)}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                variant="glow"
                                disabled={addForm.processing}
                            >
                                {addForm.processing ? 'Creating...' : 'Create Stage'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Edit Stage Modal */}
            <Dialog open={editingStage !== null} onOpenChange={(open) => !open && setEditingStage(null)}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-lg font-bold">
                            <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                                <Edit2 className="h-4 w-4" />
                            </div>
                            Edit Workflow Stage
                        </DialogTitle>
                        <DialogDescription>
                            Update stage details, appearance, and activation status.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdateStage} className="space-y-4 py-2">
                        <div>
                            <Label htmlFor="edit_stage_name">Stage Name *</Label>
                            <Input
                                id="edit_stage_name"
                                value={editForm.data.name}
                                onChange={(e) => editForm.setData('name', e.target.value)}
                                className="mt-1"
                                required
                            />
                            {editForm.errors.name && (
                                <p className="text-destructive text-xs mt-1">{editForm.errors.name}</p>
                            )}
                        </div>

                        <div>
                            <Label>Stage Color</Label>
                            <div className="flex flex-wrap gap-2 mt-1.5 mb-2">
                                {PRESET_COLORS.map((c) => (
                                    <button
                                        key={c.hex}
                                        type="button"
                                        onClick={() => editForm.setData('color', c.hex)}
                                        className={`h-7 w-7 rounded-full transition-transform border ${
                                            editForm.data.color === c.hex
                                                ? 'scale-125 ring-2 ring-primary ring-offset-2 border-white'
                                                : 'hover:scale-110 border-black/10 dark:border-white/10'
                                        }`}
                                        style={{ backgroundColor: c.hex }}
                                        title={c.label}
                                    />
                                ))}
                            </div>
                            <div className="flex items-center gap-2">
                                <input
                                    type="color"
                                    value={editForm.data.color}
                                    onChange={(e) => editForm.setData('color', e.target.value)}
                                    className="h-9 w-12 rounded cursor-pointer border border-border bg-card p-1"
                                />
                                <Input
                                    value={editForm.data.color}
                                    onChange={(e) => editForm.setData('color', e.target.value)}
                                    placeholder="#HEX"
                                    className="font-mono text-xs uppercase"
                                />
                                <div
                                    className="px-2.5 py-1 text-xs font-semibold rounded-md text-white whitespace-nowrap"
                                    style={{ backgroundColor: editForm.data.color }}
                                >
                                    Preview
                                </div>
                            </div>
                        </div>

                        <div>
                            <Label htmlFor="edit_stage_desc">Description (Optional)</Label>
                            <Textarea
                                id="edit_stage_desc"
                                rows={2}
                                value={editForm.data.description}
                                onChange={(e) => editForm.setData('description', e.target.value)}
                                className="mt-1"
                            />
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                            <input
                                type="checkbox"
                                id="edit_is_active"
                                checked={editForm.data.is_active}
                                onChange={(e) => editForm.setData('is_active', e.target.checked)}
                                className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                            />
                            <Label htmlFor="edit_is_active" className="cursor-pointer text-sm font-normal">
                                Stage is active (selectable in jobs)
                            </Label>
                        </div>

                        <DialogFooter className="pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEditingStage(null)}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                variant="glow"
                                disabled={editForm.processing}
                            >
                                {editForm.processing ? 'Saving...' : 'Save Changes'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Delete Stage Confirmation Dialog */}
            <Dialog open={deleteModalOpen} onOpenChange={setDeleteModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-destructive">
                            <AlertCircle className="h-5 w-5" />
                            Delete Workflow Stage
                        </DialogTitle>
                        <DialogDescription className="space-y-2 pt-2">
                            <p>
                                Are you sure you want to delete the stage{' '}
                                <strong className="text-foreground">'{stageToDelete?.name}'</strong>?
                            </p>
                            <p className="text-xs text-muted-foreground">
                                This action cannot be undone. Only empty stages without associated jobs can be removed.
                            </p>
                        </DialogDescription>
                    </DialogHeader>

                    <DialogFooter className="pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                                setDeleteModalOpen(false);
                                setStageToDelete(null);
                            }}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={handleConfirmDelete}
                        >
                            Yes, Delete Stage
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Edit Company Operations Profile Modal */}
            <Dialog open={companyModalOpen} onOpenChange={setCompanyModalOpen}>
                <DialogContent className="max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-lg font-bold">
                            <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                                <Building2 className="h-4 w-4" />
                            </div>
                            Edit Company Operations Profile
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Update corporate identity and operational parameters used across system documents.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdateCompany} className="space-y-4 pt-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="comp_name" className="text-xs font-bold">Business Name</Label>
                                <Input
                                    id="comp_name"
                                    value={companyForm.data.name}
                                    onChange={(e) => companyForm.setData('name', e.target.value)}
                                    required
                                />
                                {companyForm.errors.name && (
                                    <p className="text-xs text-destructive">{companyForm.errors.name}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="comp_tagline" className="text-xs font-bold">Industry / Tagline</Label>
                                <Input
                                    id="comp_tagline"
                                    value={companyForm.data.tagline}
                                    onChange={(e) => companyForm.setData('tagline', e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="comp_email" className="text-xs font-bold">Operations Email</Label>
                                <Input
                                    id="comp_email"
                                    type="email"
                                    value={companyForm.data.email}
                                    onChange={(e) => companyForm.setData('email', e.target.value)}
                                    required
                                />
                                {companyForm.errors.email && (
                                    <p className="text-xs text-destructive">{companyForm.errors.email}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="comp_phone" className="text-xs font-bold">Phone Number</Label>
                                <Input
                                    id="comp_phone"
                                    value={companyForm.data.phone}
                                    onChange={(e) => companyForm.setData('phone', e.target.value)}
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="comp_addr" className="text-xs font-bold">HQ / Depot Address</Label>
                            <Input
                                id="comp_addr"
                                value={companyForm.data.address}
                                onChange={(e) => companyForm.setData('address', e.target.value)}
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="comp_curr" className="text-xs font-bold">Default Currency</Label>
                                <Input
                                    id="comp_curr"
                                    value={companyForm.data.currency}
                                    onChange={(e) => companyForm.setData('currency', e.target.value)}
                                    required
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="comp_tz" className="text-xs font-bold">Timezone</Label>
                                <Input
                                    id="comp_tz"
                                    value={companyForm.data.timezone}
                                    onChange={(e) => companyForm.setData('timezone', e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        <DialogFooter className="pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setCompanyModalOpen(false)}
                                disabled={companyForm.processing}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" variant="glow" disabled={companyForm.processing}>
                                {companyForm.processing ? 'Saving...' : 'Save Settings'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Edit SMS Settings Modal */}
            <Dialog open={smsModalOpen} onOpenChange={setSmsModalOpen}>
                <DialogContent className="max-w-md">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-lg font-bold">
                            <div className="h-8 w-8 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                                <MessageSquare className="h-4 w-4" />
                            </div>
                            SMS Broadcast Settings
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Configure your smsbroadcast.com.au credentials for sending customer SMS notifications.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleUpdateSms} className="space-y-4 pt-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="sms_user" className="text-xs font-bold">Account Username *</Label>
                            <Input
                                id="sms_user"
                                value={smsForm.data.username}
                                onChange={(e) => smsForm.setData('username', e.target.value)}
                                placeholder="e.g. simantpaudyal or email"
                                required
                            />
                            {smsForm.errors.username && (
                                <p className="text-xs text-destructive">{smsForm.errors.username}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="sms_pass" className="text-xs font-bold">
                                Account Password {smsSettings.has_password && <span className="text-muted-foreground font-normal">(Leave blank to keep existing)</span>}
                            </Label>
                            <Input
                                id="sms_pass"
                                type="password"
                                value={smsForm.data.password}
                                onChange={(e) => smsForm.setData('password', e.target.value)}
                                placeholder={smsSettings.has_password ? '••••••••••••' : 'Enter account password'}
                            />
                            {smsForm.errors.password && (
                                <p className="text-xs text-destructive">{smsForm.errors.password}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="sms_from" className="text-xs font-bold">Sender ID (Max 11 alphanumeric chars)</Label>
                            <Input
                                id="sms_from"
                                maxLength={11}
                                value={smsForm.data.from}
                                onChange={(e) => smsForm.setData('from', e.target.value)}
                                placeholder="HSCreations"
                            />
                            <p className="text-[11px] text-muted-foreground">
                                Alphanumeric name displayed as caller ID on customer phones (e.g. HSCreations).
                            </p>
                        </div>

                        <DialogFooter className="pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setSmsModalOpen(false)}
                                disabled={smsForm.processing}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" variant="glow" disabled={smsForm.processing}>
                                {smsForm.processing ? 'Saving...' : 'Save SMS Credentials'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
