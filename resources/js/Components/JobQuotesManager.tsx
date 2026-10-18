import React, { useState } from 'react';
import { useForm, router, usePage } from '@inertiajs/react';
import { JobTicket, JobQuote, JobQuoteItem, QuoteStatus, PageProps } from '@/types';
import { Button } from '@/Components/ui/button';
import { Input } from '@/Components/ui/input';
import { Label } from '@/Components/ui/label';
import { Textarea } from '@/Components/ui/textarea';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';
import {
    FileText,
    Send,
    CheckCircle2,
    Clock,
    AlertCircle,
    Plus,
    Trash2,
    Edit3,
    Copy,
    ExternalLink,
    Mail,
    Check,
    MessageSquare,
    ShieldCheck,
    HelpCircle,
    Lock,
    Loader2,
    ChevronDown,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatDate } from '@/lib/utils';
import confetti from 'canvas-confetti';
import { hasPermission } from '@/lib/permissions';
import { DeliveryAnimationState } from '@/Components/DeliveryAnimationState';

interface JobQuotesManagerProps {
    job: JobTicket;
    isAdmin: boolean;
}

interface QuoteItemForm {
    description: string;
    quantity: number;
    unit: string;
    unit_price: number;
}

export function JobQuotesManager({ job, isAdmin }: JobQuotesManagerProps) {
    const { auth } = usePage<PageProps>().props;
    const currentUser = auth.user;

    const canManage = isAdmin || hasPermission(currentUser, 'quotes.manage');
    const canApprove = isAdmin || hasPermission(currentUser, 'quotes.approve');

    const quotes = job.quotes || [];
    const [isOpen, setIsOpen] = useState(false);
    const [selectedQuoteId, setSelectedQuoteId] = useState<number | null>(null);
    const activeQuote = (selectedQuoteId ? quotes.find((q) => q.id === selectedQuoteId) : null) || quotes[0] || null;

    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [editModalOpen, setEditModalOpen] = useState(false);
    const [sendEmailModalOpen, setSendEmailModalOpen] = useState(false);
    const [adminApproveModalOpen, setAdminApproveModalOpen] = useState(false);
    const [sendEmailSuccess, setSendEmailSuccess] = useState(false);
    const [adminApproveSuccess, setAdminApproveSuccess] = useState(false);
    const [copiedToken, setCopiedToken] = useState(false);

    // Initial item row template
    const defaultItem: QuoteItemForm = {
        description: '',
        quantity: 1,
        unit: 'item',
        unit_price: 0,
    };

    // Form for creating a new quote
    const createForm = useForm({
        title: job.title ? `Quotation for ${job.title}` : 'Quotation',
        valid_until: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        tax_rate: 10,
        discount_amount: 0,
        notes: 'Payment Terms: 50% deposit on approval, balance upon completion/dispatch. Quote valid for 30 days.',
        items: [
            {
                description: job.service_type ? `${job.service_type} - Fabrication & Materials` : 'Signage Production & Installation',
                quantity: 1,
                unit: 'set',
                unit_price: 0,
            },
        ] as QuoteItemForm[],
    });

    // Form for editing existing quote
    const editForm = useForm({
        title: activeQuote?.title || '',
        valid_until: activeQuote?.valid_until ? String(activeQuote.valid_until).split('T')[0] : '',
        tax_rate: activeQuote ? Number(activeQuote.tax_rate) : 10,
        discount_amount: activeQuote ? Number(activeQuote.discount_amount) : 0,
        notes: activeQuote?.notes || '',
        status: (activeQuote?.status || 'draft') as QuoteStatus,
        items: (activeQuote?.items?.length
            ? activeQuote.items.map((i) => ({
                  description: i.description,
                  quantity: Number(i.quantity),
                  unit: i.unit || 'item',
                  unit_price: Number(i.unit_price),
              }))
            : [{ ...defaultItem }]) as QuoteItemForm[],
    });

    // Form for sending quote email to customer
    const emailForm = useForm({
        recipient_email: job.client_email || '',
        recipient_name: job.client_name || '',
        subject: activeQuote
            ? `Quotation #${activeQuote.quote_number} for ${job.title} - HS Creations`
            : `Quotation for ${job.title} - HS Creations`,
        message_body: activeQuote
            ? `Dear ${job.client_name || 'Valued Customer'},\n\nThank you for choosing HS Creations. Please review your quotation #${activeQuote.quote_number} for "${job.title}".\n\nTotal: $${Number(activeQuote.grand_total).toLocaleString('en-AU', { minimumFractionDigits: 2 })} AUD (inc. GST)\n\nYou can review the itemized breakdown, download a copy, ask any questions, or approve the quote online using our secure client portal:\n${activeQuote.public_url || window.location.origin + '/quotes/view/' + activeQuote.public_token}\n\nFeel free to reply to this email or submit a comment directly via the link.\n\nBest regards,\nHS Creations Team`
            : '',
    });

    // Form for manual admin approval
    const adminApproveForm = useForm({
        approved_by_name: job.client_name || '',
        notes: 'Client confirmed approval via phone / direct authorization.',
    });

    const calculateFormTotals = (items: QuoteItemForm[], discount: number, taxRate: number) => {
        const subtotal = items.reduce((acc, curr) => acc + (Number(curr.quantity) || 0) * (Number(curr.unit_price) || 0), 0);
        const taxable = Math.max(0, subtotal - (Number(discount) || 0));
        const taxAmount = (taxable * (Number(taxRate) || 0)) / 100;
        const grandTotal = taxable + taxAmount;
        return { subtotal, taxAmount, grandTotal };
    };

    const handleCreateQuote = (e: React.FormEvent) => {
        e.preventDefault();
        createForm.post(route('jobs.quotes.store', job.id), {
            preserveScroll: true,
            onSuccess: () => {
                setCreateModalOpen(false);
                createForm.reset();
            },
        });
    };

    const handleEditQuote = (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeQuote) return;
        editForm.patch(route('jobs.quotes.update', [job.id, activeQuote.id]), {
            preserveScroll: true,
            onSuccess: () => {
                setEditModalOpen(false);
            },
        });
    };

    const handleSendEmail = (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeQuote) return;
        emailForm.post(route('jobs.quotes.send-email', [job.id, activeQuote.id]), {
            preserveScroll: true,
            onSuccess: () => {
                setSendEmailSuccess(true);
                setTimeout(() => {
                    setSendEmailSuccess(false);
                    setSendEmailModalOpen(false);
                }, 2200);
            },
        });
    };

    const handleAdminApprove = (e: React.FormEvent) => {
        e.preventDefault();
        if (!activeQuote) return;
        adminApproveForm.patch(route('jobs.quotes.admin-approve', [job.id, activeQuote.id]), {
            preserveScroll: true,
            onSuccess: () => {
                setAdminApproveSuccess(true);
                confetti({
                    particleCount: 70,
                    spread: 60,
                    origin: { y: 0.7 },
                });
                setTimeout(() => {
                    setAdminApproveSuccess(false);
                    setAdminApproveModalOpen(false);
                }, 2200);
            },
        });
    };

    const handleDeleteQuote = (quote: JobQuote) => {
        if (!confirm(`Are you sure you want to remove Quote #${quote.quote_number}?`)) return;
        router.delete(route('jobs.quotes.destroy', [job.id, quote.id]), {
            preserveScroll: true,
        });
    };

    const copyPublicLink = (token: string) => {
        const url = `${window.location.origin}/quotes/view/${token}`;
        navigator.clipboard.writeText(url);
        setCopiedToken(true);
        setTimeout(() => setCopiedToken(false), 2500);
    };

    const openEditModalWithQuote = (quote: JobQuote) => {
        editForm.setData({
            title: quote.title || '',
            valid_until: quote.valid_until ? String(quote.valid_until).split('T')[0] : '',
            tax_rate: Number(quote.tax_rate) || 10,
            discount_amount: Number(quote.discount_amount) || 0,
            notes: quote.notes || '',
            status: quote.status,
            items: quote.items?.length
                ? quote.items.map((i) => ({
                      description: i.description,
                      quantity: Number(i.quantity),
                      unit: i.unit || 'item',
                      unit_price: Number(i.unit_price),
                  }))
                : [{ ...defaultItem }],
        });
        setEditModalOpen(true);
    };

    const openSendEmailModal = (quote: JobQuote) => {
        const publicUrl = `${window.location.origin}/quotes/view/${quote.public_token}`;
        emailForm.setData({
            recipient_email: job.client_email || '',
            recipient_name: job.client_name || '',
            subject: `Quotation #${quote.quote_number} for ${job.title} - HS Creations`,
            message_body: `Dear ${job.client_name || 'Valued Customer'},\n\nThank you for choosing HS Creations. Please find the quotation #${quote.quote_number} for "${job.title}".\n\nTotal: $${Number(quote.grand_total).toLocaleString('en-AU', { minimumFractionDigits: 2 })} AUD (inc. GST)\n\nYou can review the itemized quote details, download/print, and directly approve or request revisions online using this link:\n${publicUrl}\n\nPlease let us know if you have any questions or require revisions.\n\nBest regards,\nHS Creations Team`,
        });
        setSendEmailModalOpen(true);
    };

    // Status badge configuration
    const getStatusConfig = (status: QuoteStatus) => {
        switch (status) {
            case 'approved':
                return {
                    label: 'Approved by Customer',
                    bg: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30',
                    icon: CheckCircle2,
                };
            case 'sent':
                return {
                    label: 'Sent (Awaiting Customer)',
                    bg: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/30',
                    icon: Mail,
                };
            case 'changes_requested':
                return {
                    label: 'Changes Requested / Feedback',
                    bg: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30',
                    icon: HelpCircle,
                };
            case 'rejected':
                return {
                    label: 'Declined / Rejected',
                    bg: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30',
                    icon: AlertCircle,
                };
            case 'draft':
            default:
                return {
                    label: 'Draft Quote',
                    bg: 'bg-slate-500/10 text-slate-700 dark:text-slate-400 border-slate-500/30',
                    icon: Clock,
                };
        }
    };

    const activeTotals = activeQuote
        ? calculateFormTotals(
              editForm.data.items,
              editForm.data.discount_amount,
              editForm.data.tax_rate
          )
        : null;

    const createTotals = calculateFormTotals(
        createForm.data.items,
        createForm.data.discount_amount,
        createForm.data.tax_rate
    );

    return (
        <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-6 shadow-sm space-y-4">
            {/* Header & Status Section (Accordion Toggle) */}
            <div
                onClick={() => setIsOpen(!isOpen)}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/60 cursor-pointer select-none group"
            >
                <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold shrink-0">
                        <FileText className="h-4 w-4" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h3 className="text-base font-bold text-foreground group-hover:text-primary transition-colors">
                                Quotation &amp; Customer Pricing
                            </h3>
                            {activeQuote ? (
                                <span
                                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                                        getStatusConfig(activeQuote.status).bg
                                    }`}
                                >
                                    {React.createElement(getStatusConfig(activeQuote.status).icon, {
                                        className: 'h-3 w-3',
                                    })}
                                    <span>{getStatusConfig(activeQuote.status).label}</span>
                                </span>
                            ) : (
                                <span className="inline-flex items-center text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-muted text-muted-foreground border border-border/60">
                                    0 Quotes
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                            Create, email itemized quotes, allow customers to approve online, and track approval status.
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto" onClick={(e) => e.stopPropagation()}>
                    {activeQuote && (
                        <span className="text-xs font-mono font-bold text-foreground px-2.5 py-1 rounded-lg bg-accent/30 border border-border/60">
                            ${Number(activeQuote.grand_total).toFixed(2)} AUD
                        </span>
                    )}
                    {canManage ? (
                        quotes.length === 0 ? (
                            <Button
                                onClick={() => setCreateModalOpen(true)}
                                size="sm"
                                className="rounded-xl bg-[#22396F] hover:bg-[#0D1C42] text-[#FCF1D0] font-bold text-xs h-8 gap-1.5"
                            >
                                <Plus className="h-3.5 w-3.5" />
                                <span>Generate Quote</span>
                            </Button>
                        ) : (
                            <Button
                                onClick={() => setCreateModalOpen(true)}
                                variant="outline"
                                size="sm"
                                className="rounded-xl text-xs h-8 gap-1.5"
                            >
                                <Plus className="h-3.5 w-3.5" />
                                <span>New Revision</span>
                            </Button>
                        )
                    ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-semibold bg-muted/60 text-muted-foreground border border-border/60">
                            <Lock className="h-3 w-3" />
                            <span>View Only</span>
                        </span>
                    )}

                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            setIsOpen(!isOpen);
                        }}
                        className="p-1 rounded-lg hover:bg-accent/40 text-muted-foreground transition-colors cursor-pointer"
                        aria-label={isOpen ? 'Collapse Quotation section' : 'Expand Quotation section'}
                    >
                        <ChevronDown
                            className={`h-5 w-5 transition-transform duration-200 ${
                                isOpen ? 'rotate-180 text-primary' : 'text-muted-foreground'
                            }`}
                        />
                    </button>
                </div>
            </div>

            {/* Accordion Content */}
            {isOpen && (
                <>
                    {/* If no quote exists */}
            {quotes.length === 0 ? (
                <div className="p-8 text-center rounded-2xl bg-accent/20 border border-dashed border-border/80 space-y-3">
                    <div className="mx-auto h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                        <FileText className="h-6 w-6" />
                    </div>
                    <div className="space-y-1">
                        <h4 className="text-sm font-bold text-foreground">No Quote Created Yet</h4>
                        <p className="text-xs text-muted-foreground max-w-md mx-auto">
                            {canManage
                                ? 'Generate an itemized quotation for this work order. You can set line items, review tax, email directly to the customer, and receive instant online approval.'
                                : 'No quotation has been prepared for this work order yet. Creating quotes requires administrator or quote management permissions.'}
                        </p>
                    </div>
                    {canManage && (
                        <Button
                            onClick={() => setCreateModalOpen(true)}
                            className="rounded-xl bg-[#22396F] hover:bg-[#0D1C42] text-[#FCF1D0] font-bold text-xs"
                        >
                            <Plus className="h-3.5 w-3.5 mr-1" />
                            Create Quote Now
                        </Button>
                    )}
                </div>
            ) : (
                /* Primary Active Quote Card */
                <div className="space-y-4">
                    {/* Customer Action Notice Banners */}
                    {activeQuote && activeQuote.status === 'approved' && (
                        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-start gap-3">
                            <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                            <div className="text-xs space-y-1">
                                <p className="font-bold text-emerald-800 dark:text-emerald-300">
                                    Quote Confirmed & Approved by {activeQuote.approved_by_name || job.client_name}!
                                </p>
                                <p className="text-emerald-700/90 dark:text-emerald-400/90">
                                    Approved on {formatDate(activeQuote.approved_at || activeQuote.updated_at)}.
                                    {activeQuote.client_notes && (
                                        <span className="block mt-1 italic font-medium">
                                            &ldquo;{activeQuote.client_notes}&rdquo;
                                        </span>
                                    )}
                                </p>
                            </div>
                        </div>
                    )}

                    {activeQuote && activeQuote.status === 'changes_requested' && (
                        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3">
                            <MessageSquare className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                            <div className="text-xs space-y-1">
                                <p className="font-bold text-amber-800 dark:text-amber-300">
                                    Customer Requested Changes / Revisions:
                                </p>
                                <p className="text-amber-700 dark:text-amber-300 italic">
                                    &ldquo;{activeQuote.client_notes}&rdquo;
                                </p>
                                <p className="text-[11px] text-muted-foreground pt-1">
                                    Adjust line items and re-send the updated quote to the client.
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Main Quote Summary Box */}
                    {activeQuote && (
                        <div className="p-4 sm:p-5 rounded-2xl bg-secondary/30 border border-border/70 space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/60">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono font-black text-sm text-foreground">
                                            #{activeQuote.quote_number}
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                            &bull; Version {activeQuote.version}
                                        </span>
                                    </div>
                                    <p className="text-xs font-semibold text-foreground/80 mt-0.5">
                                        {activeQuote.title || 'Official Quotation'}
                                    </p>
                                </div>

                                <div className="text-right">
                                    <span className="text-[11px] text-muted-foreground block">
                                        Grand Total (inc. GST)
                                    </span>
                                    <span className="text-lg sm:text-xl font-extrabold text-primary">
                                        ${Number(activeQuote.grand_total).toLocaleString('en-AU', { minimumFractionDigits: 2 })} AUD
                                    </span>
                                </div>
                            </div>

                            {/* Itemized Table Preview */}
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="border-b border-border/60 text-muted-foreground font-semibold">
                                            <th className="pb-2">Description</th>
                                            <th className="pb-2 text-center w-16">Qty</th>
                                            <th className="pb-2 text-center w-16">Unit</th>
                                            <th className="pb-2 text-right w-24">Unit Price</th>
                                            <th className="pb-2 text-right w-24">Total (ex. GST)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/40">
                                        {activeQuote.items && activeQuote.items.length > 0 ? (
                                            activeQuote.items.map((item) => (
                                                <tr key={item.id} className="hover:bg-accent/30">
                                                    <td className="py-2.5 font-medium text-foreground">
                                                        {item.description}
                                                    </td>
                                                    <td className="py-2.5 text-center text-muted-foreground">
                                                        {Number(item.quantity)}
                                                    </td>
                                                    <td className="py-2.5 text-center text-muted-foreground">
                                                        {item.unit}
                                                    </td>
                                                    <td className="py-2.5 text-right font-mono text-muted-foreground">
                                                        ${Number(item.unit_price).toFixed(2)}
                                                    </td>
                                                    <td className="py-2.5 text-right font-mono font-bold text-foreground">
                                                        ${Number(item.total).toFixed(2)}
                                                    </td>
                                                </tr>
                                            ))
                                        ) : (
                                            <tr>
                                                <td colSpan={5} className="py-3 text-center text-muted-foreground">
                                                    No line items specified.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Totals Breakdown */}
                            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pt-2 border-t border-border/60 text-xs">
                                <div className="text-muted-foreground space-y-0.5">
                                    {activeQuote.valid_until && (
                                        <p>
                                            <span className="font-medium">Valid Until:</span> {formatDate(activeQuote.valid_until)}
                                        </p>
                                    )}
                                    {activeQuote.sent_at && (
                                        <p>
                                            <span className="font-medium">Last Sent:</span> {formatDate(activeQuote.sent_at)}
                                            {activeQuote.sender && ` by ${activeQuote.sender.name}`}
                                        </p>
                                    )}
                                </div>

                                <div className="space-y-1 w-full sm:w-64 text-right">
                                    <div className="flex justify-between text-muted-foreground">
                                        <span>Subtotal:</span>
                                        <span className="font-mono">${Number(activeQuote.subtotal).toFixed(2)}</span>
                                    </div>
                                    {Number(activeQuote.discount_amount) > 0 && (
                                        <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                                            <span>Discount:</span>
                                            <span className="font-mono">-${Number(activeQuote.discount_amount).toFixed(2)}</span>
                                        </div>
                                    )}
                                    <div className="flex justify-between text-muted-foreground">
                                        <span>GST ({Number(activeQuote.tax_rate)}%):</span>
                                        <span className="font-mono">${Number(activeQuote.tax_amount).toFixed(2)}</span>
                                    </div>
                                    <div className="flex justify-between font-extrabold text-foreground text-sm pt-1 border-t border-border/60">
                                        <span>Grand Total:</span>
                                        <span className="text-primary font-mono">${Number(activeQuote.grand_total).toFixed(2)}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Quote Notes / Terms */}
                            {activeQuote.notes && (
                                <div className="p-3 rounded-xl bg-accent/20 border border-border/50 text-xs text-muted-foreground leading-relaxed">
                                    <span className="font-bold text-foreground block text-[11px] uppercase tracking-wider mb-0.5">
                                        Terms & Inclusions:
                                    </span>
                                    {activeQuote.notes}
                                </div>
                            )}

                            {/* Action Buttons Toolbar */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60">
                                <div className="flex flex-wrap items-center gap-2">
                                    {/* Send Quote via Email */}
                                    {canManage && (
                                        <Button
                                            onClick={() => openSendEmailModal(activeQuote)}
                                            size="sm"
                                            className="rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs h-8 gap-1.5"
                                        >
                                            <Send className="h-3.5 w-3.5" />
                                            <span>Send to Customer Email</span>
                                        </Button>
                                    )}

                                    {/* Copy Public Customer Link */}
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => copyPublicLink(activeQuote.public_token)}
                                        className="rounded-xl text-xs h-8 gap-1.5"
                                        title="Copy public client review link"
                                    >
                                        {copiedToken ? (
                                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                                        ) : (
                                            <Copy className="h-3.5 w-3.5" />
                                        )}
                                        <span>{copiedToken ? 'Link Copied!' : 'Copy Client Link'}</span>
                                    </Button>

                                    {/* Preview Client Page in New Tab */}
                                    <a
                                        href={route('quotes.public.show', activeQuote.public_token)}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-accent/50 hover:bg-accent border border-border transition-colors h-8"
                                    >
                                        <span>Client View</span>
                                        <ExternalLink className="h-3 w-3 text-muted-foreground" />
                                    </a>
                                </div>

                                <div className="flex items-center gap-2">
                                    {/* Authorized Manual Approval */}
                                    {canApprove && activeQuote.status !== 'approved' && (
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setAdminApproveModalOpen(true)}
                                            className="rounded-xl border-emerald-500/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 text-xs h-8 gap-1"
                                            title="Mark quote approved on behalf of client"
                                        >
                                            <ShieldCheck className="h-3.5 w-3.5" />
                                            <span>Mark Approved</span>
                                        </Button>
                                    )}

                                    {/* Edit Quote */}
                                    {canManage && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => openEditModalWithQuote(activeQuote)}
                                            className="rounded-xl text-xs h-8 gap-1"
                                        >
                                            <Edit3 className="h-3.5 w-3.5 text-muted-foreground" />
                                            <span>Edit</span>
                                        </Button>
                                    )}

                                    {/* Delete Quote (admin or creator with canManage) */}
                                    {(isAdmin || (canManage && activeQuote.created_by === currentUser?.id)) && (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => handleDeleteQuote(activeQuote)}
                                            className="rounded-xl text-xs h-8 text-destructive hover:bg-destructive/10"
                                            title="Delete Quote"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </Button>
                                    )}

                                    {!canManage && (
                                        <span className="text-[11px] font-semibold text-muted-foreground px-2.5 py-1 rounded-xl bg-muted/60 border border-border/60 flex items-center gap-1">
                                            <Lock className="h-3 w-3" />
                                            <span>View Only</span>
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Revision History if multiple quotes exist */}
                    {quotes.length > 1 && (
                        <div className="space-y-2 pt-2">
                            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                                Quote Revision History ({quotes.length})
                            </span>
                            <div className="space-y-2">
                                {quotes.map((q) => (
                                    <div
                                        key={q.id}
                                        onClick={() => setSelectedQuoteId(q.id)}
                                        className={`p-3 rounded-xl border flex items-center justify-between text-xs transition-all cursor-pointer ${
                                            q.id === activeQuote?.id
                                                ? 'bg-accent/40 border-primary/40 font-semibold shadow-xs'
                                                : 'bg-card border-border/60 hover:bg-accent/20'
                                        }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <span className="font-mono font-bold text-foreground">
                                                #{q.quote_number}
                                            </span>
                                            <span
                                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                                    getStatusConfig(q.status).bg
                                                }`}
                                            >
                                                {getStatusConfig(q.status).label}
                                            </span>
                                            <span className="text-muted-foreground">
                                                ${Number(q.grand_total).toFixed(2)} AUD
                                            </span>
                                            <span className="text-muted-foreground">
                                                &bull; {formatDate(q.created_at)}
                                            </span>
                                            {q.id === activeQuote?.id && (
                                                <span className="text-[10px] bg-primary/10 text-primary font-bold px-2 py-0.5 rounded-md">
                                                    Currently Viewing
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                                            {q.id !== activeQuote?.id && (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => setSelectedQuoteId(q.id)}
                                                    className="h-7 text-xs px-2"
                                                >
                                                    View
                                                </Button>
                                            )}
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => copyPublicLink(q.public_token)}
                                                className="h-7 text-xs px-2"
                                            >
                                                Copy Link
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => openEditModalWithQuote(q)}
                                                className="h-7 text-xs px-2"
                                            >
                                                Edit
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
            </>
            )}

            {/* MODAL 1: Create Quote */}
            <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <FileText className="h-5 w-5 text-primary" />
                            <span>Create Quotation for #{job.job_number}</span>
                        </DialogTitle>
                        <DialogDescription>
                            Define itemized deliverables, units, and rates for {job.client_name}.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleCreateQuote} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <Label htmlFor="quote_title">Quote Title</Label>
                                <Input
                                    id="quote_title"
                                    value={createForm.data.title}
                                    onChange={(e) => createForm.setData('title', e.target.value)}
                                    placeholder="e.g. Signage Fabrication & Installation"
                                    className="rounded-xl mt-1 text-xs"
                                />
                            </div>
                            <div>
                                <Label htmlFor="quote_valid_until">Valid Until Date</Label>
                                <Input
                                    id="quote_valid_until"
                                    type="date"
                                    value={createForm.data.valid_until}
                                    onChange={(e) => createForm.setData('valid_until', e.target.value)}
                                    className="rounded-xl mt-1 text-xs"
                                />
                            </div>
                        </div>

                        {/* Line Items Editor */}
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                    Itemized Deliverables & Pricing
                                </Label>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                        createForm.setData('items', [
                                            ...createForm.data.items,
                                            { description: '', quantity: 1, unit: 'item', unit_price: 0 },
                                        ])
                                    }
                                    className="rounded-xl h-7 text-xs gap-1"
                                >
                                    <Plus className="h-3 w-3" />
                                    <span>Add Item</span>
                                </Button>
                            </div>

                            <div className="space-y-2 border border-border/80 rounded-xl p-3 bg-secondary/20">
                                {createForm.data.items.map((item, idx) => (
                                    <div
                                        key={idx}
                                        className="grid grid-cols-12 gap-2 items-center p-2 rounded-lg bg-card border border-border/50 text-xs"
                                    >
                                        <div className="col-span-12 sm:col-span-5">
                                            <Input
                                                placeholder="Description / Specification"
                                                value={item.description}
                                                onChange={(e) => {
                                                    const newItems = [...createForm.data.items];
                                                    newItems[idx].description = e.target.value;
                                                    createForm.setData('items', newItems);
                                                }}
                                                className="h-8 text-xs rounded-lg"
                                                required
                                            />
                                        </div>
                                        <div className="col-span-4 sm:col-span-2">
                                            <Input
                                                type="number"
                                                step="any"
                                                placeholder="Qty"
                                                value={item.quantity}
                                                onChange={(e) => {
                                                    const newItems = [...createForm.data.items];
                                                    newItems[idx].quantity = parseFloat(e.target.value) || 0;
                                                    createForm.setData('items', newItems);
                                                }}
                                                className="h-8 text-xs rounded-lg"
                                                required
                                            />
                                        </div>
                                        <div className="col-span-4 sm:col-span-2">
                                            <Input
                                                placeholder="Unit (set, sqm)"
                                                value={item.unit}
                                                onChange={(e) => {
                                                    const newItems = [...createForm.data.items];
                                                    newItems[idx].unit = e.target.value;
                                                    createForm.setData('items', newItems);
                                                }}
                                                className="h-8 text-xs rounded-lg"
                                            />
                                        </div>
                                        <div className="col-span-3 sm:col-span-2">
                                            <Input
                                                type="number"
                                                step="0.01"
                                                placeholder="Price ($)"
                                                value={item.unit_price}
                                                onChange={(e) => {
                                                    const newItems = [...createForm.data.items];
                                                    newItems[idx].unit_price = parseFloat(e.target.value) || 0;
                                                    createForm.setData('items', newItems);
                                                }}
                                                className="h-8 text-xs rounded-lg"
                                                required
                                            />
                                        </div>
                                        <div className="col-span-1 text-center">
                                            {createForm.data.items.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const newItems = createForm.data.items.filter((_, i) => i !== idx);
                                                        createForm.setData('items', newItems);
                                                    }}
                                                    className="text-destructive hover:text-destructive/80 p-1"
                                                    title="Remove item"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Tax Row */}
                        <div className="pt-1">
                            <div>
                                <Label htmlFor="tax_rate">GST / Tax Rate (%)</Label>
                                <Input
                                    id="tax_rate"
                                    type="number"
                                    step="0.1"
                                    value={createForm.data.tax_rate}
                                    onChange={(e) => createForm.setData('tax_rate', parseFloat(e.target.value) || 0)}
                                    className="rounded-xl mt-1 text-xs max-w-xs"
                                />
                            </div>
                        </div>

                        {/* Calculated Live Total Banner */}
                        <div className="p-3 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-between text-xs">
                            <span className="font-semibold text-foreground">Estimated Grand Total:</span>
                            <span className="text-base font-extrabold text-primary">
                                ${createTotals.grandTotal.toFixed(2)} AUD (inc. ${createTotals.taxAmount.toFixed(2)} GST)
                            </span>
                        </div>

                        <div>
                            <Label htmlFor="quote_notes">Terms, Notes & Inclusions</Label>
                            <Textarea
                                id="quote_notes"
                                rows={2}
                                value={createForm.data.notes}
                                onChange={(e) => createForm.setData('notes', e.target.value)}
                                className="rounded-xl mt-1 text-xs"
                            />
                        </div>

                        <DialogFooter className="pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setCreateModalOpen(false)}
                                className="rounded-xl text-xs"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={createForm.processing}
                                className="rounded-xl bg-[#22396F] hover:bg-[#0D1C42] text-[#FCF1D0] font-bold text-xs gap-1.5"
                            >
                                {createForm.processing ? (
                                    <>
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        <span>Generating Quotation...</span>
                                    </>
                                ) : (
                                    <>
                                        <Check className="h-3.5 w-3.5" />
                                        <span>Save Quotation</span>
                                    </>
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* MODAL 2: Edit Quote */}
            <Dialog open={editModalOpen} onOpenChange={setEditModalOpen}>
                <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <Edit3 className="h-5 w-5 text-primary" />
                            <span>Edit Quotation #{activeQuote?.quote_number}</span>
                        </DialogTitle>
                        <DialogDescription>
                            Update line item quantities, pricing, and terms.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleEditQuote} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="sm:col-span-2">
                                <Label htmlFor="edit_quote_title">Quote Title</Label>
                                <Input
                                    id="edit_quote_title"
                                    value={editForm.data.title}
                                    onChange={(e) => editForm.setData('title', e.target.value)}
                                    className="rounded-xl mt-1 text-xs"
                                />
                            </div>
                            <div>
                                <Label htmlFor="edit_quote_status">Quote Status</Label>
                                <select
                                    id="edit_quote_status"
                                    value={editForm.data.status}
                                    onChange={(e) => editForm.setData('status', e.target.value as QuoteStatus)}
                                    className="w-full h-9 rounded-xl border border-input bg-card px-3 text-xs mt-1"
                                >
                                    <option value="draft">Draft</option>
                                    <option value="sent">Sent</option>
                                    <option value="approved">Approved</option>
                                    <option value="changes_requested">Changes Requested</option>
                                    <option value="rejected">Rejected</option>
                                </select>
                            </div>
                        </div>

                        {/* Items */}
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                    Itemized Deliverables & Pricing
                                </Label>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                        editForm.setData('items', [
                                            ...editForm.data.items,
                                            { description: '', quantity: 1, unit: 'item', unit_price: 0 },
                                        ])
                                    }
                                    className="rounded-xl h-7 text-xs gap-1"
                                >
                                    <Plus className="h-3 w-3" />
                                    <span>Add Item</span>
                                </Button>
                            </div>

                            <div className="space-y-2 border border-border/80 rounded-xl p-3 bg-secondary/20">
                                {editForm.data.items.map((item, idx) => (
                                    <div
                                        key={idx}
                                        className="grid grid-cols-12 gap-2 items-center p-2 rounded-lg bg-card border border-border/50 text-xs"
                                    >
                                        <div className="col-span-12 sm:col-span-5">
                                            <Input
                                                placeholder="Description"
                                                value={item.description}
                                                onChange={(e) => {
                                                    const newItems = [...editForm.data.items];
                                                    newItems[idx].description = e.target.value;
                                                    editForm.setData('items', newItems);
                                                }}
                                                className="h-8 text-xs rounded-lg"
                                                required
                                            />
                                        </div>
                                        <div className="col-span-4 sm:col-span-2">
                                            <Input
                                                type="number"
                                                step="any"
                                                placeholder="Qty"
                                                value={item.quantity}
                                                onChange={(e) => {
                                                    const newItems = [...editForm.data.items];
                                                    newItems[idx].quantity = parseFloat(e.target.value) || 0;
                                                    editForm.setData('items', newItems);
                                                }}
                                                className="h-8 text-xs rounded-lg"
                                                required
                                            />
                                        </div>
                                        <div className="col-span-4 sm:col-span-2">
                                            <Input
                                                placeholder="Unit"
                                                value={item.unit}
                                                onChange={(e) => {
                                                    const newItems = [...editForm.data.items];
                                                    newItems[idx].unit = e.target.value;
                                                    editForm.setData('items', newItems);
                                                }}
                                                className="h-8 text-xs rounded-lg"
                                            />
                                        </div>
                                        <div className="col-span-3 sm:col-span-2">
                                            <Input
                                                type="number"
                                                step="0.01"
                                                placeholder="Price ($)"
                                                value={item.unit_price}
                                                onChange={(e) => {
                                                    const newItems = [...editForm.data.items];
                                                    newItems[idx].unit_price = parseFloat(e.target.value) || 0;
                                                    editForm.setData('items', newItems);
                                                }}
                                                className="h-8 text-xs rounded-lg"
                                                required
                                            />
                                        </div>
                                        <div className="col-span-1 text-center">
                                            {editForm.data.items.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        const newItems = editForm.data.items.filter((_, i) => i !== idx);
                                                        editForm.setData('items', newItems);
                                                    }}
                                                    className="text-destructive hover:text-destructive/80 p-1"
                                                    title="Remove item"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Calculated Live Total Banner */}
                        {activeTotals && (
                            <div className="p-3 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-between text-xs">
                                <span className="font-semibold text-foreground">Updated Grand Total:</span>
                                <span className="text-base font-extrabold text-primary">
                                    ${activeTotals.grandTotal.toFixed(2)} AUD
                                </span>
                            </div>
                        )}

                        <DialogFooter className="pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setEditModalOpen(false)}
                                className="rounded-xl text-xs"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                disabled={editForm.processing}
                                className="rounded-xl bg-primary text-primary-foreground font-bold text-xs gap-1.5"
                            >
                                {editForm.processing ? (
                                    <>
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        <span>Saving Changes...</span>
                                    </>
                                ) : (
                                    <>
                                        <Check className="h-3.5 w-3.5" />
                                        <span>Update Quotation</span>
                                    </>
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* MODAL 3: Send Quote via Email with Editable Content */}
            <Dialog open={sendEmailModalOpen} onOpenChange={setSendEmailModalOpen}>
                <DialogContent className="max-w-xl">
                    {emailForm.processing || sendEmailSuccess ? (
                        <div className="py-2">
                            <DeliveryAnimationState
                                type="quote_send"
                                isSubmitting={emailForm.processing}
                                isSuccess={sendEmailSuccess}
                                recipientName={emailForm.data.recipient_name || job.client_name || 'Customer'}
                                recipientEmail={emailForm.data.recipient_email || job.client_email}
                            />
                        </div>
                    ) : (
                        <>
                            <DialogHeader>
                                <DialogTitle className="flex items-center gap-2">
                                    <Mail className="h-5 w-5 text-primary" />
                                    <span>Send Quote to Customer via Email</span>
                                </DialogTitle>
                                <DialogDescription>
                                    Review or customize the email content before sending to {job.client_name}.
                                </DialogDescription>
                            </DialogHeader>

                            <form onSubmit={handleSendEmail} className="space-y-3.5">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <Label htmlFor="recipient_email">Customer Email Address</Label>
                                        <Input
                                            id="recipient_email"
                                            type="email"
                                            required
                                            value={emailForm.data.recipient_email}
                                            onChange={(e) => emailForm.setData('recipient_email', e.target.value)}
                                            placeholder="client@example.com"
                                            className="rounded-xl mt-1 text-xs"
                                        />
                                    </div>
                                    <div>
                                        <Label htmlFor="recipient_name">Recipient Name</Label>
                                        <Input
                                            id="recipient_name"
                                            value={emailForm.data.recipient_name}
                                            onChange={(e) => emailForm.setData('recipient_name', e.target.value)}
                                            placeholder="Customer or Business Name"
                                            className="rounded-xl mt-1 text-xs"
                                        />
                                    </div>
                                </div>

                                <div>
                                    <Label htmlFor="email_subject">Subject Line</Label>
                                    <Input
                                        id="email_subject"
                                        required
                                        value={emailForm.data.subject}
                                        onChange={(e) => emailForm.setData('subject', e.target.value)}
                                        className="rounded-xl mt-1 text-xs"
                                    />
                                </div>

                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <Label htmlFor="message_body">Email Message Content (Editable)</Label>
                                        <span className="text-[11px] text-muted-foreground">
                                            You can adjust the text before sending
                                        </span>
                                    </div>
                                    <Textarea
                                        id="message_body"
                                        required
                                        rows={8}
                                        value={emailForm.data.message_body}
                                        onChange={(e) => emailForm.setData('message_body', e.target.value)}
                                        className="rounded-xl text-xs font-mono leading-relaxed"
                                    />
                                </div>

                                <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/20 text-xs text-sky-800 dark:text-sky-300">
                                    <strong>Note:</strong> The email will also automatically embed an official HS Creations branded header, quote summary card, and a one-click &ldquo;Review &amp; Approve Quote Online&rdquo; button.
                                </div>

                                <DialogFooter className="pt-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setSendEmailModalOpen(false)}
                                        className="rounded-xl text-xs"
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        type="submit"
                                        disabled={emailForm.processing}
                                        className="rounded-xl bg-[#22396F] hover:bg-[#0D1C42] text-[#FCF1D0] font-bold text-xs gap-1.5"
                                    >
                                        <Send className="h-3.5 w-3.5" />
                                        <span>{emailForm.processing ? 'Sending...' : 'Confirm & Send Email'}</span>
                                    </Button>
                                </DialogFooter>
                            </form>
                        </>
                    )}
                </DialogContent>
            </Dialog>

            {/* MODAL 4: Admin Manual Approval */}
            <Dialog open={adminApproveModalOpen} onOpenChange={setAdminApproveModalOpen}>
                <DialogContent className="max-w-md">
                    {adminApproveForm.processing || adminApproveSuccess ? (
                        <div className="py-2">
                            <DeliveryAnimationState
                                type="quote_approve"
                                isSubmitting={adminApproveForm.processing}
                                isSuccess={adminApproveSuccess}
                                recipientName={adminApproveForm.data.approved_by_name || job.client_name || 'Authorized Client'}
                                recipientEmail={job.client_email}
                                successTitle="Quote Approved by Authorization"
                                successMessage="Quote approval recorded and updated across the workflow system."
                            />
                        </div>
                    ) : (
                        <>
                            <DialogHeader>
                                <DialogTitle className="flex items-center gap-2">
                                    <ShieldCheck className="h-5 w-5 text-emerald-600" />
                                    <span>Mark Quote Approved</span>
                                </DialogTitle>
                                <DialogDescription>
                                    Record verbal, telephone, or in-person acceptance from the client.
                                </DialogDescription>
                            </DialogHeader>

                            <form onSubmit={handleAdminApprove} className="space-y-3 pt-2">
                                <div>
                                    <Label htmlFor="admin_approved_by">Authorized Client Contact Name</Label>
                                    <Input
                                        id="admin_approved_by"
                                        value={adminApproveForm.data.approved_by_name}
                                        onChange={(e) => adminApproveForm.setData('approved_by_name', e.target.value)}
                                        placeholder="Contact person name"
                                        className="rounded-xl mt-1 text-xs"
                                    />
                                </div>

                                <div>
                                    <Label htmlFor="admin_approval_notes">Approval Notes / Reference</Label>
                                    <Textarea
                                        id="admin_approval_notes"
                                        rows={3}
                                        value={adminApproveForm.data.notes}
                                        onChange={(e) => adminApproveForm.setData('notes', e.target.value)}
                                        placeholder="e.g. Approved via phone call on 5/10/2026. PO #10492."
                                        className="rounded-xl mt-1 text-xs"
                                    />
                                </div>

                                <DialogFooter className="pt-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={() => setAdminApproveModalOpen(false)}
                                        className="rounded-xl text-xs"
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        type="submit"
                                        disabled={adminApproveForm.processing}
                                        className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
                                    >
                                        {adminApproveForm.processing ? 'Saving...' : 'Confirm Approval'}
                                    </Button>
                                </DialogFooter>
                            </form>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}
