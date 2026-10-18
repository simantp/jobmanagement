import React, { useState } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import { JobMaterial, JobTicket, PageProps, MaterialStatus } from '@/types';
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
    Boxes,
    Plus,
    Trash2,
    CheckCircle2,
    Lock,
    Calculator,
    ChevronRight,
    ChevronDown,
    Loader2,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { hasPermission } from '@/lib/permissions';

interface JobMaterialsManagerProps {
    job: JobTicket;
    isAdmin?: boolean;
}

const UNITS = ['pcs', 'sheet', 'meters', 'sqm', 'rolls', 'unit', 'box', 'kg', 'pack'];

const CATEGORIES = [
    'General',
    'Substrates & Acrylic',
    'Vinyl & Film',
    'LED & Electrical',
    'Hardware & Fixings',
    'Extrusions & Frames',
    'Paints & Primers',
];

export function JobMaterialsManager({ job, isAdmin = false }: JobMaterialsManagerProps) {
    const { auth } = usePage<PageProps>().props;
    const canManage = isAdmin || hasPermission(auth.user, 'materials.manage');

    const materials = job.materials || [];
    const [isOpen, setIsOpen] = useState(false);

    const [modalOpen, setModalOpen] = useState(false);
    const [editingMaterial, setEditingMaterial] = useState<JobMaterial | null>(null);

    const form = useForm<{
        name: string;
        category: string;
        quantity: string;
        unit: string;
        unit_cost: string;
        supplier: string;
        status: MaterialStatus;
        notes: string;
    }>({
        name: '',
        category: 'General',
        quantity: '1',
        unit: 'pcs',
        unit_cost: '',
        supplier: '',
        status: 'allocated',
        notes: '',
    });

    const formatCurrency = (val?: number | string | null) => {
        const num = Number(val);
        if (!val || isNaN(num) || num === 0) return '$0.00';
        return `$${num.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    };

    // Total material cost sum across all logged items
    const totalMaterialCost = materials.reduce((sum, item) => sum + (Number(item.total_cost) || 0), 0);

    const openAddModal = () => {
        setEditingMaterial(null);
        form.reset();
        form.setData({
            name: '',
            category: 'General',
            quantity: '1',
            unit: 'pcs',
            unit_cost: '',
            supplier: '',
            status: 'allocated',
            notes: '',
        });
        setModalOpen(true);
    };

    const openEditModal = (material: JobMaterial) => {
        setEditingMaterial(material);
        form.setData({
            name: material.name,
            category: material.category || 'General',
            quantity: String(material.quantity),
            unit: material.unit,
            unit_cost: material.unit_cost !== null && material.unit_cost !== undefined ? String(material.unit_cost) : '',
            supplier: material.supplier || '',
            status: (material.status as MaterialStatus) || 'allocated',
            notes: material.notes || '',
        });
        setModalOpen(true);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (editingMaterial) {
            form.patch(route('jobs.materials.update', [job.id, editingMaterial.id]), {
                preserveScroll: true,
                onSuccess: () => {
                    setModalOpen(false);
                },
            });
        } else {
            form.post(route('jobs.materials.store', job.id), {
                preserveScroll: true,
                onSuccess: () => {
                    setModalOpen(false);
                    form.reset();
                    confetti({
                        particleCount: 35,
                        spread: 60,
                        origin: { y: 0.7 },
                    });
                },
            });
        }
    };

    const handleDelete = (material: JobMaterial) => {
        if (confirm(`Remove material '${material.name}' from this job?`)) {
            setModalOpen(false);
            router.delete(route('jobs.materials.destroy', [job.id, material.id]), {
                preserveScroll: true,
            });
        }
    };

    // Live computed total cost inside dialog
    const computedUnitCost = parseFloat(form.data.unit_cost) || 0;
    const computedQty = parseFloat(form.data.quantity) || 0;
    const liveCalculatedTotal = Math.round(computedQty * computedUnitCost * 100) / 100;

    return (
        <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-6 shadow-sm space-y-4">
            {/* Header with Title & Action (Accordion Toggle) */}
            <div
                onClick={() => setIsOpen(!isOpen)}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border/60 cursor-pointer select-none group"
            >
                <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <Boxes className="h-5 w-5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h3 className="text-base font-bold text-foreground group-hover:text-primary transition-colors">
                                Materials
                            </h3>
                            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-secondary text-foreground">
                                {materials.length} {materials.length === 1 ? 'item' : 'items'}
                            </span>
                            {totalMaterialCost > 0 && (
                                <span className="text-xs font-mono font-bold text-emerald-600 dark:text-emerald-400 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20">
                                    Total: {formatCurrency(totalMaterialCost)}
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                            Substrates, vinyls, LEDs, fixings, and costs allocated to ticket #{job.job_number}.
                            {canManage && materials.length > 0 && (
                                <span className="hidden sm:inline text-primary/80 font-medium ml-1">
                                    (Click any row to edit or delete)
                                </span>
                            )}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto" onClick={(e) => e.stopPropagation()}>
                    {canManage ? (
                        <Button
                            type="button"
                            variant="glow"
                            size="sm"
                            onClick={openAddModal}
                            className="gap-1.5 text-xs font-bold shrink-0 self-start sm:self-auto shadow-sm"
                        >
                            <Plus className="h-4 w-4" />
                            <span>Add Material</span>
                        </Button>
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
                        aria-label={isOpen ? 'Collapse Materials section' : 'Expand Materials section'}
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
                    {/* Cost & Summary Strip */}
            {materials.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-accent/20 border border-border/60 text-xs">
                    <div>
                        <span className="text-[11px] text-muted-foreground block font-medium">Total Items</span>
                        <span className="text-sm font-black text-foreground">
                            {materials.length} {materials.length === 1 ? 'item' : 'items'}
                        </span>
                    </div>

                    <div>
                        <span className="text-[11px] text-muted-foreground block font-medium">Total Material Cost</span>
                        <span className="text-sm font-mono font-black text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(totalMaterialCost)}
                        </span>
                    </div>

                    <div>
                        <span className="text-[11px] text-muted-foreground block font-medium">Work Order Ticket</span>
                        <span className="text-xs font-mono font-bold text-foreground truncate block">
                            {job.job_number}
                        </span>
                    </div>

                    <div>
                        <span className="text-[11px] text-muted-foreground block font-medium">Customer / Client</span>
                        <span className="text-xs font-semibold text-foreground truncate block">
                            {job.client_name}
                        </span>
                    </div>
                </div>
            )}

            {/* Materials Table Display */}
            {materials.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-border rounded-xl space-y-3">
                    <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary mx-auto flex items-center justify-center">
                        <Boxes className="h-6 w-6 opacity-70" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-foreground">No materials recorded yet</p>
                        <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1">
                            {canManage
                                ? 'Keep track of acrylic sheets, vinyl rolls, LED modules, fixings, and costs required for this work order.'
                                : 'No materials recorded for this work order yet. Recording materials requires inventory management permissions.'}
                        </p>
                    </div>
                    {canManage && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={openAddModal}
                            className="gap-1.5 text-xs text-primary border-primary/30 hover:bg-primary/10"
                        >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Log First Material</span>
                        </Button>
                    )}
                </div>
            ) : (
                <div className="rounded-xl border border-border/80 overflow-hidden bg-card shadow-xs">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead className="bg-muted/60 dark:bg-[#0D1C42] border-b border-border/80 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                                <tr>
                                    <th className="py-3 px-3.5 min-w-[220px]">Material & Details</th>
                                    <th className="py-3 px-3.5 min-w-[90px]">Quantity</th>
                                    <th className="py-3 px-3.5 min-w-[110px]">Total Cost</th>
                                    <th className="py-3 px-3.5 min-w-[130px]">Supplier</th>
                                    {canManage && <th className="py-3 px-3 text-right w-8" aria-label="Action hint" />}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/60">
                                {materials.map((item) => {
                                    const hasCost = Number(item.total_cost) > 0;

                                    return (
                                        <tr
                                            key={item.id}
                                            onClick={() => canManage && openEditModal(item)}
                                            className={`transition-colors ${
                                                canManage
                                                    ? 'cursor-pointer hover:bg-muted/40 dark:hover:bg-[#0D1C42]/60 group'
                                                    : ''
                                            }`}
                                            title={canManage ? 'Click to edit or delete material' : undefined}
                                        >
                                            {/* Material Name, Category, Specifications & Logged By */}
                                            <td className="py-3 px-3.5">
                                                <div className="font-bold text-sm text-foreground group-hover:text-primary transition-colors flex items-center gap-1.5">
                                                    <span>{item.name}</span>
                                                </div>

                                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
                                                    {item.category && (
                                                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary border border-primary/20">
                                                            {item.category}
                                                        </span>
                                                    )}

                                                    {/* Logged by in small underneath */}
                                                    {item.creator?.name && (
                                                        <span className="text-[10.5px] text-muted-foreground">
                                                            Logged by <strong className="font-medium text-foreground/85">{item.creator.name}</strong>
                                                        </span>
                                                    )}

                                                    {item.notes && (
                                                        <span
                                                            className="text-[10.5px] text-muted-foreground line-clamp-1 italic max-w-xs"
                                                            title={item.notes}
                                                        >
                                                            • {item.notes}
                                                        </span>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Quantity & Unit */}
                                            <td className="py-3 px-3.5 whitespace-nowrap">
                                                <span className="font-bold text-foreground">
                                                    {item.quantity}
                                                </span>{' '}
                                                <span className="text-muted-foreground font-medium">
                                                    {item.unit}
                                                </span>
                                            </td>

                                            {/* Total Cost */}
                                            <td className="py-3 px-3.5 whitespace-nowrap font-mono font-bold">
                                                {hasCost ? (
                                                    <span className="text-emerald-600 dark:text-emerald-400">
                                                        {formatCurrency(item.total_cost)}
                                                    </span>
                                                ) : (
                                                    <span className="text-muted-foreground/50">$0.00</span>
                                                )}
                                                {Number(item.unit_cost) > 0 && (
                                                    <span className="text-[10px] text-muted-foreground font-normal block">
                                                        @ {formatCurrency(item.unit_cost)} / {item.unit}
                                                    </span>
                                                )}
                                            </td>

                                            {/* Supplier */}
                                            <td className="py-3 px-3.5 whitespace-nowrap text-muted-foreground">
                                                {item.supplier ? (
                                                    <span className="font-medium text-foreground">
                                                        {item.supplier}
                                                    </span>
                                                ) : (
                                                    <span className="text-muted-foreground/40">-</span>
                                                )}
                                            </td>

                                            {/* Row Click Hint Icon */}
                                            {canManage && (
                                                <td className="py-3 px-3 text-right">
                                                    <ChevronRight className="h-4 w-4 text-muted-foreground/40 group-hover:text-primary transition-colors inline-block" />
                                                </td>
                                            )}
                                        </tr>
                                    );
                                })}
                            </tbody>
                            <tfoot className="bg-muted/40 dark:bg-[#0D1C42]/80 border-t-2 border-border/80 font-bold text-xs">
                                <tr>
                                    <td colSpan={2} className="py-3 px-3.5 text-muted-foreground">
                                        Total Materials Cost ({materials.length} {materials.length === 1 ? 'item' : 'items'})
                                    </td>
                                    <td className="py-3 px-3.5 font-mono text-sm font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                                        {formatCurrency(totalMaterialCost)}
                                    </td>
                                    <td colSpan={canManage ? 2 : 1} className="py-3 px-3.5 text-right text-[11px] text-muted-foreground font-medium hidden sm:table-cell">
                                        Auto-calculated from logged quantities & unit costs
                                    </td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </div>
            )}
            </>
            )}

            {/* Add / Edit Material Dialog Modal with In-Modal Delete Option */}
            <Dialog open={modalOpen} onOpenChange={setModalOpen}>
                <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto w-[96vw] sm:w-full p-4 sm:p-6 rounded-2xl">
                    <DialogHeader className="text-left">
                        <DialogTitle className="flex items-center gap-2 text-lg font-black">
                            <div className="h-8 w-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                <Boxes className="h-4 w-4" />
                            </div>
                            <span>{editingMaterial ? 'Edit Material Item' : 'Add Material to Job'}</span>
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Log raw materials, substrates, hardware, and cost per unit for {job.job_number}.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="space-y-3.5 pt-2">
                        {/* Name */}
                        <div className="space-y-1">
                            <Label htmlFor="mat_name" className="text-xs font-semibold">
                                Material Name / Description *
                            </Label>
                            <Input
                                id="mat_name"
                                value={form.data.name}
                                onChange={(e) => form.setData('name', e.target.value)}
                                placeholder="e.g. 3mm Opal Acrylic Sheet or 12V 100W Transformer"
                                className="h-10 text-xs sm:text-sm rounded-xl font-medium"
                                required
                            />
                            {form.errors.name && (
                                <p className="text-xs text-destructive">{form.errors.name}</p>
                            )}
                        </div>

                        {/* Category */}
                        <div className="space-y-1">
                            <Label htmlFor="mat_category" className="text-xs font-semibold">
                                Category
                            </Label>
                            <select
                                id="mat_category"
                                value={form.data.category}
                                onChange={(e) => form.setData('category', e.target.value)}
                                className="h-10 w-full rounded-xl border border-input bg-card px-3 text-xs font-semibold text-foreground"
                            >
                                {CATEGORIES.map((cat) => (
                                    <option key={cat} value={cat}>
                                        {cat}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Quantity & Unit of Measure */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <Label htmlFor="mat_quantity" className="text-xs font-semibold">
                                    Quantity *
                                </Label>
                                <Input
                                    id="mat_quantity"
                                    type="number"
                                    step="0.01"
                                    min="0.01"
                                    value={form.data.quantity}
                                    onChange={(e) => form.setData('quantity', e.target.value)}
                                    className="h-10 text-xs sm:text-sm rounded-xl font-bold"
                                    required
                                />
                                {form.errors.quantity && (
                                    <p className="text-xs text-destructive">{form.errors.quantity}</p>
                                )}
                            </div>

                            <div className="space-y-1">
                                <Label htmlFor="mat_unit" className="text-xs font-semibold">
                                    Unit of Measure *
                                </Label>
                                <select
                                    id="mat_unit"
                                    value={form.data.unit}
                                    onChange={(e) => form.setData('unit', e.target.value)}
                                    className="h-10 w-full rounded-xl border border-input bg-card px-3 text-xs font-semibold text-foreground"
                                >
                                    {UNITS.map((u) => (
                                        <option key={u} value={u}>
                                            {u}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        {/* Cost per Unit & Live Total Preview */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                                <Label htmlFor="mat_unit_cost" className="text-xs font-semibold flex items-center justify-between">
                                    <span>Unit Cost ($ AUD)</span>
                                    <span className="text-[10px] text-muted-foreground font-normal">Optional</span>
                                </Label>
                                <div className="relative">
                                    <span className="absolute left-3 top-2.5 text-xs font-bold text-muted-foreground">
                                        $
                                    </span>
                                    <Input
                                        id="mat_unit_cost"
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        placeholder="0.00"
                                        value={form.data.unit_cost}
                                        onChange={(e) => form.setData('unit_cost', e.target.value)}
                                        className="h-10 pl-7 text-xs sm:text-sm rounded-xl font-mono font-semibold"
                                    />
                                </div>
                                {form.errors.unit_cost && (
                                    <p className="text-xs text-destructive">{form.errors.unit_cost}</p>
                                )}
                            </div>

                            {/* Live Estimated Total Cost Banner */}
                            <div className="space-y-1">
                                <Label className="text-xs font-semibold flex items-center gap-1 text-muted-foreground">
                                    <Calculator className="h-3 w-3" />
                                    <span>Computed Total Cost</span>
                                </Label>
                                <div className="h-10 px-3 rounded-xl bg-accent/40 border border-border/80 flex items-center justify-between">
                                    <span className="text-[11px] text-muted-foreground font-medium">
                                        {computedQty} × ${computedUnitCost.toFixed(2)}:
                                    </span>
                                    <span className="font-mono font-black text-sm text-emerald-600 dark:text-emerald-400">
                                        {formatCurrency(liveCalculatedTotal)}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Supplier */}
                        <div className="space-y-1">
                            <Label htmlFor="mat_supplier" className="text-xs font-semibold">
                                Supplier / Brand (Optional)
                            </Label>
                            <Input
                                id="mat_supplier"
                                value={form.data.supplier}
                                onChange={(e) => form.setData('supplier', e.target.value)}
                                placeholder="e.g. Mulford Plastics, HVG, Spandex, Signarama"
                                className="h-10 text-xs sm:text-sm rounded-xl"
                            />
                        </div>

                        {/* Notes / Cutting specifications */}
                        <div className="space-y-1">
                            <Label htmlFor="mat_notes" className="text-xs font-semibold">
                                Specifications & Cutting Notes (Optional)
                            </Label>
                            <Textarea
                                id="mat_notes"
                                rows={2}
                                value={form.data.notes}
                                onChange={(e) => form.setData('notes', e.target.value)}
                                placeholder="e.g. Router-cut to 2400x1200mm, flame polished edges, pre-drilled holes for M4 standoffs"
                                className="text-xs rounded-xl resize-none"
                            />
                        </div>

                        {/* Dialog Footer with In-Modal Delete Option */}
                        <DialogFooter className="pt-3 border-t border-border/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                            {editingMaterial && canManage ? (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => handleDelete(editingMaterial)}
                                    className="text-xs text-destructive hover:bg-destructive/10 hover:text-destructive gap-1.5 self-start sm:self-auto h-9 px-3"
                                >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    <span>Delete Material</span>
                                </Button>
                            ) : (
                                <div />
                            )}

                            <div className="flex items-center gap-2 self-end sm:self-auto">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setModalOpen(false)}
                                    className="text-xs h-9"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    variant="glow"
                                    disabled={form.processing || !form.data.name.trim()}
                                    className="text-xs font-bold gap-1.5 h-9"
                                >
                                    {form.processing ? (
                                        <>
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                            <span>Saving Material...</span>
                                        </>
                                    ) : editingMaterial ? (
                                        <>
                                            <CheckCircle2 className="h-3.5 w-3.5" />
                                            <span>Update Material</span>
                                        </>
                                    ) : (
                                        <>
                                            <Plus className="h-3.5 w-3.5" />
                                            <span>Save Material</span>
                                        </>
                                    )}
                                </Button>
                            </div>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
