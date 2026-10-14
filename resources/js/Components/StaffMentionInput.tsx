import React, { useState, useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import { User } from '@/types';
import { Avatar, AvatarFallback, AvatarImage } from '@/Components/ui/avatar';
import { Shield, UserCheck, AtSign, Building2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface MentionCandidate {
    user: User;
    tagLabel: string;
    subLabel: string;
    badge: string;
    badgeColor: string;
}

interface StaffMentionInputProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'onChange'> {
    value: string;
    onChange: (value: string) => void;
    candidates: MentionCandidate[];
    onMentionTagged?: (user: User) => void;
    placeholder?: string;
    className?: string;
    rows?: number;
}

export const StaffMentionInput = forwardRef<HTMLTextAreaElement, StaffMentionInputProps>(
    ({ value, onChange, candidates, onMentionTagged, placeholder, className, rows = 2, ...props }, ref) => {
        const textareaRef = useRef<HTMLTextAreaElement | null>(null);
        useImperativeHandle(ref, () => textareaRef.current as HTMLTextAreaElement);

        const [isMenuOpen, setIsMenuOpen] = useState(false);
        const [mentionQuery, setMentionQuery] = useState('');
        const [mentionStartIndex, setMentionStartIndex] = useState<number | null>(null);
        const [selectedIndex, setSelectedIndex] = useState(0);

        // Filter candidates based on mentionQuery
        const filteredCandidates = candidates.filter((c) => {
            if (!mentionQuery) return true;
            const q = mentionQuery.toLowerCase();
            return (
                c.user.name.toLowerCase().includes(q) ||
                (c.user.department && c.user.department.toLowerCase().includes(q)) ||
                (c.user.role && c.user.role.toLowerCase().includes(q)) ||
                c.tagLabel.toLowerCase().includes(q) ||
                c.subLabel.toLowerCase().includes(q)
            );
        }).slice(0, 8);

        // Track cursor & detect @ trigger
        const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
            const nextVal = e.target.value;
            onChange(nextVal);

            const cursorPos = e.target.selectionStart ?? nextVal.length;
            const textBeforeCursor = nextVal.substring(0, cursorPos);
            const lastAtPos = textBeforeCursor.lastIndexOf('@');

            if (lastAtPos !== -1) {
                // Verify no newline or multiple spaces between @ and cursorPos
                const queryText = textBeforeCursor.substring(lastAtPos + 1);
                // If query is within 25 chars and has no newlines
                if (!queryText.includes('\n') && queryText.length <= 25) {
                    // Check if @ is preceded by start of line or space
                    const charBeforeAt = lastAtPos === 0 ? ' ' : textBeforeCursor[lastAtPos - 1];
                    if (/[\s\(\[\{]/.test(charBeforeAt) || lastAtPos === 0) {
                        setMentionStartIndex(lastAtPos);
                        setMentionQuery(queryText);
                        setIsMenuOpen(true);
                        setSelectedIndex(0);
                        return;
                    }
                }
            }

            setIsMenuOpen(false);
            setMentionStartIndex(null);
            setMentionQuery('');
        };

        const handleSelectCandidate = (candidate: MentionCandidate) => {
            if (mentionStartIndex === null || !textareaRef.current) return;

            const cursorPos = textareaRef.current.selectionStart ?? value.length;
            const beforeMention = value.substring(0, mentionStartIndex);
            const afterMention = value.substring(cursorPos);

            // Insert @Name followed by space
            const mentionText = `@${candidate.user.name} `;
            const updatedValue = beforeMention + mentionText + afterMention;

            onChange(updatedValue);
            onMentionTagged?.(candidate.user);

            setIsMenuOpen(false);
            setMentionStartIndex(null);
            setMentionQuery('');

            // Restore focus and position cursor right after inserted mention
            const newCursorPos = beforeMention.length + mentionText.length;
            setTimeout(() => {
                if (textareaRef.current) {
                    textareaRef.current.focus();
                    textareaRef.current.setSelectionRange(newCursorPos, newCursorPos);
                }
            }, 10);
        };

        const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
            if (!isMenuOpen || filteredCandidates.length === 0) {
                props.onKeyDown?.(e);
                return;
            }

            if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((prev) => (prev + 1) % filteredCandidates.length);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((prev) => (prev - 1 + filteredCandidates.length) % filteredCandidates.length);
            } else if (e.key === 'Enter' || e.key === 'Tab') {
                e.preventDefault();
                if (filteredCandidates[selectedIndex]) {
                    handleSelectCandidate(filteredCandidates[selectedIndex]);
                }
            } else if (e.key === 'Escape') {
                e.preventDefault();
                setIsMenuOpen(false);
            } else {
                props.onKeyDown?.(e);
            }
        };

        // Close dropdown when clicking outside
        useEffect(() => {
            const handleClickOutside = (e: MouseEvent) => {
                if (textareaRef.current && !textareaRef.current.contains(e.target as Node)) {
                    setIsMenuOpen(false);
                }
            };
            document.addEventListener('mousedown', handleClickOutside);
            return () => document.removeEventListener('mousedown', handleClickOutside);
        }, []);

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
            <div className="relative w-full">
                <textarea
                    ref={textareaRef}
                    rows={rows}
                    value={value}
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    placeholder={placeholder}
                    className={cn(
                        'flex min-h-[76px] w-full rounded-xl border border-input bg-background/50 px-3 py-2 text-xs sm:text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 transition-colors resize-none leading-relaxed',
                        className
                    )}
                    {...props}
                />

                {/* Autocomplete Mention Popover */}
                {isMenuOpen && filteredCandidates.length > 0 && (
                    <div className="absolute left-0 bottom-full mb-1 w-full sm:max-w-md bg-card/98 backdrop-blur-xl border border-border/80 rounded-2xl shadow-2xl overflow-hidden z-50 divide-y divide-border/50 animate-in fade-in zoom-in-95 duration-150">
                        <div className="p-2.5 bg-muted/40 border-b border-border/60 flex items-center justify-between text-xs">
                            <span className="font-extrabold text-foreground flex items-center gap-1.5">
                                <AtSign className="h-3.5 w-3.5 text-primary" />
                                <span>Tag Staff, Team Member or Dept Head</span>
                            </span>
                            <span className="text-[10px] text-muted-foreground hidden sm:inline">
                                Use ↑↓ to navigate, Enter to tag
                            </span>
                        </div>

                        <div className="max-h-56 overflow-y-auto p-1 space-y-0.5">
                            {filteredCandidates.map((candidate, idx) => {
                                const isSelected = idx === selectedIndex;
                                const initials = getInitials(candidate.user.name);
                                const isAdmin = candidate.user.role === 'admin';

                                return (
                                    <button
                                        key={`${candidate.user.id}-${idx}`}
                                        type="button"
                                        onMouseDown={(e) => {
                                            e.preventDefault(); // prevent losing focus
                                            handleSelectCandidate(candidate);
                                        }}
                                        className={cn(
                                            'w-full flex items-center justify-between gap-3 p-2 rounded-xl text-left transition-colors cursor-pointer text-xs',
                                            isSelected ? 'bg-primary/10 text-primary' : 'hover:bg-accent/50 text-foreground'
                                        )}
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <Avatar className="h-7 w-7 text-[10px] font-bold ring-1 ring-border/80 shrink-0 overflow-hidden rounded-full">
                                                <AvatarImage src={candidate.user.avatar || undefined} alt={candidate.user.name} className="object-cover h-full w-full" />
                                                <AvatarFallback
                                                    className={
                                                        isAdmin
                                                            ? 'bg-[#010736] text-[#FCF1D0] font-bold'
                                                            : 'bg-[#22396F] text-[#FCF1D0] font-bold'
                                                    }
                                                >
                                                    {initials}
                                                </AvatarFallback>
                                            </Avatar>
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <span className="font-bold text-foreground truncate">
                                                        {candidate.user.name}
                                                    </span>
                                                    <span className={cn('text-[9px] font-bold px-1.5 py-0.2 rounded-full border', candidate.badgeColor)}>
                                                        {candidate.badge}
                                                    </span>
                                                </div>
                                                <p className="text-[11px] text-muted-foreground truncate flex items-center gap-1">
                                                    <Building2 className="h-3 w-3 shrink-0" />
                                                    <span>{candidate.subLabel}</span>
                                                </p>
                                            </div>
                                        </div>

                                        <div className="shrink-0 text-right">
                                            <span className="text-[10px] font-mono font-semibold text-muted-foreground px-1.5 py-0.5 rounded bg-muted/60">
                                                @{candidate.user.name.split(' ')[0]}
                                            </span>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        );
    }
);

StaffMentionInput.displayName = 'StaffMentionInput';
