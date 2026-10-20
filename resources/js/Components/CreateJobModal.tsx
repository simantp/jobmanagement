import React, { useEffect, useRef, useState } from 'react';
import { useForm, usePage } from '@inertiajs/react';
import { User, JobPriority, JobStatus, PageProps, Team } from '@/types';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import {
    Plus,
    Briefcase,
    Calendar,
    Clock,
    MapPin,
    User as UserIcon,
    Camera,
    Image as ImageIcon,
    X,
    Sparkles,
    Phone,
    Mail,
    Wrench,
    CheckCircle2,
    Search,
    UserCheck,
    Building2,
    Loader2,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { DeliveryAnimationState } from './DeliveryAnimationState';
import { compressImages } from '@/lib/imageCompressor';

interface ClientSearchResult {
    id: number;
    name: string;
    company_name?: string | null;
    contact_person?: string | null;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
}

interface CreateJobModalProps {
    staffMembers: User[];
    teams?: Team[];
    trigger?: React.ReactNode;
    defaultStatus?: JobStatus;
}

export function CreateJobModal({
    staffMembers,
    teams = [],
    trigger,
    defaultStatus = 'lead',
}: CreateJobModalProps) {
    const { auth } = usePage<PageProps>().props;
    const currentUser = auth.user;
    const [open, setOpen] = useState(false);
    const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
    const [isCompressingPhotos, setIsCompressingPhotos] = useState(false);
    const [isCustomService, setIsCustomService] = useState(false);
    const [customServiceText, setCustomServiceText] = useState('');

    // Client search and selection state
    const [selectedClient, setSelectedClient] = useState<ClientSearchResult | null>(null);
    const [clientResults, setClientResults] = useState<ClientSearchResult[]>([]);
    const [isSearchingClients, setIsSearchingClients] = useState(false);
    const [isClientDropdownOpen, setIsClientDropdownOpen] = useState(false);
    const searchDebounceRef = useRef<NodeJS.Timeout | null>(null);
    const clientDropdownRef = useRef<HTMLDivElement>(null);

    const cameraInputRef = useRef<HTMLInputElement>(null);
    const galleryInputRef = useRef<HTMLInputElement>(null);

    const { data, setData, post, processing, errors, reset } = useForm({
        client_id: '' as string | number,
        title: '',
        service_type: 'Custom Signage',
        client_name: '',
        contact_person: '',
        client_phone: '',
        client_email: '',
        location: '',
        priority: 'medium' as JobPriority,
        status: defaultStatus,
        assigned_to: '' as string | number,
        team_id: '' as string | number,
        assign_to_self: false,
        due_date: '',
        estimated_hours: '',
        description: '',
        initial_note: '',
        photos: [] as File[],
        photo_captions: [] as string[],
    });

    const fetchClients = async (query: string = '') => {
        setIsSearchingClients(true);
        try {
            const res = await fetch(`/api/clients/search?q=${encodeURIComponent(query)}`, {
                headers: {
                    Accept: 'application/json',
                },
            });
            if (res.ok) {
                const json = await res.json();
                setClientResults(json.clients || []);
            }
        } catch (err) {
            console.error('Error searching clients:', err);
        } finally {
            setIsSearchingClients(false);
        }
    };

    const handleClientNameChange = (val: string) => {
        setData('client_name', val);
        if (selectedClient && val !== (selectedClient.name || selectedClient.company_name)) {
            // Unlink if user types custom name away from selected client
            setSelectedClient(null);
            setData('client_id', '');
        }

        if (searchDebounceRef.current) {
            clearTimeout(searchDebounceRef.current);
        }

        if (val.trim().length > 0) {
            setIsClientDropdownOpen(true);
            searchDebounceRef.current = setTimeout(() => {
                fetchClients(val.trim());
            }, 250);
        } else {
            setClientResults([]);
            setIsClientDropdownOpen(false);
        }
    };

    const handleOpenClientSearch = () => {
        setIsClientDropdownOpen(true);
        fetchClients(data.client_name || '');
    };

    const handleSelectClient = (client: ClientSearchResult) => {
        setSelectedClient(client);
        setIsClientDropdownOpen(false);
        setData((prev) => ({
            ...prev,
            client_id: client.id,
            client_name: client.company_name || client.name,
            contact_person: client.contact_person || prev.contact_person,
            client_phone: client.phone || prev.client_phone,
            client_email: client.email || prev.client_email,
            location: client.address || prev.location,
        }));
    };

    const handleClearSelectedClient = () => {
        setSelectedClient(null);
        setData('client_id', '');
    };

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (
                clientDropdownRef.current &&
                !clientDropdownRef.current.contains(event.target as Node)
            ) {
                setIsClientDropdownOpen(false);
            }
        };

        if (isClientDropdownOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isClientDropdownOpen]);

    const handleFilesSelected = async (files: FileList | null) => {
        if (!files || files.length === 0) return;
        setIsCompressingPhotos(true);
        try {
            const rawFiles = Array.from(files);
            const processedFiles = await compressImages(rawFiles);

            const updatedFiles = [...data.photos, ...processedFiles];
            const updatedCaptions = [...data.photo_captions, ...processedFiles.map(() => '')];
            setData((prev) => ({
                ...prev,
                photos: updatedFiles,
                photo_captions: updatedCaptions,
            }));

            // Generate instant preview URLs
            const newPreviews = processedFiles.map((file) => URL.createObjectURL(file));
            setPhotoPreviews((prev) => [...prev, ...newPreviews]);
        } catch (err) {
            console.warn('[CreateJobModal] Image compression failed, falling back to original files:', err);
            const rawFiles = Array.from(files);
            const updatedFiles = [...data.photos, ...rawFiles];
            const updatedCaptions = [...data.photo_captions, ...rawFiles.map(() => '')];
            setData((prev) => ({
                ...prev,
                photos: updatedFiles,
                photo_captions: updatedCaptions,
            }));

            const newPreviews = rawFiles.map((file) => URL.createObjectURL(file));
            setPhotoPreviews((prev) => [...prev, ...newPreviews]);
        } finally {
            setIsCompressingPhotos(false);
        }
    };

    const handleCaptionChange = (index: number, val: string) => {
        const updatedCaptions = [...data.photo_captions];
        updatedCaptions[index] = val;
        setData('photo_captions', updatedCaptions);
    };

    const removePhoto = (index: number) => {
        const updatedFiles = data.photos.filter((_, i) => i !== index);
        const updatedCaptions = data.photo_captions.filter((_, i) => i !== index);
        setData((prev) => ({
            ...prev,
            photos: updatedFiles,
            photo_captions: updatedCaptions,
        }));

        URL.revokeObjectURL(photoPreviews[index]);
        setPhotoPreviews((prev) => prev.filter((_, i) => i !== index));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post(route('jobs.store'), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setOpen(false);
                reset();
                setSelectedClient(null);
                setClientResults([]);
                setIsClientDropdownOpen(false);
                setIsCustomService(false);
                setCustomServiceText('');
                photoPreviews.forEach((url) => URL.revokeObjectURL(url));
                setPhotoPreviews([]);
                confetti({
                    particleCount: 70,
                    spread: 80,
                    origin: { y: 0.6 },
                });
            },
        });
    };

    const serviceTypes = [
        'Custom Signage',
        '3D Channel Letters & Acrylic',
        'Banners & Large Format Print',
        'Vehicle Wrap & Fleet Graphics',
        'Illuminated & LED Neon Sign',
        'Window Frosting & Vinyl Graphics',
        'Site Survey & Measurement',
        'Installation & Maintenance Repair',
    ];

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                {trigger || (
                    <Button variant="glow" className="gap-2">
                        <Plus className="h-4 w-4" />
                        <span>Create New Lead / Job</span>
                    </Button>
                )}
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[92vh] sm:max-h-[90vh] overflow-y-auto w-[96vw] sm:w-full p-4 sm:p-6 rounded-2xl">
                {processing ? (
                    <div className="py-8">
                        <DeliveryAnimationState
                            type="lead_create"
                            isSubmitting={true}
                            isSuccess={false}
                            recipientName={data.client_name || 'Customer'}
                        />
                    </div>
                ) : (
                    <>
                        <DialogHeader className="text-left">
                            <DialogTitle className="flex items-center gap-2.5 text-lg sm:text-xl font-black">
                                <div className="h-9 w-9 rounded-xl bg-[#22396F] text-[#FCF1D0] flex items-center justify-center shadow-md shrink-0">
                                    <Sparkles className="h-5 w-5" />
                                </div>
                                <span>Create New Lead / Job</span>
                            </DialogTitle>
                            <DialogDescription className="text-xs sm:text-sm">
                                Capture customer on-site requests, pick requested service, snap site photos, and track progress.
                            </DialogDescription>
                        </DialogHeader>

                        <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5 pt-1">
                    {/* Customer & Contact Person */}
                    <div className="p-3.5 sm:p-4 rounded-xl border border-border/80 bg-accent/20 space-y-3 sm:space-y-4">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                                <UserIcon className="h-3.5 w-3.5" />
                                Customer & Site Information
                            </span>
                            <div className="flex items-center gap-2">
                                {!selectedClient ? (
                                    <button
                                        type="button"
                                        onClick={handleOpenClientSearch}
                                        className="text-[11px] font-semibold text-primary hover:text-primary/80 flex items-center gap-1 bg-primary/10 hover:bg-primary/20 px-2 py-0.5 rounded-full transition-colors"
                                        title="Search existing clients in database"
                                    >
                                        <Search className="h-3 w-3" />
                                        <span>Search Client List</span>
                                    </button>
                                ) : (
                                    <button
                                        type="button"
                                        onClick={handleClearSelectedClient}
                                        className="text-[11px] font-semibold text-destructive hover:underline flex items-center gap-1"
                                        title="Clear selected client and enter custom details"
                                    >
                                        <X className="h-3 w-3" />
                                        <span>New Client</span>
                                    </button>
                                )}
                                <span className="text-[11px] text-muted-foreground font-medium">Step 1</span>
                            </div>
                        </div>

                        {selectedClient && (
                            <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-950 dark:text-emerald-300 text-xs">
                                <div className="flex items-center gap-2">
                                    <div className="h-7 w-7 rounded-lg bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                                        <UserCheck className="h-4 w-4" />
                                    </div>
                                    <div>
                                        <div className="font-bold">
                                            Existing Client: {selectedClient.name}
                                            {selectedClient.company_name && selectedClient.company_name !== selectedClient.name && (
                                                <span className="font-normal text-muted-foreground ml-1">({selectedClient.company_name})</span>
                                            )}
                                        </div>
                                        <div className="text-[11px] text-muted-foreground">
                                            Auto-filled from client database #{selectedClient.id}
                                        </div>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleClearSelectedClient}
                                    className="text-[11px] font-bold text-destructive hover:underline flex items-center gap-1 px-2 py-1 rounded-md hover:bg-destructive/10"
                                >
                                    <X className="h-3.5 w-3.5" />
                                    Unlink
                                </button>
                            </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                            <div className="space-y-1.5 relative" ref={clientDropdownRef}>
                                <div className="flex items-center justify-between">
                                    <Label htmlFor="client_name" className="text-xs sm:text-sm font-semibold">Customer / Company Name *</Label>
                                    {!selectedClient && (
                                        <button
                                            type="button"
                                            onClick={handleOpenClientSearch}
                                            className="text-[11px] text-primary hover:underline flex items-center gap-1"
                                        >
                                            <Search className="h-3 w-3" /> Browse database
                                        </button>
                                    )}
                                </div>
                                <div className="relative">
                                    <Input
                                        id="client_name"
                                        className="h-11 sm:h-10 text-base sm:text-sm pr-9"
                                        value={data.client_name}
                                        onChange={(e) => handleClientNameChange(e.target.value)}
                                        onFocus={() => {
                                            if (!selectedClient && data.client_name.length > 0) {
                                                setIsClientDropdownOpen(true);
                                            }
                                        }}
                                        placeholder="e.g. Summit Bistro & Bar"
                                        required
                                    />
                                    {isSearchingClients ? (
                                        <Loader2 className="absolute right-2.5 top-3 sm:top-2.5 h-4 w-4 animate-spin text-primary pointer-events-none" />
                                    ) : !selectedClient ? (
                                        <button
                                            type="button"
                                            onClick={handleOpenClientSearch}
                                            className="absolute right-2.5 top-3 sm:top-2.5 text-muted-foreground hover:text-primary transition-colors"
                                            title="Search client directory"
                                        >
                                            <Search className="h-4 w-4" />
                                        </button>
                                    ) : null}
                                </div>
                                {errors.client_name && (
                                    <p className="text-xs text-destructive">{errors.client_name}</p>
                                )}

                                {/* Dropdown with Client search results */}
                                {isClientDropdownOpen && (
                                    <div className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl overflow-hidden max-h-64 overflow-y-auto">
                                        <div className="px-3 py-1.5 bg-muted/70 border-b border-border text-[11px] font-bold text-muted-foreground uppercase tracking-wider flex items-center justify-between">
                                            <span>Select Client from Database ({clientResults.length})</span>
                                            <button
                                                type="button"
                                                onClick={() => setIsClientDropdownOpen(false)}
                                                className="hover:text-foreground text-xs p-1"
                                            >
                                                ✕
                                            </button>
                                        </div>
                                        {isSearchingClients && clientResults.length === 0 ? (
                                            <div className="p-4 text-xs text-muted-foreground text-center flex items-center justify-center gap-2">
                                                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                                                <span>Searching clients...</span>
                                            </div>
                                        ) : clientResults.length === 0 ? (
                                            <div className="p-4 text-xs text-muted-foreground text-center space-y-1">
                                                <p className="font-semibold text-foreground">No matching clients found</p>
                                                <p className="text-[11px]">Continue typing to save as a new client automatically.</p>
                                            </div>
                                        ) : (
                                            <div className="divide-y divide-border/50">
                                                {clientResults.map((client) => (
                                                    <button
                                                        key={client.id}
                                                        type="button"
                                                        onClick={() => handleSelectClient(client)}
                                                        className="w-full text-left px-3 py-2.5 hover:bg-accent/60 transition-colors flex items-start gap-2.5 group cursor-pointer"
                                                    >
                                                        <div className="h-7 w-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5 group-hover:bg-primary group-hover:text-white transition-colors">
                                                            <Building2 className="h-4 w-4" />
                                                        </div>
                                                        <div className="min-w-0 flex-1">
                                                            <div className="flex items-center justify-between">
                                                                <span className="font-bold text-sm text-foreground truncate">
                                                                    {client.name}
                                                                </span>
                                                                {client.company_name && client.company_name !== client.name && (
                                                                    <span className="text-[11px] text-muted-foreground ml-1 truncate">
                                                                        {client.company_name}
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <div className="text-xs text-muted-foreground flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5">
                                                                {client.contact_person && (
                                                                    <span>👤 {client.contact_person}</span>
                                                                )}
                                                                {client.phone && (
                                                                    <span>📞 {client.phone}</span>
                                                                )}
                                                                {client.email && (
                                                                    <span>✉️ {client.email}</span>
                                                                )}
                                                            </div>
                                                            {client.address && (
                                                                <div className="text-[11px] text-muted-foreground/80 truncate mt-0.5">
                                                                    📍 {client.address}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="contact_person" className="text-xs sm:text-sm font-semibold">Contact Person (Name)</Label>
                                <Input
                                    id="contact_person"
                                    className="h-11 sm:h-10 text-base sm:text-sm"
                                    value={data.contact_person}
                                    onChange={(e) => setData('contact_person', e.target.value)}
                                    placeholder="e.g. Jason Reynolds (Manager)"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="client_phone" className="text-xs sm:text-sm font-semibold">Phone Number *</Label>
                                <div className="relative">
                                    <Phone className="absolute left-3 top-3 sm:top-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        id="client_phone"
                                        type="tel"
                                        className="pl-9 h-11 sm:h-10 text-base sm:text-sm"
                                        value={data.client_phone}
                                        onChange={(e) => setData('client_phone', e.target.value)}
                                        placeholder="+1 (555) 014-9921"
                                        required
                                    />
                                </div>
                                {errors.client_phone && (
                                    <p className="text-xs text-destructive">{errors.client_phone}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="client_email" className="text-xs sm:text-sm font-semibold">Email Address</Label>
                                <div className="relative">
                                    <Mail className="absolute left-3 top-3 sm:top-2.5 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        id="client_email"
                                        type="email"
                                        className="pl-9 h-11 sm:h-10 text-base sm:text-sm"
                                        value={data.client_email}
                                        onChange={(e) => setData('client_email', e.target.value)}
                                        placeholder="jason@summitbistro.com"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="location" className="text-xs sm:text-sm font-semibold">Address / Installation Location</Label>
                            <div className="relative">
                                <MapPin className="absolute left-3 top-3 sm:top-2.5 h-4 w-4 text-muted-foreground" />
                                <Input
                                    id="location"
                                    className="pl-9 h-11 sm:h-10 text-base sm:text-sm"
                                    value={data.location}
                                    onChange={(e) => setData('location', e.target.value)}
                                    placeholder="e.g. 420 North Michigan Ave, Suite 100"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Service & Request Details */}
                    <div className="p-3.5 sm:p-4 rounded-xl border border-border/80 bg-accent/20 space-y-3 sm:space-y-4">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
                                <Wrench className="h-3.5 w-3.5" />
                                Service Requested & Scope
                            </span>
                            <span className="text-[11px] text-muted-foreground font-medium">Step 2</span>
                        </div>

                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="service_type" className="text-xs sm:text-sm font-semibold">Service Requested *</Label>
                                <span className="text-[11px] text-muted-foreground">Select preset or type custom</span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div>
                                    <select
                                        id="service_type"
                                        value={isCustomService ? '__custom__' : data.service_type}
                                        onChange={(e) => {
                                            if (e.target.value === '__custom__') {
                                                setIsCustomService(true);
                                                setData('service_type', customServiceText || '');
                                            } else {
                                                setIsCustomService(false);
                                                setData('service_type', e.target.value);
                                            }
                                        }}
                                        className="flex h-11 sm:h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-base sm:text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring font-medium"
                                    >
                                        <optgroup label="Popular Services">
                                            {serviceTypes.map((type) => (
                                                <option key={type} value={type}>
                                                    {type}
                                                </option>
                                            ))}
                                        </optgroup>
                                        <optgroup label="Custom Option">
                                            <option value="__custom__">✍️ Write Custom Service...</option>
                                        </optgroup>
                                    </select>
                                </div>

                                {isCustomService ? (
                                    <div className="relative">
                                        <Input
                                            id="custom_service_text"
                                            value={customServiceText}
                                            onChange={(e) => {
                                                setCustomServiceText(e.target.value);
                                                setData('service_type', e.target.value);
                                            }}
                                            placeholder="Type custom service requested..."
                                            className="h-11 sm:h-10 text-base sm:text-sm pr-8 border-primary/50 focus:border-primary"
                                            autoFocus
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setIsCustomService(false);
                                                setData('service_type', serviceTypes[0]);
                                            }}
                                            className="absolute right-2.5 top-3 sm:top-2.5 text-muted-foreground hover:text-foreground text-xs"
                                            title="Revert to preset list"
                                        >
                                            <X className="h-4 w-4" />
                                        </button>
                                    </div>
                                ) : (
                                    <div className="flex items-center text-xs text-muted-foreground bg-background/50 rounded-xl px-3 py-2 border border-border/50">
                                        <span>Title will be confirmed automatically when converting to job.</span>
                                    </div>
                                )}
                            </div>
                            {errors.service_type && (
                                <p className="text-xs text-destructive">{errors.service_type}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="description" className="text-xs sm:text-sm font-semibold">Measurements & Customer Request Notes</Label>
                            <Textarea
                                id="description"
                                rows={3}
                                className="text-base sm:text-sm rounded-xl"
                                value={data.description}
                                onChange={(e) => setData('description', e.target.value)}
                                placeholder="Customer specifications, rough dimensions, materials required, or special notes..."
                            />
                        </div>
                    </div>

                    {/* Mobile Camera & Photo Upload Section */}
                    <div className="p-4 rounded-xl border border-border/80 bg-card space-y-3">
                        <div className="flex items-center justify-between">
                            <div>
                                <span className="text-xs font-bold uppercase tracking-wider text-foreground flex items-center gap-1.5">
                                    <Camera className="h-4 w-4 text-primary" />
                                    Site Photos & Images
                                </span>
                                <p className="text-[11px] text-muted-foreground mt-0.5">
                                    Snap photo directly from phone camera or choose from gallery.
                                </p>
                            </div>
                            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                                {data.photos.length} Attached
                            </span>
                        </div>

                        {/* Hidden Native Inputs */}
                        <input
                            type="file"
                            ref={cameraInputRef}
                            accept="image/*"
                            capture="environment"
                            className="hidden"
                            onChange={(e) => {
                                handleFilesSelected(e.target.files);
                                e.target.value = '';
                            }}
                        />
                        <input
                            type="file"
                            ref={galleryInputRef}
                            accept="image/*"
                            multiple
                            className="hidden"
                            onChange={(e) => {
                                handleFilesSelected(e.target.files);
                                e.target.value = '';
                            }}
                        />

                        {/* Action buttons */}
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isCompressingPhotos}
                                onClick={() => cameraInputRef.current?.click()}
                                className="gap-2 border-[#22396F]/40 text-[#22396F] hover:bg-[#22396F]/10"
                            >
                                <Camera className="h-4 w-4" />
                                <span>Take Photo (Camera)</span>
                            </Button>

                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={isCompressingPhotos}
                                onClick={() => galleryInputRef.current?.click()}
                                className="gap-2"
                            >
                                <ImageIcon className="h-4 w-4" />
                                <span>Upload Images</span>
                            </Button>

                            {isCompressingPhotos && (
                                <div className="flex items-center gap-2 text-xs font-semibold text-primary py-1 px-2.5 rounded-lg bg-primary/10 border border-primary/20 animate-pulse">
                                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                                    <span>Compressing image for fast upload...</span>
                                </div>
                            )}
                        </div>

                        {/* Photo Previews with Caption Inputs */}
                        {photoPreviews.length > 0 && (
                            <div className="space-y-2.5 pt-2 border-t border-border/60">
                                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                                    Attached Photos &amp; Captions
                                </span>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-60 overflow-y-auto pr-1">
                                    {photoPreviews.map((src, idx) => (
                                        <div
                                            key={idx}
                                            className="flex items-center gap-2.5 p-2 rounded-xl border border-border/80 bg-background/60 shadow-xs group"
                                        >
                                            <div className="relative h-16 w-16 rounded-lg overflow-hidden border border-border shrink-0">
                                                <img
                                                    src={src}
                                                    alt={`Preview ${idx + 1}`}
                                                    className="h-full w-full object-cover"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => removePhoto(idx)}
                                                    className="absolute top-1 right-1 h-5 w-5 rounded-full bg-black/75 hover:bg-red-600 text-white flex items-center justify-center transition-colors shadow-xs"
                                                    title="Remove photo"
                                                >
                                                    <X className="h-3 w-3" />
                                                </button>
                                            </div>
                                            <div className="flex-1 min-w-0 space-y-1">
                                                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                                                    <span className="font-semibold text-foreground truncate">
                                                        Photo #{idx + 1}
                                                    </span>
                                                    <span className="text-[10px] truncate max-w-[100px]">
                                                        {data.photos[idx]?.name}
                                                    </span>
                                                </div>
                                                <Input
                                                    type="text"
                                                    placeholder="Add caption (e.g. Front Fascia / Sign Location)..."
                                                    value={data.photo_captions[idx] || ''}
                                                    onChange={(e) => handleCaptionChange(idx, e.target.value)}
                                                    className="h-7 text-xs rounded-lg bg-card"
                                                />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Priority */}
                    <div className="space-y-1.5 max-w-xs">
                        <Label htmlFor="priority" className="text-xs sm:text-sm font-semibold">Priority</Label>
                        <select
                            id="priority"
                            value={data.priority}
                            onChange={(e) => setData('priority', e.target.value as JobPriority)}
                            className="flex h-11 sm:h-10 w-full rounded-xl border border-input bg-background/50 px-3 py-2 text-base sm:text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring font-medium"
                        >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                            <option value="urgent">🔥 Urgent</option>
                        </select>
                    </div>

                    <DialogFooter className="pt-2 flex flex-col-reverse sm:flex-row gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => setOpen(false)}
                            disabled={processing || isCompressingPhotos}
                            className="h-11 sm:h-10 w-full sm:w-auto"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            variant="glow"
                            disabled={processing || isCompressingPhotos}
                            className="h-11 sm:h-10 w-full sm:w-auto gap-2 text-sm font-bold shadow-md shadow-orange-500/20"
                        >
                            {processing ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    <span>Processing &amp; Creating Lead...</span>
                                </>
                            ) : isCompressingPhotos ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    <span>Compressing Photos...</span>
                                </>
                            ) : (
                                <>
                                    <CheckCircle2 className="h-4 w-4" />
                                    <span>Save &amp; Create Lead</span>
                                </>
                            )}
                        </Button>
                    </DialogFooter>
                </form>
                </>
                )}
            </DialogContent>
        </Dialog>
    );
}
