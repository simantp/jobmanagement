import React, { useState } from 'react';
import { router, useForm, usePage } from '@inertiajs/react';
import { JobMaterial, JobTicket, PageProps } from '@/types';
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
    Edit2,
    Trash2,
    CheckCircle2,
    Lock,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { hasPermission } from '@/lib/permissions';

interface JobMaterialsManagerProps {
    job: JobTicket;
    isAdmin?: boolean;
}

const UNITS = ['pcs', 'sheet', 'meters', 'sqm', 'rolls', 'unit', 'box', 'kg'];

export function JobMaterialsManager({ job, isAdmin = false }: JobMaterialsManagerProps) {
    const { auth } = usePage<PageProps>().props;
    const canManage = isAdmin || hasPermission(auth.user, 'materials.manage');

    const materials = job.materials || [];

    const [modalOpen, setModalOpen] = useState(false);
    const [editingMaterial, setEditingMaterial] = useState<JobMaterial | null>(null);

    const form = useForm({
        name: '',
        quantity: '1',
        unit: 'pcs',
        supplier: '',
        notes: '',
    });

    const openAddModal = () => {
        setEditingMaterial(null);
        form.reset();
        form.setData({
            name: '',
            quantity: '1',
            unit: 'pcs',
            supplier: '',
            notes: '',
        });
        setModalOpen(true);
    };

    const openEditModal = (material: JobMaterial) => {
        setEditingMaterial(material);
        form.setData({
            name: material.name,
            quantity: String(material.quantity),
            unit: material.unit,
            supplier: material.supplier || '',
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
            router.delete(route('jobs.materials.destroy', [job.id, material.id]), {
                preserveScroll: true,
            });
        }
    };

    return (
        <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-6 shadow-sm space-y-4">
            {/* Header with Title & Action */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border/60">
                <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <Boxes className="h-5 w-5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h3 className="text-base font-bold text-foreground">
                                Materials Used
                            </h3>
                            <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-secondary text-foreground">
                                {materials.length} {materials.length === 1 ? 'item' : 'items'}
                            </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                            Substrates, vinyls, LEDs, transformers, and fixings allocated to ticket #{job.job_number}.
                        </p>
                    </div>
                </div>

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
            </div>

            {/* Quick Summary strip */}
            {materials.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3 p-3 rounded-xl bg-accent/20 border border-border/60 text-xs">
                    <div>
                        <span className="text-[11px] text-muted-foreground block font-medium">Total Items</span>
                        <span className="text-sm font-black text-foreground">{materials.length} {materials.length === 1 ? 'item' : 'items'}</span>
                    </div>
                    <div>
                        <span className="text-[11px] text-muted-foreground block font-medium">Work Order Ticket</span>
                        <span className="text-xs font-mono font-bold text-foreground truncate block">
                            {job.job_number}
                        </span>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                        <span className="text-[11px] text-muted-foreground block font-medium">Customer / Client</span>
                        <span className="text-xs font-semibold text-foreground truncate block">
                            {job.client_name}
                        </span>
                    </div>
                </div>
            )}

            {/* Materials List / High-density Responsive Cards */}
            {materials.length === 0 ? (
                <div className="p-8 text-center border border-dashed border-border rounded-xl space-y-3">
                    <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary mx-auto flex items-center justify-center">
                        <Boxes className="h-6 w-6 opacity-70" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-foreground">No materials recorded yet</p>
                        <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1">
                            {canManage
                                ? 'Keep track of acrylic sheets, vinyl rolls, LED modules, and fixings consumed or required for this work order.'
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
                <div className="space-y-2.5">
                    {materials.map((item) => (
                        <div
                            key={item.id}
                            className="group relative p-3 sm:p-4 rounded-xl border border-border/70 bg-card hover:border-primary/40 hover:shadow-xs transition-all flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs"
                        >
                            <div className="space-y-1.5 flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-bold text-sm text-foreground">
                                        {item.name}
                                    </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground text-[11px]">
                                    <span className="flex items-center gap-1 font-semibold text-foreground">
                                        <span className="text-muted-foreground font-normal">Qty:</span>
                                        {item.quantity} {item.unit}
                                    </span>

                                    {item.supplier && (
                                        <span>
                                            Supplier: <strong className="text-foreground font-medium">{item.supplier}</strong>
                                        </span>
                                    )}

                                    {item.creator && (
                                        <span>
                                            Logged by {item.creator.name}
                                        </span>
                                    )}
                                </div>

                                {item.notes && (
                                    <p className="text-[11px] text-foreground/80 bg-accent/30 p-2 rounded-lg leading-relaxed mt-1">
                                        {item.notes}
                                    </p>
                                )}
                            </div>

                            {canManage && (
                                <div className="flex items-center justify-end gap-1 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-border/40">
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => openEditModal(item)}
                                        className="h-8 w-8 text-muted-foreground hover:text-foreground rounded-lg"
                                        title="Edit Material"
                                    >
                                        <Edit2 className="h-3.5 w-3.5" />
                                    </Button>

                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        onClick={() => handleDelete(item)}
                                        className="h-8 w-8 text-destructive/80 hover:text-destructive hover:bg-destructive/10 rounded-lg"
                                        title="Delete Material"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}

            {/* Add / Edit Material Dialog Modal */}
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
                            Log raw materials, substrates, hardware, and electrical components used for {job.job_number}.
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
                                    className="h-10 w-full rounded-xl border border-input bg-card px-3 text-xs font-semibold"
                                >
                                    {UNITS.map((u) => (
                                        <option key={u} value={u}>
                                            {u}
                                        </option>
                                    ))}
                                </select>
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

                        <DialogFooter className="pt-2 gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setModalOpen(false)}
                                className="text-xs"
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                variant="glow"
                                disabled={form.processing || !form.data.name.trim()}
                                className="text-xs font-bold gap-1.5"
                            >
                                {editingMaterial ? (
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
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
