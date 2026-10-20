export type UserRole = 'admin' | 'staff';

export interface PermissionDefinition {
    key: string;
    label: string;
    group: string;
    description: string;
}

export interface User {
    id: number;
    name: string;
    email: string;
    role: UserRole;
    phone?: string | null;
    department?: string | null;
    permissions?: string[] | null;
    avatar?: string | null;
    is_active?: boolean;
    email_verified_at?: string;
    deleted_at?: string | null;
    is_archived?: boolean;
    total_jobs?: number;
    active_jobs?: number;
    completed_jobs?: number;
    teams?: Team[];
}

export type JobPriority = 'low' | 'medium' | 'high' | 'urgent';
export type JobStatus = 'lead' | 'pending' | 'in_progress' | 'completed' | 'on_hold' | 'cancelled';

export interface JobAttachment {
    id: number;
    job_ticket_id: number;
    job_note_id?: number | null;
    user_id: number;
    photo_index?: number | null;
    photo_number?: string | null;
    file_path: string;
    file_name: string;
    file_type: string;
    file_size?: number;
    caption?: string | null;
    url: string;
    created_at: string;
    user?: User;
    job_ticket?: JobTicket;
}

export interface JobNote {
    id: number;
    job_ticket_id: number;
    user_id: number;
    author_name?: string | null;
    author_role?: string | null;
    display_author_name?: string;
    display_author_role?: string;
    is_customer?: boolean;
    content: string;
    type: 'note' | 'status_change' | 'time_log' | 'customer_inquiry' | string;
    created_at: string;
    updated_at: string;
    user?: User;
    attachments?: JobAttachment[];
}

export interface WorkflowStage {
    id: number;
    name: string;
    slug: string;
    color: string;
    description?: string | null;
    sort_order: number;
    is_active: boolean;
    is_default: boolean;
    jobs_count?: number;
    created_at?: string;
    updated_at?: string;
}

export type TeamType = 'job_specific' | 'task_specific';

export interface Team {
    id: number;
    name: string;
    slug?: string;
    description?: string | null;
    type: TeamType;
    specialty?: string | null;
    leader_id?: number | null;
    job_ticket_id?: number | null;
    color?: string;
    is_active?: boolean;
    deleted_at?: string | null;
    is_archived?: boolean;
    created_at?: string;
    updated_at?: string;
    leader?: User | null;
    members?: User[];
    members_count?: number;
    job_ticket?: JobTicket | null;
    assigned_jobs?: JobTicket[];
    active_jobs?: number;
    total_jobs?: number;
}

export interface Client {
    id: number;
    name: string;
    company_name?: string | null;
    contact_person?: string | null;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    notes?: string | null;
    is_active?: boolean;
    deleted_at?: string | null;
    is_archived?: boolean;
    created_at?: string;
    updated_at?: string;
    jobs?: JobTicket[];
    total_jobs?: number;
    active_jobs?: number;
    completed_jobs?: number;
}

export interface JobTicket {
    id: number;
    job_number: string;
    title: string;
    service_type?: string | null;
    description?: string | null;
    client_name: string;
    contact_person?: string | null;
    client_email?: string | null;
    client_phone?: string | null;
    location?: string | null;
    priority: JobPriority;
    status: JobStatus;
    tracking_token?: string | null;
    tracking_url?: string | null;
    current_stage_id?: number | null;
    assigned_to?: number | null;
    team_id?: number | null;
    client_id?: number | null;
    created_by: number;
    due_date?: string | null;
    estimated_hours: number | string;
    actual_hours: number | string;
    created_at: string;
    updated_at: string;
    deleted_at?: string | null;
    is_archived?: boolean;
    current_stage?: WorkflowStage | null;
    assigned_user?: User | null;
    team?: Team | null;
    client?: Client | null;
    creator?: User | null;
    notes?: JobNote[];
    attachments?: JobAttachment[];
    materials?: JobMaterial[];
    quotes?: JobQuote[];
    design_proofs?: JobDesignProof[];
    latest_design_proof?: JobDesignProof | null;
    stage_emails?: JobStageEmail[];
    measurement_logs?: JobMeasurementLog[];
    stage_histories?: JobStageHistory[];
    measurement_assigned_type?: 'staff' | 'group' | 'team' | null;
    measurement_staff_ids?: number[] | null;
    measurement_team_id?: number | null;
    measurement_team?: Team | null;
    measurement_assigned_at?: string | null;
    measurement_assigned_by?: number | null;
    measurement_assigned_by_user?: User | null;
    measurement_instructions?: string | null;
    measurement_staff_members?: User[];
    design_assigned_type?: 'staff' | 'group' | 'team' | null;
    design_staff_ids?: number[] | null;
    design_team_id?: number | null;
    design_team?: Team | null;
    design_assigned_at?: string | null;
    design_assigned_by?: number | null;
    design_assigned_by_user?: User | null;
    design_instructions?: string | null;
    design_staff_members?: User[];
    design_claimed_by?: number | null;
    design_claimed_at?: string | null;
    design_claimed_by_user?: User | null;
    installation_assigned_type?: 'staff' | 'group' | 'team' | null;
    installation_staff_ids?: number[] | null;
    installation_team_id?: number | null;
    installation_team?: Team | null;
    installation_assigned_at?: string | null;
    installation_assigned_by?: number | null;
    installation_assigned_by_user?: User | null;
    installation_instructions?: string | null;
    installation_staff_members?: User[];
    installation_claimed_by?: number | null;
    installation_claimed_at?: string | null;
    installation_claimed_by_user?: User | null;
    installation_scheduled_date?: string | null;
    installation_call_date?: string | null;
    installation_called_by?: number | null;
    installation_called_by_user?: User | null;
    installation_client_confirmed?: string | null;
    installation_client_notes?: string | null;
    installation_team_status?: 'pending' | 'approved' | 'reschedule_requested' | null;
    installation_approved_by?: number | null;
    installation_approved_by_user?: User | null;
    installation_approved_at?: string | null;
    installation_reschedule_reason?: string | null;
}

