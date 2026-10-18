import { User } from '@/types';

/**
 * Check if the given user has the specified permission.
 * - Administrators always have all permissions.
 * - Staff users only have explicitly granted permissions.
 */
export function hasPermission(user: User | null | undefined, permissionKey: string): boolean {
    if (!user) {
        return false;
    }

    if (user.role === 'admin') {
        return true;
    }

    if (!user.permissions || !Array.isArray(user.permissions)) {
        return false;
    }

    return user.permissions.includes(permissionKey);
}

export function canManageQuotes(user: User | null | undefined): boolean {
    return hasPermission(user, 'quotes.manage');
}

export function canApproveQuotes(user: User | null | undefined): boolean {
    return hasPermission(user, 'quotes.approve');
}

export function canManageMaterials(user: User | null | undefined): boolean {
    return hasPermission(user, 'materials.manage');
}

export function canChangeWorkflowStage(user: User | null | undefined): boolean {
    return hasPermission(user, 'workflow.change_stage');
}

export function canEditJobs(user: User | null | undefined): boolean {
    return hasPermission(user, 'jobs.edit');
}

export function canEditSchedule(user: User | null | undefined): boolean {
    return hasPermission(user, 'jobs.edit_schedule');
}

export function canCreateJobs(user: User | null | undefined): boolean {
    return hasPermission(user, 'jobs.create');
}

export function canArchiveJobs(user: User | null | undefined): boolean {
    return hasPermission(user, 'jobs.archive');
}

export function canUploadPhotos(user: User | null | undefined): boolean {
    return hasPermission(user, 'photos.upload');
}

export function canCreateNotes(user: User | null | undefined): boolean {
    return hasPermission(user, 'notes.create');
}

export function canManageLeads(user: User | null | undefined): boolean {
    return hasPermission(user, 'leads.manage');
}

export function canAssignMeasurements(user: User | null | undefined): boolean {
    return hasPermission(user, 'measurements.assign') || hasPermission(user, 'workflow.change_stage');
}

export function canCompleteOnSite(user: User | null | undefined): boolean {
    return hasPermission(user, 'measurements.complete_on_site') || hasPermission(user, 'workflow.change_stage') || hasPermission(user, 'notes.create');
}

export function canManageDesignProofs(user: User | null | undefined): boolean {
    return hasPermission(user, 'design.manage') || hasPermission(user, 'workflow.change_stage');
}

export function canManageTeams(user: User | null | undefined): boolean {
    return hasPermission(user, 'teams.manage');
}

export function canManageClients(user: User | null | undefined): boolean {
    return hasPermission(user, 'clients.manage');
}

