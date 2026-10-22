import React, { useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import { JobTicket, PageProps, Team, User } from '@/types';
import { Button } from '@/Components/ui/button';
import { Label } from '@/Components/ui/label';
import { Textarea } from '@/Components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/Components/ui/avatar';
import { getInitials, formatDate, formatDateTime } from '@/lib/utils';
import {
    Compass,
    User as UserIcon,
    Users,
    Shield,
    CheckCircle2,
    AlertCircle,
    Check,
    ChevronDown,
    ChevronUp,
    Send,
    Clock,
    FileText,
    Sparkles,
    MessageSquare,
} from 'lucide-react';

interface MeasurementTaskAssignmentCardProps {
    job: JobTicket;
    staffMembers: User[];
    teams?: Team[];
    className?: string;
    onAssigned?: () => void;
    onOpenSmsModal?: () => void;
}

type AssignmentMode = 'staff' | 'group' | 'team';

export function MeasurementTaskAssignmentCard({
    job,
    staffMembers = [],
    teams = [],
    className = '',
    onAssigned,
    onOpenSmsModal,
}: MeasurementTaskAssignmentCardProps) {
    const { auth } = usePage<PageProps>().props;
    const currentUser = auth.user;
    const canAssign =
        currentUser?.role === 'admin' ||
        currentUser?.permissions?.includes('jobs.edit_schedule') ||
        currentUser?.permissions?.includes('measurements.assign');

    // Existing assignment data
    const existingType = job.measurement_assigned_type || (job.assigned_to ? 'staff' : null);
    const existingStaffIds: number[] = Array.isArray(job.measurement_staff_ids)
        ? job.measurement_staff_ids
        : job.assigned_to
        ? [job.assigned_to]
        : [];
    const existingTeamId = job.measurement_team_id || null;

    const [assignmentMode, setAssignmentMode] = useState<AssignmentMode>(
        (job.measurement_assigned_type as AssignmentMode) || (job.measurement_team_id ? 'team' : 'staff')
    );

    // Form inputs
    const [selectedStaffId, setSelectedStaffId] = useState<string>(
        existingStaffIds.length === 1 ? String(existingStaffIds[0]) : (job.assigned_to ? String(job.assigned_to) : '')
    );
    const [selectedGroupIds, setSelectedGroupIds] = useState<number[]>(existingStaffIds);
    const [selectedTeamId, setSelectedTeamId] = useState<string>(
        existingTeamId ? String(existingTeamId) : (job.team_id ? String(job.team_id) : '')
    );
    const [instructions, setInstructions] = useState<string>(job.measurement_instructions || '');

    // Form state
    const [isEditing, setIsEditing] = useState<boolean>(!job.measurement_assigned_at && existingStaffIds.length === 0);
    const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
    const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    // Currently assigned crew preview
    const assignedMembers: User[] = React.useMemo(() => {
        if (job.measurement_staff_members && job.measurement_staff_members.length > 0) {
            return job.measurement_staff_members;
        }
        if (existingStaffIds.length > 0) {
            return staffMembers.filter((m) => existingStaffIds.includes(m.id));
        }
        if (job.assigned_user) {
            return [job.assigned_user];
        }
        return [];
    }, [job.measurement_staff_members, existingStaffIds, staffMembers, job.assigned_user]);

    const assignedTeam: Team | undefined = React.useMemo(() => {
        if (job.measurement_team) return job.measurement_team;
        if (job.measurement_team_id) {
            return teams.find((t) => t.id === job.measurement_team_id);
        }
        return undefined;
    }, [job.measurement_team, job.measurement_team_id, teams]);

    // Group toggle handler
    const toggleStaffInGroup = (id: number) => {
        setSelectedGroupIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    // Validation
    const isReadyToSubmit = React.useMemo(() => {
        if (assignmentMode === 'staff') {
            return Boolean(selectedStaffId && parseInt(selectedStaffId, 10) > 0);
        }
        if (assignmentMode === 'group') {
            return selectedGroupIds.length > 0;
        }
        if (assignmentMode === 'team') {
            return Boolean(selectedTeamId && parseInt(selectedTeamId, 10) > 0);
        }
        return false;
    }, [assignmentMode, selectedStaffId, selectedGroupIds, selectedTeamId]);

    const handleSubmitAssignment = (e: React.FormEvent) => {
        e.preventDefault();
        if (!isReadyToSubmit || isSubmitting) return;

        setIsSubmitting(true);
        setStatusMessage(null);

        const payload: Record<string, any> = {
            assignment_type: assignmentMode,
            instructions: instructions.trim() || null,
        };

        if (assignmentMode === 'staff') {
            payload.staff_id = parseInt(selectedStaffId, 10);
        } else if (assignmentMode === 'group') {
            payload.staff_ids = selectedGroupIds;
        } else if (assignmentMode === 'team') {
            payload.team_id = parseInt(selectedTeamId, 10);
        }

        router.post(route('jobs.assign-measurement', job.id), payload, {
            preserveScroll: true,
            onSuccess: () => {
                setIsSubmitting(false);
                setIsEditing(false);
                setStatusMessage({
                    type: 'success',
                    text: 'Site measurement task successfully assigned! Related staff portal notifications dispatched.',
                });
                if (onAssigned) onAssigned();
                setTimeout(() => setStatusMessage(null), 6000);
            },
            onError: (errors) => {
                setIsSubmitting(false);
                const firstErr = Object.values(errors)[0];
                setStatusMessage({
                    type: 'error',
                    text: typeof firstErr === 'string' ? firstErr : 'Failed to assign measurement task.',
                });
            },
        });
    };

    const hasActiveAssignment = Boolean(job.measurement_assigned_at || assignedMembers.length > 0 || assignedTeam);

    return (
        <div
            className={`rounded-2xl border-2 border-amber-500/40 bg-card p-4 sm:p-5 shadow-sm space-y-4 ${className}`}
        >
            {/* Header banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border/80">
                <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 shadow-xs">
                        <Compass className="h-5 w-5" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h4 className="text-sm sm:text-base font-black text-foreground">
                                Site Measurement Assignment
                            </h4>
                            {hasActiveAssignment ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                                    <CheckCircle2 className="h-3 w-3" />
                                    Assigned
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30">
                                    <AlertCircle className="h-3 w-3" />
                                    Action Required
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                            Assign measurement task to an individual staff specialist, staff group, or team crew.
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap self-start sm:self-auto">
                    {onOpenSmsModal && (
                        <Button
                            type="button"
                            size="sm"
                            onClick={onOpenSmsModal}
                            className="h-8 text-xs font-bold gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                            title="Send 'On Our Way' SMS to customer with driving ETA"
                        >
                            <MessageSquare className="h-3.5 w-3.5" />
                            <span>"On Our Way" SMS</span>
                        </Button>
                    )}

                    {canAssign && hasActiveAssignment && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setIsEditing(!isEditing)}
                            className="h-8 text-xs font-semibold gap-1.5 rounded-xl border-[#22396F]/30 hover:border-[#22396F] text-foreground"
                        >
                            {isEditing ? (
                                <>
                                    <ChevronUp className="h-3.5 w-3.5" />
                                    <span>Cancel Editing</span>
                                </>
                            ) : (
                                <>
                                    <Compass className="h-3.5 w-3.5 text-primary" />
                                    <span>Change Assignment</span>
                                </>
                            )}
                        </Button>
                    )}
                </div>
            </div>

            {/* In-place feedback message */}
            {statusMessage && (
                <div
                    className={`p-3 rounded-xl text-xs font-medium border flex items-center gap-2 ${
                        statusMessage.type === 'success'
                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'
                            : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20'
                    }`}
                >
                    {statusMessage.type === 'success' ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                        <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <span>{statusMessage.text}</span>
                </div>
            )}

            {/* Currently Assigned Summary Card (when not actively editing or as confirmation) */}
            {hasActiveAssignment && !isEditing && (
                <div className="p-4 rounded-xl bg-accent/25 border border-border/80 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                            Active Measurement Crew
                        </span>
                        {job.measurement_assigned_at && (
                            <span className="text-[11px] text-muted-foreground flex items-center gap-1 font-mono">
                                <Clock className="h-3 w-3" />
                                Assigned on {formatDate(job.measurement_assigned_at)}
                            </span>
                        )}
                    </div>

                    {assignedTeam && (
                        <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-card border border-border/60">
                            <div
                                className="h-7 w-7 rounded-lg flex items-center justify-center text-[#FCF1D0] font-black text-xs shrink-0 shadow-xs"
                                style={{ backgroundColor: assignedTeam.color || '#22396F' }}
                            >
                                <Shield className="h-4 w-4" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <span className="text-xs font-bold text-foreground block truncate">
                                    {assignedTeam.name}
                                </span>
                                <span className="text-[11px] text-muted-foreground block truncate">
                                    Specialty: {assignedTeam.specialty || 'General Site Measurements'}
                                </span>
                            </div>
                            <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                                Team Crew
                            </span>
                        </div>
                    )}

                    {assignedMembers.length > 0 && (
                        <div className="space-y-2">
                            <div className="flex flex-wrap gap-2">
                                {assignedMembers.map((member) => (
                                    <div
                                        key={member.id}
                                        className="inline-flex items-center gap-2 p-1.5 pr-3 rounded-full bg-card border border-border/70 shadow-2xs"
                                    >
                                        <Avatar className="h-7 w-7 ring-1 ring-border">
                                            <AvatarImage src={member.avatar || undefined} alt={member.name} />
                                            <AvatarFallback className="bg-[#22396F] text-[#FCF1D0] text-[10px] font-bold">
                                                {getInitials(member.name)}
                                            </AvatarFallback>
                                        </Avatar>
                                        <div className="text-left">
                                            <p className="text-xs font-bold text-foreground leading-tight">
                                                {member.name}
                                            </p>
                                            <p className="text-[10px] text-muted-foreground leading-tight">
                                                {member.department || (member.role === 'admin' ? 'Administrator' : 'Staff Specialist')}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {job.measurement_instructions && (
                        <div className="p-3 rounded-lg bg-card border border-border/60 text-xs text-foreground space-y-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block flex items-center gap-1">
                                <FileText className="h-3 w-3" />
                                Site Instructions / Findings
                            </span>
                            <p className="whitespace-pre-line text-muted-foreground">
                                {job.measurement_instructions}
                            </p>
                        </div>
                    )}
                </div>
            )}

            {/* Assignment Form (Editable) */}
            {canAssign && (isEditing || !hasActiveAssignment) && (
                <form onSubmit={handleSubmitAssignment} className="space-y-4 pt-1">
                    {/* Segmented Mode Selector */}
                    <div className="space-y-1.5">
                        <Label className="text-xs font-bold text-foreground">
                            Assignment Type
                        </Label>
                        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-accent/40 border border-border/80">
                            <button
                                type="button"
                                onClick={() => setAssignmentMode('staff')}
                                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-all ${
                                    assignmentMode === 'staff'
                                        ? 'bg-[#22396F] text-[#FCF1D0] shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground hover:bg-card/50'
                                }`}
                            >
                                <UserIcon className="h-3.5 w-3.5" />
                                <span className="truncate">Individual Staff</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setAssignmentMode('group')}
                                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-all ${
                                    assignmentMode === 'group'
                                        ? 'bg-[#22396F] text-[#FCF1D0] shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground hover:bg-card/50'
                                }`}
                            >
                                <Users className="h-3.5 w-3.5" />
                                <span className="truncate">Group of Staff</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setAssignmentMode('team')}
                                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-bold transition-all ${
                                    assignmentMode === 'team'
                                        ? 'bg-[#22396F] text-[#FCF1D0] shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground hover:bg-card/50'
                                }`}
                            >
                                <Shield className="h-3.5 w-3.5" />
                                <span className="truncate">Team Crew</span>
                            </button>
                        </div>
                    </div>

                    {/* Mode 1: Individual Staff Selector */}
                    {assignmentMode === 'staff' && (
                        <div className="space-y-1.5">
                            <Label htmlFor="individual-staff-select" className="text-xs font-bold text-foreground">
                                Select Staff Member
                            </Label>
                            <select
                                id="individual-staff-select"
                                value={selectedStaffId}
                                onChange={(e) => setSelectedStaffId(e.target.value)}
                                className="w-full h-11 rounded-xl border border-border/80 bg-background px-3 py-2 text-xs sm:text-sm font-semibold text-foreground shadow-2xs focus:outline-none focus:ring-2 focus:ring-primary"
                                required
                            >
                                <option value="">-- Choose Staff Specialist --</option>
                                {staffMembers.map((member) => (
                                    <option key={member.id} value={member.id}>
                                        {member.name} ({member.department || (member.role === 'admin' ? 'Admin' : 'Staff')})
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    {/* Mode 2: Group of Staff Multi-Select */}
                    {assignmentMode === 'group' && (
                        <div className="space-y-2">
                            <div className="flex items-center justify-between">
                                <Label className="text-xs font-bold text-foreground">
                                    Select Crew Members ({selectedGroupIds.length} Selected)
                                </Label>
                                {selectedGroupIds.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() => setSelectedGroupIds([])}
                                        className="text-[11px] font-semibold text-rose-500 hover:underline"
                                    >
                                        Clear Selection
                                    </button>
                                )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto p-2 rounded-xl bg-accent/20 border border-border/80">
                                {staffMembers.map((member) => {
                                    const isSelected = selectedGroupIds.includes(member.id);
                                    return (
                                        <button
                                            key={member.id}
                                            type="button"
                                            onClick={() => toggleStaffInGroup(member.id)}
                                            className={`flex items-center gap-2.5 p-2 rounded-lg text-left transition-all border ${
                                                isSelected
                                                    ? 'bg-[#22396F]/15 border-[#22396F] dark:border-[#FCF1D0]/40'
                                                    : 'bg-card border-border/60 hover:border-border'
                                            }`}
                                        >
                                            <div
                                                className={`h-4 w-4 rounded flex items-center justify-center shrink-0 border ${
                                                    isSelected
                                                        ? 'bg-[#22396F] text-[#FCF1D0] border-[#22396F]'
                                                        : 'border-border/80 bg-background'
                                                }`}
                                            >
                                                {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                                            </div>

                                            <Avatar className="h-6 w-6 ring-1 ring-border shrink-0">
                                                <AvatarImage src={member.avatar || undefined} alt={member.name} />
                                                <AvatarFallback className="bg-[#22396F] text-[#FCF1D0] text-[9px] font-bold">
                                                    {getInitials(member.name)}
                                                </AvatarFallback>
                                            </Avatar>

                                            <div className="flex-1 min-w-0">
                                                <span className="text-xs font-bold text-foreground block truncate">
                                                    {member.name}
                                                </span>
                                                <span className="text-[10px] text-muted-foreground block truncate">
                                                    {member.department || member.role}
                                                </span>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Mode 3: Team Crew Dropdown */}
                    {assignmentMode === 'team' && (
                        <div className="space-y-1.5">
                            <Label htmlFor="team-crew-select" className="text-xs font-bold text-foreground">
                                Select Dedicated Team Crew
                            </Label>
                            {teams.length === 0 ? (
                                <p className="text-xs text-muted-foreground p-3 rounded-xl bg-accent/30 border border-border/70">
                                    No active teams configured yet. Create a team in Staff & Teams management, or select Individual/Group staff.
                                </p>
                            ) : (
                                <select
                                    id="team-crew-select"
                                    value={selectedTeamId}
                                    onChange={(e) => setSelectedTeamId(e.target.value)}
                                    className="w-full h-11 rounded-xl border border-border/80 bg-background px-3 py-2 text-xs sm:text-sm font-semibold text-foreground shadow-2xs focus:outline-none focus:ring-2 focus:ring-primary"
                                    required
                                >
                                    <option value="">-- Choose Team Crew --</option>
                                    {teams.map((team) => (
                                        <option key={team.id} value={team.id}>
                                            {team.name} ({team.specialty || 'Field Crew'}) - {team.members?.length || 0} Members
                                        </option>
                                    ))}
                                </select>
                            )}

                            {selectedTeamId && (
                                <div className="p-3 rounded-xl bg-accent/20 border border-border/60 text-xs space-y-1.5 mt-2">
                                    {(() => {
                                        const currentSelectedTeam = teams.find((t) => t.id === parseInt(selectedTeamId, 10));
                                        if (!currentSelectedTeam) return null;
                                        return (
                                            <>
                                                <div className="flex items-center gap-2">
                                                    <span className="font-bold text-foreground">Leader:</span>
                                                    <span>{currentSelectedTeam.leader?.name || 'Unassigned'}</span>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <span className="font-bold text-foreground">Roster:</span>
                                                    <span className="text-muted-foreground">
                                                        {currentSelectedTeam.members && currentSelectedTeam.members.length > 0
                                                            ? currentSelectedTeam.members.map((m) => m.name).join(', ')
                                                            : 'No roster members'}
                                                    </span>
                                                </div>
                                            </>
                                        );
                                    })()}
                                </div>
                            )}
                        </div>
                    )}

                    {/* Site Instructions (Optional) */}
                    <div className="space-y-1.5">
                        <Label htmlFor="measurement-instructions" className="text-xs font-bold text-foreground">
                            Site Instructions / Measurement Notes (Optional)
                        </Label>
                        <Textarea
                            id="measurement-instructions"
                            rows={2}
                            placeholder="e.g. Check fascia clearance, key contact on site is John, ladder required on north facade..."
                            value={instructions}
                            onChange={(e) => setInstructions(e.target.value)}
                            className="text-xs resize-none rounded-xl border border-border/80 focus:ring-primary"
                        />
                    </div>

                    {/* Submit Action */}
                    <div className="flex items-center justify-between pt-1">
                        <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                            <Send className="h-3 w-3 text-primary" />
                            <span>Staff will automatically receive an in-app portal notification.</span>
                        </p>

                        <div className="flex items-center gap-2">
                            {hasActiveAssignment && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setIsEditing(false)}
                                    className="h-9 text-xs"
                                >
                                    Cancel
                                </Button>
                            )}

                            <Button
                                type="submit"
                                size="sm"
                                disabled={!isReadyToSubmit || isSubmitting}
                                className="h-9 px-4 text-xs font-bold bg-[#22396F] text-[#FCF1D0] hover:bg-[#22396F]/90 border border-[#FCF1D0]/20 rounded-xl shadow-xs gap-1.5"
                            >
                                <Compass className="h-3.5 w-3.5" />
                                <span>{isSubmitting ? 'Assigning...' : hasActiveAssignment ? 'Update Assignment' : 'Assign Measurement Task'}</span>
                            </Button>
                        </div>
                    </div>
                </form>
            )}
        </div>
    );
}
