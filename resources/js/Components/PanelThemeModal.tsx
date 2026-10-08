import React from 'react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/Components/ui/dialog';
import { Palette, Check, Sparkles } from 'lucide-react';
import { PANEL_THEMES, PanelThemeId, usePanelTheme } from '@/lib/panelTheme';

interface PanelThemeModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function PanelThemeModal({ open, onOpenChange }: PanelThemeModalProps) {
    const { themeId, setTheme, allThemes } = usePanelTheme();

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md bg-card border-border/80 shadow-2xl p-5 sm:p-6 rounded-2xl">
                <DialogHeader className="space-y-1.5 pb-2 border-b border-border/60">
                    <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                            <Palette className="h-4 w-4" />
                        </div>
                        <DialogTitle className="text-base font-bold text-foreground">
                            Alerts & Chat Theme Customizer
                        </DialogTitle>
                    </div>
                    <DialogDescription className="text-xs text-muted-foreground">
                        Select a stylized color palette for both the Notification Center and Team Chat. Changes apply instantly.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-2.5 py-3">
                    {allThemes.map((theme) => {
                        const isSelected = themeId === theme.id;
                        return (
                            <button
                                key={theme.id}
                                type="button"
                                onClick={() => {
                                    setTheme(theme.id);
                                }}
                                className={`w-full p-3.5 rounded-xl border text-left transition-all flex items-center justify-between gap-3 ${
                                    isSelected
                                        ? 'border-primary ring-2 ring-primary/20 bg-accent/30 shadow-xs'
                                        : 'border-border/70 hover:border-border hover:bg-accent/15 bg-card'
                                }`}
                            >
                                <div className="min-w-0 flex-1 space-y-1">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-bold text-foreground truncate">
                                            {theme.name}
                                        </span>
                                        {isSelected && (
                                            <span className="px-1.5 py-0.2 rounded-md bg-primary text-primary-foreground text-[10px] font-black uppercase tracking-wider">
                                                Active
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-[11px] text-muted-foreground line-clamp-1">
                                        {theme.description}
                                    </p>

                                    {/* 4 Swatches Quad */}
                                    <div className="flex items-center gap-1.5 pt-1">
                                        {theme.previewSwatches.map((color, i) => (
                                            <div
                                                key={i}
                                                className="h-4 w-8 rounded-sm border border-black/20 shadow-2xs"
                                                style={{ backgroundColor: color }}
                                                title={color}
                                            />
                                        ))}
                                    </div>
                                </div>

                                <div className="shrink-0 flex items-center">
                                    {isSelected ? (
                                        <div className="h-6 w-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                                            <Check className="h-3.5 w-3.5" />
                                        </div>
                                    ) : (
                                        <div className="h-6 w-6 rounded-full border border-border" />
                                    )}
                                </div>
                            </button>
                        );
                    })}
                </div>
            </DialogContent>
        </Dialog>
    );
}
