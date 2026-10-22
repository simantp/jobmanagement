import React, { useState, useEffect } from 'react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/Components/ui/dialog';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import {
    Car,
    Footprints,
    Navigation,
    Building2,
    MapPin,
    ArrowRight,
    ExternalLink,
    Loader2,
    AlertCircle,
    Check,
    Copy,
    RefreshCw,
    Edit3,
    Compass,
    MessageSquare,
} from 'lucide-react';
import { TravelTimeResult } from '@/types';

interface TravelTimeModalProps {
    isOpen: boolean;
    onClose: () => void;
    initialDestination: string;
    clientName?: string;
    officeAddress?: string;
    onOpenSmsModal?: (drivingDuration: string, drivingDistance: string) => void;
}

export function TravelTimeModal({
    isOpen,
    onClose,
    initialDestination,
    clientName = 'Customer Site',
    officeAddress = '74A Belmore Rd, Riverwood NSW 2210, Australia',
    onOpenSmsModal,
}: TravelTimeModalProps) {
    const [destination, setDestination] = useState<string>(initialDestination || '');
    const [origin, setOrigin] = useState<string>(officeAddress);
    const [isEditingOrigin, setIsEditingOrigin] = useState<boolean>(false);
    const [isEditingDestination, setIsEditingDestination] = useState<boolean>(false);
    const [loading, setLoading] = useState<boolean>(false);
    const [data, setData] = useState<TravelTimeResult | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [copied, setCopied] = useState<boolean>(false);

    // Sync state when modal opens or initialDestination changes
    useEffect(() => {
        if (isOpen) {
            const destToUse = initialDestination?.trim() || '';
            setDestination(destToUse);
            setOrigin(officeAddress);
            setIsEditingOrigin(false);
            setIsEditingDestination(!destToUse);
            setError(null);

            if (destToUse) {
                calculateTravel(destToUse, officeAddress);
            } else {
                setData(null);
            }
        } else {
            setData(null);
            setError(null);
            setCopied(false);
        }
    }, [isOpen, initialDestination, officeAddress]);

    const calculateTravel = async (destParam?: string, origParam?: string) => {
        const dest = (destParam !== undefined ? destParam : destination).trim();
        const orig = (origParam !== undefined ? origParam : origin).trim();

        if (!dest) {
            setError('Please enter a customer site address to calculate travel time.');
            setData(null);
            return;
        }

        setLoading(true);
        setError(null);

        const csrfToken = (document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement)?.content;

        try {
            const res = await fetch('/api/travel-time/estimate', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrfToken || '',
                    Accept: 'application/json',
                },
                body: JSON.stringify({
                    destination: dest,
                    origin: orig || undefined,
                }),
            });

            const result = await res.json();

            if (res.ok && result.success) {
                setData(result);
                setError(null);
                if (result.office_address && !orig) {
                    setOrigin(result.office_address);
                }
            } else {
                setError(result.message || 'Could not locate address on the map network. Please check the address details.');
                setData(null);
            }
        } catch (err) {
            console.error('Travel calculation error:', err);
            setError('Network error occurred while fetching route calculation. Please try again.');
            setData(null);
        } finally {
            setLoading(false);
        }
    };

    const handleCopySummary = () => {
        if (!data) return;
        const text = `Travel estimate from Office HQ (${data.origin.address}) to ${clientName} (${data.destination.address}):\n- Driving: ${data.driving.duration_text} (${data.driving.distance_text})\n- Walking: ${data.walking.duration_text} (${data.walking.distance_text})`;
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
    };

    const handleResetOrigin = () => {
        setOrigin(officeAddress);
        setIsEditingOrigin(false);
        calculateTravel(destination, officeAddress);
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-2xl bg-white text-slate-900 border border-slate-200 p-0 overflow-hidden shadow-2xl rounded-2xl dark:bg-card dark:text-foreground dark:border-border">
                {/* Header (Clean Light Theme) */}
                <div className="bg-slate-50 border-b border-slate-200 px-5 sm:px-6 py-4 flex items-center justify-between dark:bg-muted/30 dark:border-border">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-[#22396F] text-white shadow-sm shrink-0">
                            <Compass className="h-5 w-5" />
                        </div>
                        <div>
                            <DialogTitle className="text-lg font-bold text-slate-900 dark:text-foreground tracking-tight flex items-center gap-2">
                                Travel Time & Route Estimator
                            </DialogTitle>
                            <DialogDescription className="text-xs text-slate-500 dark:text-muted-foreground mt-0.5">
                                Real-world distance and travel time from HS Creations Office Headquarter
                            </DialogDescription>
                        </div>
                    </div>
                </div>

                <div className="p-5 sm:p-6 space-y-5 max-h-[75vh] overflow-y-auto">
                    {/* Origin & Destination Interactive Card */}
                    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-3.5 dark:bg-muted/20 dark:border-border">
                        {/* Origin row */}
                        <div className="flex items-start justify-between gap-3 text-xs">
                            <div className="flex items-start gap-2.5 flex-1 min-w-0">
                                <div className="p-1.5 rounded-lg bg-[#22396F]/10 text-[#22396F] shrink-0 mt-0.5 border border-[#22396F]/20 dark:bg-primary/20 dark:text-primary">
                                    <Building2 className="h-4 w-4" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold text-slate-700 uppercase tracking-wider text-[10px] dark:text-foreground">
                                            Origin / Headquarter
                                        </span>
                                        <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-[#22396F] text-white shadow-2xs">
                                            HQ
                                        </span>
                                    </div>
                                    {isEditingOrigin ? (
                                        <div className="flex items-center gap-2 mt-1.5">
                                            <Input
                                                value={origin}
                                                onChange={(e) => setOrigin(e.target.value)}
                                                placeholder="Enter origin office address..."
                                                className="h-8 text-xs bg-white border-slate-300 text-slate-900 focus:border-[#22396F] dark:bg-background dark:border-input dark:text-foreground"
                                            />
                                            <Button
                                                size="sm"
                                                onClick={() => {
                                                    setIsEditingOrigin(false);
                                                    calculateTravel(destination, origin);
                                                }}
                                                className="h-8 px-2.5 text-xs bg-[#22396F] text-white hover:bg-[#1a2c56] shrink-0"
                                            >
                                                Apply
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                onClick={handleResetOrigin}
                                                className="h-8 px-2 text-xs text-slate-600 hover:text-slate-900 dark:text-muted-foreground shrink-0"
                                                title="Reset to default Office HQ"
                                            >
                                                Reset
                                            </Button>
                                        </div>
                                    ) : (
                                        <p className="text-xs text-slate-800 font-medium truncate mt-0.5 dark:text-foreground/90" title={origin}>
                                            {origin || officeAddress}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {!isEditingOrigin && (
                                <button
                                    type="button"
                                    onClick={() => setIsEditingOrigin(true)}
                                    className="text-[11px] text-[#22396F] hover:text-[#1a2c56] flex items-center gap-1 font-bold underline underline-offset-2 shrink-0 pt-0.5 dark:text-primary"
                                >
                                    <Edit3 className="h-3 w-3" />
                                    <span>Change</span>
                                </button>
                            )}
                        </div>

                        {/* Connector line */}
                        <div className="flex items-center gap-3 pl-3 text-xs text-slate-400 dark:text-muted-foreground">
                            <div className="h-4 w-0.5 bg-slate-300 ml-0.5 dark:bg-border" />
                            <ArrowRight className="h-3 w-3 text-slate-400 dark:text-muted-foreground" />
                            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold dark:text-muted-foreground/80">
                                Road & Footpath Route
                            </span>
                        </div>

                        {/* Destination row */}
                        <div className="flex items-start justify-between gap-3 text-xs">
                            <div className="flex items-start gap-2.5 flex-1 min-w-0">
                                <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-700 shrink-0 mt-0.5 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-500/20">
                                    <MapPin className="h-4 w-4" />
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="font-bold text-slate-700 uppercase tracking-wider text-[10px] dark:text-foreground">
                                            Customer Site Address
                                        </span>
                                        {clientName && (
                                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-slate-200 text-slate-700 border border-slate-300 truncate max-w-[150px] dark:bg-muted dark:text-muted-foreground dark:border-border">
                                                {clientName}
                                            </span>
                                        )}
                                    </div>
                                    {isEditingDestination ? (
                                        <div className="flex items-center gap-2 mt-1.5">
                                            <Input
                                                value={destination}
                                                onChange={(e) => setDestination(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        setIsEditingDestination(false);
                                                        calculateTravel(destination, origin);
                                                    }
                                                }}
                                                placeholder="Enter street, suburb, or site address..."
                                                className="h-8 text-xs bg-white border-slate-300 text-slate-900 focus:border-[#22396F] dark:bg-background dark:border-input dark:text-foreground"
                                                autoFocus
                                            />
                                            <Button
                                                size="sm"
                                                onClick={() => {
                                                    setIsEditingDestination(false);
                                                    calculateTravel(destination, origin);
                                                }}
                                                className="h-8 px-2.5 text-xs bg-[#22396F] text-white hover:bg-[#1a2c56] shrink-0"
                                            >
                                                Calculate
                                            </Button>
                                        </div>
                                    ) : (
                                        <p
                                            className={`text-xs font-semibold truncate mt-0.5 ${
                                                destination ? 'text-slate-900 dark:text-foreground' : 'text-amber-600 italic dark:text-amber-400'
                                            }`}
                                            title={destination || 'No site address provided'}
                                        >
                                            {destination || 'No site address provided yet'}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {!isEditingDestination && (
                                <button
                                    type="button"
                                    onClick={() => setIsEditingDestination(true)}
                                    className="text-[11px] text-[#22396F] hover:text-[#1a2c56] flex items-center gap-1 font-bold underline underline-offset-2 shrink-0 pt-0.5 dark:text-primary"
                                >
                                    <Edit3 className="h-3 w-3" />
                                    <span>Edit</span>
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Loading State */}
                    {loading && (
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-8 flex flex-col items-center justify-center text-center space-y-3 dark:border-border dark:bg-muted/20">
                            <Loader2 className="h-8 w-8 text-[#22396F] animate-spin" />
                            <div className="space-y-1">
                                <p className="text-sm font-bold text-slate-900 dark:text-foreground">
                                    Calculating Live Travel Time...
                                </p>
                                <p className="text-xs text-slate-500 dark:text-muted-foreground max-w-sm">
                                    Pinpointing geospatial coordinates and routing across road networks and pedestrian footpaths.
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Error State */}
                    {!loading && error && (
                        <div className="rounded-xl border border-red-200 bg-red-50 p-4 space-y-3 dark:border-red-500/30 dark:bg-red-950/30">
                            <div className="flex items-start gap-2.5 text-red-700 dark:text-red-300">
                                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                                <div className="text-xs space-y-1">
                                    <p className="font-bold text-red-900 dark:text-red-200">Unable to locate destination</p>
                                    <p className="text-red-700/90 dark:text-red-300/90">{error}</p>
                                </div>
                            </div>
                            <div className="pt-2 border-t border-red-200 dark:border-red-500/20 flex flex-col sm:flex-row gap-2">
                                <Input
                                    value={destination}
                                    onChange={(e) => setDestination(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') calculateTravel();
                                    }}
                                    placeholder="e.g. 250 Pitt St, Sydney NSW 2000"
                                    className="h-8 text-xs bg-white border-red-300 text-slate-900 dark:bg-background dark:border-red-500/40 dark:text-foreground"
                                />
                                <Button
                                    size="sm"
                                    onClick={() => calculateTravel()}
                                    className="h-8 text-xs bg-[#22396F] text-white hover:bg-[#1a2c56] shrink-0 flex items-center gap-1.5"
                                >
                                    <RefreshCw className="h-3.5 w-3.5" />
                                    <span>Retry Calculation</span>
                                </Button>
                            </div>
                        </div>
                    )}

                    {/* Empty Destination Prompt */}
                    {!loading && !error && !destination && (
                        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-2 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
                            <p className="font-bold flex items-center gap-1.5 text-amber-800 dark:text-amber-200">
                                <AlertCircle className="h-4 w-4" />
                                No Site Address Specified
                            </p>
                            <p className="text-amber-700 dark:text-amber-200/80">
                                Enter the client or site address above and click Calculate to view live driving and walking travel durations.
                            </p>
                        </div>
                    )}

                    {/* Results Display */}
                    {!loading && data && (
                        <div className="space-y-4">
                            {/* Two Primary Mode Cards: Driving & Walking */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                {/* Driving Card (Light Theme) */}
                                <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between space-y-3 relative overflow-hidden shadow-sm hover:border-[#22396F]/60 hover:shadow-md transition-all dark:bg-card dark:border-border">
                                    <div className="space-y-2.5">
                                        <div className="flex items-center justify-between">
                                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#22396F] text-white flex items-center gap-1 shadow-xs">
                                                <Car className="h-3 w-3" />
                                                <span>Driving</span>
                                            </span>
                                            <span className="text-[11px] font-bold text-slate-600 dark:text-muted-foreground">
                                                {data.driving.distance_text}
                                            </span>
                                        </div>

                                        <div>
                                            <div className="text-3xl font-black text-slate-900 dark:text-foreground tracking-tight">
                                                {data.driving.duration_text}
                                            </div>
                                            <p className="text-[11px] text-slate-500 dark:text-muted-foreground mt-1 flex items-center gap-1">
                                                <Navigation className="h-3 w-3 shrink-0 text-[#22396F]" />
                                                <span className="truncate">{data.driving.summary || 'Via Road Network'}</span>
                                            </p>
                                        </div>
                                    </div>

                                    <div className="space-y-1.5 mt-2">
                                        <a
                                            href={data.driving.google_maps_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-xl text-xs font-bold bg-[#22396F] text-white hover:bg-[#1a2c56] transition-colors text-center shadow-xs"
                                        >
                                            <span>Open Driving in Maps</span>
                                            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                                        </a>

                                        {onOpenSmsModal && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    onClose();
                                                    onOpenSmsModal(data.driving.duration_text, data.driving.distance_text);
                                                }}
                                                className="inline-flex items-center justify-center gap-1.5 w-full py-2 px-3 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors text-center shadow-xs cursor-pointer"
                                            >
                                                <MessageSquare className="h-3.5 w-3.5" />
                                                <span>Send "On Our Way" SMS</span>
                                            </button>
                                        )}
                                    </div>
                                </div>

                                {/* Walking Card (Light Theme) */}
                                <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between space-y-3 relative overflow-hidden shadow-sm hover:border-emerald-600/60 hover:shadow-md transition-all dark:bg-card dark:border-border">
                                    <div className="space-y-2.5">
                                        <div className="flex items-center justify-between">
                                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-600 text-white flex items-center gap-1 shadow-xs">
                                                <Footprints className="h-3 w-3" />
                                                <span>Walking</span>
                                            </span>
                                            <span className="text-[11px] font-bold text-slate-600 dark:text-muted-foreground">
                                                {data.walking.distance_text}
                                            </span>
                                        </div>

                                        <div>
                                            <div className="text-3xl font-black text-slate-900 dark:text-foreground tracking-tight">
                                                {data.walking.duration_text}
                                            </div>
                                            <p className="text-[11px] text-slate-500 dark:text-muted-foreground mt-1 flex items-center gap-1">
                                                <Navigation className="h-3 w-3 shrink-0 text-emerald-600" />
                                                <span className="truncate">{data.walking.summary || 'Via Pedestrian Pathways'}</span>
                                            </p>
                                        </div>
                                    </div>

                                    <a
                                        href={data.walking.google_maps_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 px-3 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors text-center mt-2 shadow-sm"
                                    >
                                        <span>Open Walking in Maps</span>
                                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                                    </a>
                                </div>
                            </div>

                            {/* Geospatial Verification & Insights Card */}
                            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2 text-xs dark:bg-muted/20 dark:border-border">
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-border/60 pb-2">
                                    <span className="font-bold text-slate-700 uppercase tracking-wider text-[10px] dark:text-foreground">
                                        Route Verification & Insights
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <span className="text-[10px] text-slate-500 dark:text-muted-foreground">
                                            As the crow flies: <strong className="text-slate-800 dark:text-foreground">{data.crow_flies_distance_km} km</strong>
                                        </span>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="ghost"
                                            onClick={handleCopySummary}
                                            className="h-6 px-2 text-[10px] font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-200 border border-slate-200 dark:border-border dark:text-foreground dark:hover:bg-muted rounded-lg flex items-center gap-1"
                                            title="Copy travel estimate summary to clipboard"
                                        >
                                            {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                                            <span>{copied ? 'Copied' : 'Copy Summary'}</span>
                                        </Button>
                                    </div>
                                </div>

                                <div className="space-y-1 text-[11px] text-slate-600 dark:text-muted-foreground pt-0.5">
                                    <p className="truncate" title={data.destination.display_name}>
                                        <span className="font-semibold text-slate-800 dark:text-foreground">Pinpointed Site:</span>{' '}
                                        {data.destination.display_name}
                                    </p>
                                    <p className="text-[10px] text-slate-400 dark:text-muted-foreground/80">
                                        Calculated using real road vector geometry and pedestrian routing networks.
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer (Clean Light Theme) */}
                <div className="bg-slate-50 px-5 sm:px-6 py-3.5 border-t border-slate-200 flex items-center justify-between gap-3 dark:bg-muted/30 dark:border-border">
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => calculateTravel()}
                        disabled={loading || !destination.trim()}
                        className="text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-200/80 border border-slate-200 dark:border-border dark:text-foreground dark:hover:bg-muted flex items-center gap-1.5 px-3 py-1.5 rounded-xl"
                    >
                        <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                        <span>Recalculate</span>
                    </Button>

                    <Button
                        type="button"
                        onClick={onClose}
                        className="text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white dark:bg-secondary dark:hover:bg-secondary/80 dark:text-foreground px-4 py-2 rounded-xl shadow-xs"
                    >
                        Close
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
    );
}
