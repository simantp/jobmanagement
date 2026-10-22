import React, { useState, useEffect } from 'react';
import { router } from '@inertiajs/react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from '@/Components/ui/dialog';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { Label } from '@/Components/ui/label';
import { Textarea } from '@/Components/ui/textarea';
import { JobTicket } from '@/types';
import {
    MessageSquare,
    Send,
    Loader2,
    Car,
    Clock,
    MapPin,
    Phone,
    User as UserIcon,
    AlertCircle,
    CheckCircle2,
    Sparkles,
    RefreshCw,
    ShieldAlert,
} from 'lucide-react';

interface MeasurementSmsModalProps {
    isOpen: boolean;
    onClose: () => void;
    job: JobTicket;
    officeAddress?: string;
    initialDrivingDuration?: string | null;
    initialDrivingDistance?: string | null;
}

interface SmsPreviewData {
    recipient_phone: string;
    normalized_phone: string | null;
    recipient_name: string;
    site_address: string;
    driving_duration_text: string | null;
    driving_distance_text: string | null;
    estimated_arrival: string | null;
    default_message: string;
    is_sms_configured: boolean;
}

export function MeasurementSmsModal({
    isOpen,
    onClose,
    job,
    officeAddress = '74A Belmore Rd, Riverwood NSW 2210, Australia',
    initialDrivingDuration,
    initialDrivingDistance,
}: MeasurementSmsModalProps) {
    const [loadingPreview, setLoadingPreview] = useState<boolean>(false);
    const [sending, setSending] = useState<boolean>(false);
    const [recipientPhone, setRecipientPhone] = useState<string>(job.phone_number || job.client_phone || '');
    const [recipientName, setRecipientName] = useState<string>(job.contact_person || job.client_name || '');
    const [message, setMessage] = useState<string>('');
    const [drivingDuration, setDrivingDuration] = useState<string | null>(initialDrivingDuration || null);
    const [drivingDistance, setDrivingDistance] = useState<string | null>(initialDrivingDistance || null);
    const [estimatedArrival, setEstimatedArrival] = useState<string | null>(null);
    const [isConfigured, setIsConfigured] = useState<boolean>(true);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    // Fetch live preview and calculate driving ETA whenever the modal opens
    useEffect(() => {
        if (!isOpen) {
            setErrorMessage(null);
            setSuccessMessage(null);
            return;
        }

        let isMounted = true;
        setLoadingPreview(true);
        setErrorMessage(null);
        setSuccessMessage(null);

        fetch(route('jobs.measurement-sms-preview', job.id), {
            headers: {
                Accept: 'application/json',
            },
        })
            .then((res) => res.json())
            .then((data: SmsPreviewData) => {
                if (!isMounted) return;
                setRecipientPhone(data.recipient_phone || job.phone_number || job.client_phone || '');
                setRecipientName(data.recipient_name || job.contact_person || job.client_name || '');
                setDrivingDuration(data.driving_duration_text || initialDrivingDuration || null);
                setDrivingDistance(data.driving_distance_text || initialDrivingDistance || null);
                setEstimatedArrival(data.estimated_arrival);
                setMessage(data.default_message);
                setIsConfigured(Boolean(data.is_sms_configured));
            })
            .catch(() => {
                if (!isMounted) return;
                // Fallback client template if preview API fails
                const client = job.contact_person || job.client_name || 'Customer';
                const loc = job.location || 'your site';
                const duration = initialDrivingDuration ? `approx. ${initialDrivingDuration}` : 'shortly';
                setMessage(
                    `Hi ${client}, this is HS Creations. Our technician is on the way to ${loc} for your site measurement. Estimated travel time is ${duration}. If you need to reach us, please call 0400 000 000. Thank you!`
                );
            })
            .finally(() => {
                if (isMounted) setLoadingPreview(false);
            });

        return () => {
            isMounted = false;
        };
    }, [isOpen, job.id, initialDrivingDuration, initialDrivingDistance]);

    // Character counter calculations
    const charCount = message.length;
    const smsSegments = charCount <= 160 ? 1 : Math.ceil(charCount / 153);

    const handleSendSms = (e: React.FormEvent) => {
        e.preventDefault();
        if (!recipientPhone.trim()) {
            setErrorMessage('Recipient mobile phone number is required.');
            return;
        }
        if (!message.trim()) {
            setErrorMessage('SMS message content cannot be empty.');
            return;
        }

        setSending(true);
        setErrorMessage(null);

        router.post(
            route('jobs.send-measurement-sms', job.id),
            {
                recipient_phone: recipientPhone.trim(),
                recipient_name: recipientName.trim(),
                message: message.trim(),
                travel_duration_text: drivingDuration,
                travel_distance_text: drivingDistance,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSending(false);
                    setSuccessMessage('SMS dispatched successfully!');
                    setTimeout(() => {
                        onClose();
                    }, 1200);
                },
                onError: (errors) => {
                    setSending(false);
                    const firstError = Object.values(errors)[0] as string;
                    setErrorMessage(firstError || 'Failed to dispatch SMS notification.');
                },
            }
        );
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-lg p-5 sm:p-6 bg-card rounded-2xl border border-border shadow-xl">
                <DialogHeader className="space-y-1">
                    <div className="flex items-center gap-2">
                        <div className="h-9 w-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                            <MessageSquare className="h-4 w-4" />
                        </div>
                        <div>
                            <DialogTitle className="text-base sm:text-lg font-bold text-foreground flex items-center gap-2">
                                <span>Send "On Our Way" SMS</span>
                                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                                    Measurement
                                </span>
                            </DialogTitle>
                            <DialogDescription className="text-xs text-muted-foreground">
                                Notify the customer via SMS that our technician is en route with estimated driving travel time.
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                {/* Configuration Warning if SMS Broadcast is not set up */}
                {!isConfigured && !loadingPreview && (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
                        <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                            <p className="font-semibold">SMS Broadcast credentials not detected</p>
                            <p className="text-[11px] opacity-90 mt-0.5">
                                Please ensure <code className="font-mono text-[10px] bg-amber-500/20 px-1 py-0.5 rounded">SMSBROADCAST_USERNAME</code> and password are added in Admin Settings or <code className="font-mono text-[10px]">.env</code> to deliver live text messages.
                            </p>
                        </div>
                    </div>
                )}

                {/* Success alert */}
                {successMessage && (
                    <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2 font-medium">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>{successMessage}</span>
                    </div>
                )}

                {/* Error alert */}
                {errorMessage && (
                    <div className="p-3 rounded-xl bg-destructive/15 border border-destructive/30 text-xs text-destructive flex items-center gap-2 font-medium">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>{errorMessage}</span>
                    </div>
                )}

                {loadingPreview ? (
                    <div className="py-10 flex flex-col items-center justify-center gap-2 text-xs text-muted-foreground">
                        <Loader2 className="h-5 w-5 animate-spin text-primary" />
                        <span>Calculating driving route & generating SMS preview...</span>
                    </div>
                ) : (
                    <form onSubmit={handleSendSms} className="space-y-3.5">
                        {/* Driving Route & ETA Badge */}
                        <div className="p-3 rounded-xl bg-[#22396F]/10 dark:bg-[#22396F]/25 border border-[#22396F]/30 space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                                <div className="flex items-center gap-1.5 font-bold text-[#22396F] dark:text-[#FCF1D0]">
                                    <Car className="h-3.5 w-3.5" />
                                    <span>Driving Travel Time ETA</span>
                                </div>
                                {drivingDuration && (
                                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-emerald-600 text-white shadow-xs">
                                        {drivingDuration}
                                    </span>
                                )}
                            </div>

                            <div className="text-[11px] text-muted-foreground space-y-0.5">
                                <div className="flex items-center gap-1.5 truncate">
                                    <MapPin className="h-3 w-3 text-muted-foreground shrink-0" />
                                    <span className="truncate">Destination: <strong>{job.location || 'Site address not specified'}</strong></span>
                                </div>
                                {drivingDistance && (
                                    <div className="flex items-center gap-1.5">
                                        <Clock className="h-3 w-3 text-muted-foreground shrink-0" />
                                        <span>
                                            Distance: <strong>{drivingDistance}</strong>
                                            {estimatedArrival && <> • Expected Arrival: <strong>{estimatedArrival}</strong></>}
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Recipient Details */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <Label htmlFor="sms_recipient_phone" className="text-xs font-semibold flex items-center gap-1">
                                    <Phone className="h-3 w-3 text-muted-foreground" />
                                    <span>Customer Mobile *</span>
                                </Label>
                                <Input
                                    id="sms_recipient_phone"
                                    type="text"
                                    value={recipientPhone}
                                    onChange={(e) => setRecipientPhone(e.target.value)}
                                    placeholder="e.g. 0400 000 000"
                                    className="h-9 text-xs rounded-xl"
                                    required
                                />
                            </div>

                            <div className="space-y-1">
                                <Label htmlFor="sms_recipient_name" className="text-xs font-semibold flex items-center gap-1">
                                    <UserIcon className="h-3 w-3 text-muted-foreground" />
                                    <span>Contact Name</span>
                                </Label>
                                <Input
                                    id="sms_recipient_name"
                                    type="text"
                                    value={recipientName}
                                    onChange={(e) => setRecipientName(e.target.value)}
                                    placeholder="Customer or Business Name"
                                    className="h-9 text-xs rounded-xl"
                                />
                            </div>
                        </div>

                        {/* Message Content */}
                        <div className="space-y-1">
                            <div className="flex items-center justify-between">
                                <Label htmlFor="sms_message" className="text-xs font-semibold flex items-center gap-1">
                                    <MessageSquare className="h-3 w-3 text-muted-foreground" />
                                    <span>SMS Content (Customizable) *</span>
                                </Label>
                                <span className={`text-[10px] font-mono ${charCount > 160 ? 'text-amber-600 font-bold' : 'text-muted-foreground'}`}>
                                    {charCount} chars • {smsSegments} {smsSegments === 1 ? 'SMS' : 'SMS parts'}
                                </span>
                            </div>
                            <Textarea
                                id="sms_message"
                                rows={4}
                                value={message}
                                onChange={(e) => setMessage(e.target.value)}
                                placeholder="Write message to customer..."
                                className="text-xs rounded-xl leading-relaxed resize-none"
                                required
                            />
                        </div>

                        <DialogFooter className="gap-2 pt-2 flex flex-col-reverse sm:flex-row">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={onClose}
                                disabled={sending}
                                className="h-9 text-xs rounded-xl"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={sending || !recipientPhone.trim() || !message.trim()}
                                className="h-9 text-xs font-bold gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                            >
                                {sending ? (
                                    <>
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        <span>Sending via SMS Broadcast...</span>
                                    </>
                                ) : (
                                    <>
                                        <Send className="h-3.5 w-3.5" />
                                        <span>Send "On Our Way" SMS</span>
                                    </>
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                )}
            </DialogContent>
        </Dialog>
    );
}