export interface JobStageHistory {
    id: number;
    job_ticket_id: number;
    workflow_stage_id?: number | null;
    stage_name: string;
    user_id?: number | null;
    entered_at: string;
    exited_at?: string | null;
    duration_seconds?: number | null;
    duration_hours?: number | null;
    notes?: string | null;
    created_at?: string;
    updated_at?: string;
    stage?: WorkflowStage | null;
    user?: User | null;
    is_active?: boolean;
    computed_duration_hours?: number;
}

export interface JobMeasurementLog {
    id: number;
    job_ticket_id: number;
    user_id: number;
    staff_id?: number | null;
    hours_spent: number | string;
    measurement_date: string;
    notes?: string | null;
    stage_from_id?: number | null;
    stage_to_id?: number | null;
    created_at: string;
    updated_at: string;
    staff?: User | null;
    user?: User | null;
    stage_from?: WorkflowStage | null;
    stage_to?: WorkflowStage | null;
}

export type DesignProofStatus = 'pending' | 'approved' | 'changes_requested' | 'rejected';

export interface JobDesignProofFile {
    id: number;
    job_design_proof_id: number;
    file_path: string;
    file_name: string;
    file_type?: string | null;
    file_size: number;
    caption?: string | null;
    file_url: string;
    is_image?: boolean;
    is_pdf?: boolean;
    created_at?: string;
    updated_at?: string;
}

export interface JobDesignProof {
    id: number;
    job_ticket_id: number;
    proof_number: string;
    version: number;
    title?: string | null;
    status: DesignProofStatus;
    notes?: string | null;
    public_token: string;
    public_url?: string;
    sent_at?: string | null;
    sent_by?: number | null;
    approved_at?: string | null;
    approved_by_name?: string | null;
    approved_by_email?: string | null;
    client_notes?: string | null;
    created_by?: number | null;
    created_at: string;
    updated_at: string;
    files?: JobDesignProofFile[];
    creator?: User | null;
    sender?: User | null;
    job_ticket?: JobTicket;
}

export interface JobStageEmail {
    id: number;
    job_ticket_id: number;
    workflow_stage_id?: number | null;
    email_type?: 'order_confirmation' | 'stage_update' | string;
    sent_by?: number | null;
    recipient_email: string;
    recipient_name?: string | null;
    subject: string;
    body_content: string;
    sent_at: string;
    status: string;
    sender?: User | null;
    workflow_stage?: WorkflowStage | null;
    created_at?: string;
}

export type QuoteStatus = 'draft' | 'sent' | 'approved' | 'changes_requested' | 'rejected';

export interface JobQuoteItem {
    id: number;
    job_quote_id: number;
    description: string;
    quantity: number | string;
    unit: string;
    unit_price: number | string;
    total: number | string;
    sort_order?: number;
    created_at?: string;
    updated_at?: string;
}

export interface JobQuoteEmail {
    id: number;
    job_quote_id: number;
    sent_by?: number | null;
    recipient_email: string;
    recipient_name?: string | null;
    subject: string;
    body_content: string;
    sent_at: string;
    status: string;
    sender?: User | null;
    created_at?: string;
}

export interface JobQuote {
    id: number;
    job_ticket_id: number;
    quote_number: string;
    version: number;
    title?: string | null;
    status: QuoteStatus;
    subtotal: number | string;
    tax_rate: number | string;
    tax_amount: number | string;
    discount_amount: number | string;
    grand_total: number | string;
    notes?: string | null;
    valid_until?: string | null;
    public_token: string;
    public_url?: string;
    sent_at?: string | null;
    sent_by?: number | null;
    approved_at?: string | null;
    approved_by_name?: string | null;
    approved_by_email?: string | null;
    client_notes?: string | null;
    created_by?: number | null;
    created_at: string;
    updated_at: string;
    items?: JobQuoteItem[];
    emails?: JobQuoteEmail[];
    creator?: User | null;
    sender?: User | null;
    job_ticket?: JobTicket;
}

export type MaterialStatus = 'allocated' | 'in_stock' | 'ordered' | 'used';

export interface JobMaterial {
    id: number;
    job_ticket_id: number;
    created_by?: number | null;
    name: string;
    category?: string | null;
    quantity: number;
    unit: string;
    unit_cost?: number | null;
    total_cost?: number | null;
    supplier?: string | null;
    status: MaterialStatus;
    notes?: string | null;
    created_at: string;
    updated_at: string;
    creator?: User | null;
}

export interface PaginatedData<T> {
    data: T[];
    current_page: number;
    first_page_url: string;
    from: number | null;
    last_page: number;
    last_page_url: string;
    links: {
        url: string | null;
        label: string;
        active: boolean;
    }[];
    next_page_url: string | null;
    path: string;
    per_page: number;
    prev_page_url: string | null;
    to: number | null;
    total: number;
}

export type NotificationType =
    | 'note_added'
    | 'photo_uploaded'
    | 'stage_changed'
    | 'status_changed'
    | 'quote_approved'
    | 'quote_changes_requested'
    | 'job_assigned'
    | 'job_created'
    | 'lead_converted'
    | 'general';

export interface AppNotification {
    id: number;
    user_id: number;
    job_ticket_id?: number | null;
    actor_id?: number | null;
    type: NotificationType | string;
    title: string;
    message: string;
    action_url: string;
    data?: Record<string, any> | null;
    read_at?: string | null;
    created_at: string;
    updated_at: string;
    job_ticket?: JobTicket | null;
    actor?: User | null;
}

export interface ChatChannel {
    id: number;
    name: string;
    slug: string;
    type: 'general' | 'team' | 'job' | 'direct';
    description?: string | null;
    is_customer_accessible?: boolean;
    active_call?: {
        room: string;
        type: 'audio' | 'video';
        started_at: string;
        user?: {
            id: number;
            name: string;
            avatar?: string | null;
        } | null;
    } | null;
    direct_user?: {
        id: number;
        name: string;
        role: UserRole;
        avatar?: string | null;
        department?: string | null;
        is_online?: boolean;
        last_active_at?: string | null;
    } | null;
    team?: {
        id: number;
        name: string;
        color?: string;
    } | null;
    job_ticket?: {
        id: number;
        job_number: string;
        title: string;
        client_name?: string;
        status?: string;
        assigned_to?: number;
        site_address?: string;
    } | null;
    unread_count: number;
    is_muted: boolean;
    is_archived?: boolean;
    latest_message?: {
        id: number;
        message: string;
        sender_name?: string;
        created_at: string;
    } | null;
}

export interface ChatMessage {
    id: number;
    channel_id: number;
    message: string;
    attachment_url?: string | null;
    attachment_name?: string | null;
    attachment_type?: 'image' | 'document' | 'audio' | 'location' | 'call' | null;
    voice_duration?: number | null;
    location_data?: {
        lat: number;
        lng: number;
        address?: string;
        label?: string;
    } | null;
    delivered_at?: string | null;
    status?: 'sending' | 'sent' | 'delivered' | 'read' | 'offline_queued' | 'received';
    client_temp_id?: string;
    mentions?: number[] | null;
    seen_by?: Array<{
        id: number;
        name: string;
        avatar?: string | null;
        role: UserRole;
        seen_at?: string | null;
    }>;
    created_at: string;
    updated_at?: string;
    user: {
        id: number;
        name: string;
        role: UserRole;
        avatar?: string | null;
        department?: string | null;
        is_online?: boolean;
    };
}

export interface TravelRouteData {
    duration_seconds: number;
    duration_text: string;
    distance_meters: number;
    distance_km: number;
    distance_text: string;
    summary?: string;
    is_estimated: boolean;
    google_maps_url: string;
}

export interface TravelTimeResult {
    success: boolean;
    message?: string;
    office_address: string;
    origin: {
        address: string;
        lat: number;
        lon: number;
        display_name: string;
    };
    destination: {
        address: string;
        lat: number;
        lon: number;
        display_name: string;
    };
    driving: TravelRouteData;
    walking: TravelRouteData;
    crow_flies_distance_km: number;
    calculated_at: string;
}

export type PageProps<
    T extends Record<string, unknown> = Record<string, unknown>,
> = T & {
    auth: {
        user: User;
    };
    leadsCount?: number;
    unreadNotificationsCount?: number;
    unreadChatCount?: number;
    brandTheme?: {
        midnight: string;
        navy: string;
        blue: string;
        cream: string;
    };
    flash: {
        success?: string | null;
        error?: string | null;
        message?: string | null;
    };
};
